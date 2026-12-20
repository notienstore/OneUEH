using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;
using System.Windows.Media;
using System.Windows.Shapes;

namespace OneUEH.App.Services;

/// <summary>
/// Vector icon helper matching lucide-react (24x24 viewBox, rounded line caps &amp; joins).
/// Avoids Segoe MDL2 Assets mismatch against the React shell and renders crisply at any DPI.
/// </summary>
public static class LucideIcons
{
    private static readonly Dictionary<string, string> RawPaths = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Home"] = "M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8 M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
        ["LayoutGrid"] = "M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M15 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z M4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z",
        ["Phone"] = "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
        ["Plus"] = "M5 12h14 M12 5v14",
        ["Sun"] = "M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41",
        ["Moon"] = "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z",
        ["Monitor"] = "M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 21h8 M12 17v4",
        ["SlidersHorizontal"] = "M21 4h-7 M10 4H3 M21 12h-9 M8 12H3 M21 20h-5 M12 20H3 M14 2v4 M8 10v4 M16 18v4",
        ["Settings"] = "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z",
        ["PanelLeftClose"] = "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M9 3v18 M16 15l-3-3 3-3",
        ["PanelLeftOpen"] = "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M9 3v18 M14 9l3 3-3 3",
        ["ChevronLeft"] = "M15 18l-6-6 6-6",
        ["ChevronRight"] = "M9 18l6-6-6-6",
        ["ArrowLeft"] = "M12 19l-7-7 7-7 M19 12H5",
        ["ArrowRight"] = "M5 12h14 M12 5l7 7-7 7",
        ["RotateCw"] = "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8 M21 3v5h-5",
        ["Search"] = "M11 3a8 8 0 1 0 0 16 8 8 0 1 0 0-16z M21 21l-4.3-4.3",
        ["Download"] = "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
        ["MoreVertical"] = "M12 4a1 1 0 1 0 0 2 1 1 0 1 0 0-2z M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2z M12 18a1 1 0 1 0 0 2 1 1 0 1 0 0-2z",
        ["ExternalLink"] = "M15 3h6v6 M10 14L21 3 M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
        ["Maximize2"] = "M15 3h6v6 M9 21H3v-6 M21 3l-7 7 M3 21l7-7",
        ["Minimize2"] = "M4 14h6v6 M20 10h-6V4 M14 10l7-7 M3 21l7-7",
        ["Minus"] = "M5 12h14",
        ["Square"] = "M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
        ["Copy"] = "M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
        ["Restore"] = "M8 4h10a2 2 0 0 1 2 2v10 M4 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z",
        ["X"] = "M18 6L6 18 M6 6l12 12",
        ["Folder"] = "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
        ["Link2"] = "M9 17H7A5 5 0 0 1 7 7h2 M15 7h2a5 5 0 1 1 0 10h-2 M8 12h8",
        ["XCircle"] = "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20z M15 9l-6 6 M9 9l6 6",
        ["ArrowRightToLine"] = "M17 12H3 M11 18l6-6-6-6 M21 5v14",
        ["Sliders"] = "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
        ["Shield"] = "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
    };

    private static readonly Dictionary<string, Geometry> ParsedCache = new(StringComparer.OrdinalIgnoreCase);

    public static Geometry GetGeometry(string name)
    {
        if (ParsedCache.TryGetValue(name, out var cached))
            return cached;

        if (!RawPaths.TryGetValue(name, out var data))
            data = RawPaths["X"];

        var geom = Geometry.Parse(data);
        geom.Freeze();
        ParsedCache[name] = geom;
        return geom;
    }

    public static LucideIcon Create(
        string name,
        double size = 14,
        double strokeThickness = 1.75,
        Brush? stroke = null,
        string? dynamicStrokeKey = null)
    {
        var icon = new LucideIcon
        {
            IconName = name,
            IconSize = size,
            StrokeThickness = strokeThickness,
        };

        if (stroke is not null)
            icon.StrokeBrush = stroke;
        else if (!string.IsNullOrEmpty(dynamicStrokeKey))
            icon.SetResourceReference(LucideIcon.StrokeBrushProperty, dynamicStrokeKey);

        return icon;
    }
}

