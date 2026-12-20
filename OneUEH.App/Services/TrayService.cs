using System.Drawing;
using System.IO;
using System.Windows.Forms;

namespace OneUEH.App.Services;

public sealed class TrayService : IDisposable
{
    private readonly NotifyIcon _notifyIcon;
    private readonly Icon? _icon;

    public TrayService(Action onShow, Action onHome, Action onQuit)
    {
        var iconPath = Path.Combine(AppContext.BaseDirectory, "assets", "icon.ico");
        if (File.Exists(iconPath))
            _icon = new Icon(iconPath);

        var menu = new ContextMenuStrip();
        menu.Items.Add("Mở OneUEH", null, (_, _) => onShow());
        menu.Items.Add("Trang chủ danh mục", null, (_, _) => onHome());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Thoát hoàn toàn", null, (_, _) => onQuit());

        _notifyIcon = new NotifyIcon
        {
            Text = "OneUEH — Hệ sinh thái số UEH",
            Icon = _icon ?? SystemIcons.Application,
            ContextMenuStrip = menu,
            Visible = true,
        };
        _notifyIcon.MouseClick += (_, e) =>
        {
            if (e.Button == MouseButtons.Left)
                onShow();
        };
    }

    public void Dispose()
    {
        _notifyIcon.Visible = false;
        _notifyIcon.Dispose();
        _icon?.Dispose();
    }
}
