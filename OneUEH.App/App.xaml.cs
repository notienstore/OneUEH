using System.IO;
using System.IO.Pipes;
using System.Windows;
using Microsoft.Win32;
using OneUEH.Core;

namespace OneUEH.App;

public partial class App : Application
{
    private const string MutexName = @"Local\OneUEH_SingleInstance_Mutex";
    private const string PipeName = "OneUEH_SingleInstance_Pipe";

    private Mutex? _singleInstanceMutex;
    private bool _ownsMutex;
    private CancellationTokenSource? _pipeCts;
    private MainWindow? _mainWindow;
    private ResourceDictionary? _currentThemeDict;

    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        _singleInstanceMutex = new Mutex(initiallyOwned: true, MutexName, out var createdNew);
        _ownsMutex = createdNew;
        if (!createdNew)
        {
            SignalExistingInstance();
            _singleInstanceMutex.Dispose();
            _singleInstanceMutex = null;
            Shutdown(0);
            return;
        }

        DispatcherUnhandledException += (_, ex) =>
        {
            MessageBox.Show(
                $"OneUEH gặp sự cố ngoài ý muốn:\n{ex.Exception.Message}",
                "OneUEH",
                MessageBoxButton.OK,
                MessageBoxImage.Warning);
            ex.Handled = true;
        };

        var cfg = ConfigStore.LoadConfigFrom(ConfigStore.ConfigFilePath());
        ApplyTheme(cfg.Preferences.Theme);

        _mainWindow = new MainWindow(cfg);
        MainWindow = _mainWindow;
        _mainWindow.Show();

        StartPipeServer();
    }

    public bool IsDarkTheme { get; private set; }

    public void ApplyTheme(string themePref)
    {
        var dark = themePref switch
        {
            "dark" => true,
            "light" => false,
            _ => IsSystemDarkMode(),
        };
        IsDarkTheme = dark;
        var uri = new Uri(dark ? "Styles/NotionDark.xaml" : "Styles/NotionLight.xaml", UriKind.Relative);
        var next = new ResourceDictionary { Source = uri };

        if (_currentThemeDict is not null)
            Resources.MergedDictionaries.Remove(_currentThemeDict);
        Resources.MergedDictionaries.Add(next);
        _currentThemeDict = next;
    }

    private static bool IsSystemDarkMode()
    {
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
            if (key?.GetValue("AppsUseLightTheme") is int v)
                return v == 0;
        }
        catch
        {
            // Default light
        }
        return false;
    }

    private void StartPipeServer()
    {
        _pipeCts = new CancellationTokenSource();
        var ct = _pipeCts.Token;
        _ = Task.Run(async () =>
        {
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    await using var server = new NamedPipeServerStream(
                        PipeName,
                        PipeDirection.In,
                        1,
                        PipeTransmissionMode.Message,
                        PipeOptions.Asynchronous);
                    await server.WaitForConnectionAsync(ct);
                    using var reader = new StreamReader(server);
                    var msg = await reader.ReadToEndAsync(ct);
                    if (msg.Contains("SHOW", StringComparison.Ordinal))
                    {
                        await Dispatcher.InvokeAsync(() => _mainWindow?.RestoreAndFocus());
                    }
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch
                {
                    await Task.Delay(200, ct);
                }
            }
        }, ct);
    }

    private static void SignalExistingInstance()
    {
        try
        {
            using var client = new NamedPipeClientStream(".", PipeName, PipeDirection.Out);
            client.Connect(600);
            using var writer = new StreamWriter(client);
            writer.Write("SHOW");
            writer.Flush();
        }
        catch
        {
            // Existing instance busy or closing
        }
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _pipeCts?.Cancel();
        if (_singleInstanceMutex is not null)
        {
            if (_ownsMutex)
            {
                try
                {
                    _singleInstanceMutex.ReleaseMutex();
                }
                catch (ApplicationException)
                {
                    // Guard against mismatched thread ownership during forced shutdown
                }
                _ownsMutex = false;
            }
            _singleInstanceMutex.Dispose();
            _singleInstanceMutex = null;
        }
        base.OnExit(e);
    }
}