/// <summary>
/// XAML-friendly crisp Lucide vector icon that inherits Foreground from its parent Control when StrokeBrush is unset.
/// </summary>
public sealed class LucideIcon : Viewbox
{
    public static readonly DependencyProperty IconNameProperty =
        DependencyProperty.Register(nameof(IconName), typeof(string), typeof(LucideIcon),
            new PropertyMetadata("X", OnIconNameChanged));

    public static readonly DependencyProperty IconSizeProperty =
        DependencyProperty.Register(nameof(IconSize), typeof(double), typeof(LucideIcon),
            new PropertyMetadata(14.0, OnIconSizeChanged));

    public static readonly DependencyProperty StrokeThicknessProperty =
        DependencyProperty.Register(nameof(StrokeThickness), typeof(double), typeof(LucideIcon),
            new PropertyMetadata(1.75, OnStrokeThicknessChanged));

    public static readonly DependencyProperty StrokeBrushProperty =
        DependencyProperty.Register(nameof(StrokeBrush), typeof(Brush), typeof(LucideIcon),
            new PropertyMetadata(null, OnStrokeBrushChanged));

    private readonly System.Windows.Shapes.Path _path;

    public LucideIcon()
    {
        Width = 14;
        Height = 14;
        Stretch = Stretch.Uniform;
        HorizontalAlignment = HorizontalAlignment.Center;
        VerticalAlignment = VerticalAlignment.Center;
        SnapsToDevicePixels = false;

        _path = new System.Windows.Shapes.Path
        {
            Data = LucideIcons.GetGeometry("X"),
            StrokeThickness = 1.9,
            StrokeStartLineCap = PenLineCap.Round,
            StrokeEndLineCap = PenLineCap.Round,
            StrokeLineJoin = PenLineJoin.Round,
            Fill = Brushes.Transparent,
            Width = 24,
            Height = 24,
        };
        _path.SetBinding(Shape.StrokeProperty, new Binding("Foreground")
        {
            RelativeSource = new RelativeSource(RelativeSourceMode.FindAncestor, typeof(Control), 1),
        });

        var canvas = new Canvas { Width = 24, Height = 24 };
        canvas.Children.Add(_path);
        Child = canvas;
    }

    public string IconName
    {
        get => (string)GetValue(IconNameProperty);
        set => SetValue(IconNameProperty, value);
    }

    public double IconSize
    {
        get => (double)GetValue(IconSizeProperty);
        set => SetValue(IconSizeProperty, value);
    }

    public double StrokeThickness
    {
        get => (double)GetValue(StrokeThicknessProperty);
        set => SetValue(StrokeThicknessProperty, value);
    }

    public Brush? StrokeBrush
    {
        get => (Brush?)GetValue(StrokeBrushProperty);
        set => SetValue(StrokeBrushProperty, value);
    }

    private static void OnIconNameChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        var icon = (LucideIcon)d;
        icon._path.Data = LucideIcons.GetGeometry(e.NewValue as string ?? "X");
    }

    private static void OnIconSizeChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        var icon = (LucideIcon)d;
        var sz = (double)e.NewValue;
        icon.Width = sz;
        icon.Height = sz;
    }

    private static void OnStrokeThicknessChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        var icon = (LucideIcon)d;
        icon._path.StrokeThickness = (double)e.NewValue;
    }

    private static void OnStrokeBrushChanged(DependencyObject d, DependencyPropertyChangedEventArgs e)
    {
        var icon = (LucideIcon)d;
        if (e.NewValue is Brush b)
        {
            BindingOperations.ClearBinding(icon._path, Shape.StrokeProperty);
            icon._path.Stroke = b;
        }
        else
        {
            icon._path.SetBinding(Shape.StrokeProperty, new Binding("Foreground")
            {
                RelativeSource = new RelativeSource(RelativeSourceMode.FindAncestor, typeof(Control), 1),
            });
        }
    }
}
