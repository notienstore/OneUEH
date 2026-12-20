using System.Collections.Concurrent;
using System.IO;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace OneUEH.App.Services;

/// <summary>
/// Offline crisp 32x32 vector icon renderer matching ALL 47 functional icons in src/components/PortalIcon.tsx,
/// plus expressive Zeen mascot PNGs strictly for AccountAvatar / AccountVerified (34–36px rail footer).
/// </summary>
public static class PortalIconFactory
{
    private static readonly ConcurrentDictionary<string, ImageSource> Cache = new(StringComparer.Ordinal);

    private static readonly Dictionary<string, string> AccountZeenFiles = new(StringComparer.Ordinal)
    {
        ["AccountAvatar"] = "zeen-wave",
        ["AccountVerified"] = "zeen-suit-rose",
    };

    public static ImageSource Get(string? name, bool onDarkRail = false)
    {
        var key = string.IsNullOrWhiteSpace(name) ? "Globe" : name;
        return Cache.GetOrAdd(onDarkRail ? $"{key}|rail" : key, _ => LoadAccountZeenOrVector(key, onDarkRail));
    }

    private static ImageSource LoadAccountZeenOrVector(string name, bool onDarkRail)
    {
        if (AccountZeenFiles.TryGetValue(name, out var fileName))
        {
            var candidates = new[]
            {
                Path.Combine(AppContext.BaseDirectory, "wwwroot", "zeen-icons", $"{fileName}.png"),
                Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "public", "zeen-icons", $"{fileName}.png"),
            };
            foreach (var path in candidates)
            {
                try
                {
                    var full = Path.GetFullPath(path);
                    if (!File.Exists(full)) continue;
                    var bmp = new BitmapImage();
                    bmp.BeginInit();
                    bmp.CacheOption = BitmapCacheOption.OnLoad;
                    bmp.UriSource = new Uri(full, UriKind.Absolute);
                    bmp.EndInit();
                    bmp.Freeze();
                    return bmp;
                }
                catch
                {
                    // Fall back to vector emblem below
                }
            }
        }
        return Build(name, onDarkRail);
    }

    private static DrawingImage Build(string name, bool onDarkRail)
    {
        var teal = onDarkRail ? "#7CE0E8" : "#005C67";
        var tealMid = onDarkRail ? "#B8F2F7" : "#19818C";
        var gold = onDarkRail ? "#F5CE52" : "#D6A429";
        var laptopScreen = onDarkRail ? "#FFFFFF" : "#CFEAEC";
        var laptopBase = onDarkRail ? "#B8F2F7" : "#6B8E94";
        var group = new DrawingGroup();
        // Transparent 32x32 viewBox anchor so all icons align identically
        group.Children.Add(new GeometryDrawing(Brushes.Transparent, null, new RectangleGeometry(new Rect(0, 0, 32, 32))));

        switch (name)
        {
            case "GraduationCap":
                Fill(group, "M7 15.5v5.2c0 2.1 4 4.3 9 4.3s9-2.2 9-4.3v-5.2L16 20l-9-4.5Z", teal);
                Fill(group, "M16 6 2 12.6 16 19.2l14-6.6L16 6Z", tealMid);
                Fill(group, "M16 6 2 12.6l14 3.4V6Z", "#329CA7", 0.55);
                Circle(group, 16, 12.5, 1.4, gold);
                Stroke(group, "M27.5 13.7v7.5", "#F28C28", 2.0);
                Circle(group, 27.5, 22.3, 2.1, "#F26F33");
                break;
            case "Laptop":
                Rect(group, 4, 6.5, 24, 16, 2.8, teal);
                Rect(group, 6.5, 9, 19, 11, 1.4, laptopScreen);
                Fill(group, "M13.5 11.7v5.6l5.2-2.8-5.2-2.8Z", "#F26F33");
                Fill(group, "M2 23.5h28l-1.8 2.6a1.6 1.6 0 0 1-1.3.7H5.1a1.6 1.6 0 0 1-1.3-.7L2 23.5Z", laptopBase);
                break;
            case "FileText":
                Rect(group, 6, 3.5, 20, 25, 3.2, "#E9F0F2");
                Fill(group, "M6 6.7A3.2 3.2 0 0 1 9.2 3.5h13.6A3.2 3.2 0 0 1 26 6.7V10H6V6.7Z", "#005C67");
                Rect(group, 10, 13.5, 12, 2, 1, "#3B7D85");
                Rect(group, 10, 17.8, 12, 2, 1, "#7CA3A8");
                Rect(group, 10, 22.1, 8, 2, 1, "#7CA3A8");
                Fill(group, "M21 3.5h4v7l-2-1.4-2 1.4v-7Z", "#F26F33");
                break;
            case "UserCheck":
                Circle(group, 13.5, 11, 5.2, "#1E7A85");
                Fill(group, "M4.5 26c0-4.6 4-8 9-8s9 3.4 9 8v1.2H4.5V26Z", "#005C67");
                Circle(group, 23.5, 21.5, 5.5, "#1E9E6E");
                Stroke(group, "M21 21.5 L22.8 23.3 L26.4 19.6", "#FFFFFF", 2.1);
                break;
            case "Briefcase":
                Stroke(group, "M11.5 9V7.2A2.2 2.2 0 0 1 13.7 5h4.6a2.2 2.2 0 0 1 2.2 2.2V9", "#005C67", 2.4);
                Rect(group, 3.5, 9, 25, 18, 3.4, "#C95E26");
                Fill(group, "M3.5 12.4A3.4 3.4 0 0 1 6.9 9h18.2a3.4 3.4 0 0 1 3.4 3.4V17H3.5v-4.6Z", "#F27E3A");
                Rect(group, 13, 15, 6, 4.4, 1.2, "#FFD166");
                break;
            case "ClipboardCheck":
                Rect(group, 6, 6, 20, 22.5, 3, "#2B5B78");
                Rect(group, 8.5, 8.5, 15, 17.5, 1.5, "#F2F6F9");
                Rect(group, 11.5, 3.5, 9, 5, 1.8, "#5D8BA6");
                Stroke(group, "M11.5 14 L13.1 15.6 L16.3 12.4", "#1E9E6E", 2.0);
                Rect(group, 18, 13.2, 3.5, 1.8, 0.9, "#9BB4C4");
                Stroke(group, "M11.5 20.3 L13.1 21.9 L16.3 18.7", "#1E9E6E", 2.0);
                Rect(group, 18, 19.5, 3.5, 1.8, 0.9, "#9BB4C4");
                break;
            case "ShieldAlert":
                Fill(group, "M16 3 5.5 7.4v7.9c0 6.8 4.4 11.7 10.5 13.7 6.1-2 10.5-6.9 10.5-13.7V7.4L16 3Z", "#E36426");
                Fill(group, "M16 5.6 8 9v6.2c0 5.1 3.2 8.9 8 10.6V5.6Z", "#F68D4D", 0.55);
                Rect(group, 14.6, 10, 2.8, 8.5, 1.4, "#FFFFFF");
                Circle(group, 16, 21.7, 1.7, "#FFFFFF");
                break;
            case "CheckCircle2":
                Circle(group, 16, 16, 11.5, "#2B5B78");
                Circle(group, 16, 16, 8.8, "#3D7C9E");
                Stroke(group, "M11.2 16.2 L14.5 19.5 L21 12.7", "#FFFFFF", 2.8);
                break;
            case "FileBadge2":
                Rect(group, 5, 4, 22, 24, 3, "#FFF3EC", "#E8B99D", 1.0);
                Rect(group, 9, 8.5, 14, 2.2, 1.1, "#005C67");
                Rect(group, 9, 13, 9, 1.8, 0.9, "#9CB3B6");
                Fill(group, "M19.5 22v6l2.5-1.5 2.5 1.5v-6", "#C94E16");
                Circle(group, 22, 19.5, 4.6, "#F26F33");
                Circle(group, 22, 19.5, 2.2, "#FFD166");
                break;
            case "CreditCard":
                Rect(group, 3, 7, 26, 18, 3.4, "#005C67");
                Rect(group, 3, 11, 26, 3.8, 0, "#0A3F45");
                Rect(group, 6.5, 17.5, 6, 4.2, 1.1, "#D6A429");
                Rect(group, 14.5, 18.6, 5, 2, 1, "#7DC4CC");
                Circle(group, 22.8, 19.6, 2.3, "#F26F33");
                Circle(group, 25.2, 19.6, 2.3, "#D6A429", 0.9);
                break;
            case "CalendarPlus":
                Rect(group, 4, 6.5, 22, 21, 3.2, "#F3F6F8", "#CDD9DE", 1.0);
                Fill(group, "M4 9.7A3.2 3.2 0 0 1 7.2 6.5h15.6A3.2 3.2 0 0 1 26 9.7V13H4V9.7Z", "#E36426");
                Rect(group, 9, 4, 2.6, 5, 1.3, "#005C67");
                Rect(group, 18.4, 4, 2.6, 5, 1.3, "#005C67");
                Rect(group, 8, 16.5, 3.6, 3.2, 0.8, "#9BB5BA");
                Rect(group, 13.2, 16.5, 3.6, 3.2, 0.8, "#9BB5BA");
                Circle(group, 23.5, 23.5, 5.5, "#005C67");
                Stroke(group, "M23.5 21v5 M21 23.5h5", "#FFFFFF", 2.0);
                break;
            case "Activity":
                Circle(group, 16, 16, 12, "#E0F3EC");
                Stroke(group, "M5.5 16.5h4.8l2.7-6.5 4.2 12 3-7.5 1.8 2h4.5", "#1E7A5C", 2.8);
                Circle(group, 13, 10, 2.2, "#F26F33");
                break;
            case "HeartHandshake":
                Fill(group, "M16 26.5S5.5 20.1 5.5 12.6A5.9 5.9 0 0 1 16 8.9a5.9 5.9 0 0 1 10.5 3.7c0 7.5-10.5 13.9-10.5 13.9Z", onDarkRail ? "#F48454" : "#E96D3B");
                Fill(group, "M16 26.5S5.5 20.1 5.5 12.6A5.9 5.9 0 0 1 16 8.9v17.6Z", "#F48A5A", 0.5);
                Stroke(group, "M11 16.2c1.8 2 4.3 2.5 6.4.8l3.1-2.5", "#FFFFFF", 2.0);
                break;
            case "Sparkles":
                Fill(group, "M14 4.5 16.3 11l6.5 2.3-6.5 2.3L14 22l-2.3-6.4L5.2 13.3l6.5-2.3L14 4.5Z", "#D6A429");
                Fill(group, "M23.5 17.5l1.2 3.2 3.2 1.2-3.2 1.2-1.2 3.2-1.2-3.2-3.2-1.2 3.2-1.2 1.2-3.2Z", "#1E7A5C");
                Circle(group, 24, 7.5, 2.2, "#F26F33");
                break;
            case "Smile":
                Circle(group, 16, 16, 11.5, "#D6A429");
                Circle(group, 12, 13.5, 1.6, "#4A3506");
                Circle(group, 20, 13.5, 1.6, "#4A3506");
                Stroke(group, "M11.2 18.8a5.4 5.4 0 0 0 9.6 0", "#4A3506", 2.2);
                Circle(group, 9.2, 17.2, 1.8, "#F26F33", 0.4);
                Circle(group, 22.8, 17.2, 1.8, "#F26F33", 0.4);
                break;
            case "Stethoscope":
                Circle(group, 16, 16, 11.5, "#1E8E68");
                Rect(group, 13.3, 8.5, 5.4, 15, 1.6, "#FFFFFF");
                Rect(group, 8.5, 13.3, 15, 5.4, 1.6, "#FFFFFF");
                break;
            case "Languages":
                Rect(group, 12, 11, 15.5, 12.5, 3.5, "#F26F33");
                Fill(group, "M22.5 23.5 L25.3 26.7 V23.5 Z", "#F26F33");
                Rect(group, 4.5, 5.5, 16, 13, 3.5, "#005C67");
                Fill(group, "M8.5 18.5 L6 21.8 V18.5 Z", "#005C67");
                Stroke(group, "M10.5 14.8 L12.5 9.2 L14.5 14.8 M11.2 13 H13.8", "#FFFFFF", 1.5);
                Stroke(group, "M17.8 15.5 H22 L17.8 20.3 H22", "#FFFFFF", 1.4);
                break;
            case "Home":
                Fill(group, "M6.5 14.5h19V25a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 25V14.5Z", "#EFE4D6");
                Fill(group, "M16 4.5 3.2 15.2a1.2 1.2 0 0 0 .8 2.1h24a1.2 1.2 0 0 0 .8-2.1L16 4.5Z", "#C94E16");
                Rect(group, 13, 19, 6, 8.5, 1.4, "#005C67");
                Circle(group, 17.2, 23.2, 0.8, "#FFD166");
                break;
            case "Building":
                Rect(group, 6, 4.5, 20, 23.5, 2.5, "#1E7A5C");
                Rect(group, 9.5, 8, 3.5, 3.5, 0.8, "#FFE08A");
                Rect(group, 14.3, 8, 3.5, 3.5, 0.8, "#CFEAEC");
                Rect(group, 19, 8, 3.5, 3.5, 0.8, "#FFE08A");
                Rect(group, 9.5, 13.5, 3.5, 3.5, 0.8, "#CFEAEC");
                Rect(group, 14.3, 13.5, 3.5, 3.5, 0.8, "#FFE08A");
                Rect(group, 19, 13.5, 3.5, 3.5, 0.8, "#CFEAEC");
                Rect(group, 13, 20.5, 6, 7.5, 1, "#0F4D3A");
                break;
            case "Building2":
                Rect(group, 5, 9, 10, 19, 1.6, "#1E4D45");
                Rect(group, 14, 4, 13, 24, 2, "#2B5B78");
                Rect(group, 17, 8, 3, 3, 0.6, "#CBECEF");
                Rect(group, 21.5, 8, 3, 3, 0.6, "#FFE08A");
                Rect(group, 17, 13.5, 3, 3, 0.6, "#FFE08A");
                Rect(group, 21.5, 13.5, 3, 3, 0.6, "#CBECEF");
                Rect(group, 18.2, 21, 4.6, 7, 0.8, "#15374B");
                break;
            case "HelpCircle":
                Circle(group, 16, 16, 11.5, "#1E7A5C");
                Circle(group, 16, 16, 8.8, "#2CA37B");
                Stroke(group, "M12.7 13.1 C12.7 10.6 19.3 10.6 19.3 13.2 C19.3 15.1 16 15.4 16 17.5", "#FFFFFF", 2.4);
                Circle(group, 16, 21.3, 1.4, "#FFFFFF");
                break;
            case "BookOpen":
                Fill(group, "M4 8.2C4 6.7 5.2 5.7 6.8 5.9 10.6 6.3 14 7.7 16 9.8V26c-2-1.8-5.4-3-9.3-3.2A2.7 2.7 0 0 1 4 20.1V8.2Z", "#005C67");
                Fill(group, "M28 8.2c0-1.5-1.2-2.5-2.8-2.3-3.8.4-7.2 1.8-9.2 3.9V26c2-1.8 5.4-3 9.3-3.2a2.7 2.7 0 0 0 2.7-2.7V8.2Z", "#2A8F9A");
                Fill(group, "M6.5 8.5c3.2.3 6.2 1.3 8 2.9v11.8c-1.8-1.4-4.8-2.3-8-2.5V8.5Z", "#EFF5F6");
                Fill(group, "M25.5 8.5c-3.2.3-6.2 1.3-8 2.9v11.8c1.8-1.4 4.8-2.3 8-2.5V8.5Z", "#DDE9EB");
                Fill(group, "M20.5 7.2h3.2v8.2l-1.6-1.2-1.6 1.2V7.2Z", "#F26F33");
                break;
            case "Library":
                Rect(group, 4, 6, 6.5, 20, 1.6, "#005C67");
                Rect(group, 5.3, 9, 3.9, 2, 0.6, "#9FD6DC");
                Rect(group, 11.5, 4.5, 6.8, 21.5, 1.6, "#1E7A5C");
                Rect(group, 12.8, 8, 4.2, 2.2, 0.6, "#BCE8D7");
                Rect(group, 19.5, 6.5, 6.8, 18.5, 1.6, "#E36426");
                Rect(group, 3, 25.5, 26, 2.6, 1.3, "#637882");
                break;
            case "FlaskConical":
                Fill(group, "M12.5 5h7v6.6l7.2 12.2a3 3 0 0 1-2.6 4.5H7.9a3 3 0 0 1-2.6-4.5l7.2-12.2V5Z", "#DCECEF");
                Fill(group, "M9.4 18h13.2l4.1 6.8a2 2 0 0 1-1.7 3H7a2 2 0 0 1-1.7-3L9.4 18Z", "#1E7A85");
                Rect(group, 10.8, 4, 10.4, 2.8, 1.4, "#005C67");
                Circle(group, 13.5, 22.8, 1.8, "#7CE0C3");
                Circle(group, 18.8, 21, 1.3, "#FFD166");
                Circle(group, 16.5, 14, 1.2, "#F26F33");
                break;
            case "Flame":
                Fill(group, "M16.5 3.5c2 4.2 6.8 6.8 8.2 12.2 1.2 4.7-.7 11.8-8.7 12.8-7.4-.9-10.3-7.1-8.4-12.6.9-2.5 2.4-4 3.4-5.4-.1 2.2.8 3.6 1.8 4.2-.6-3.9 1.6-7.8 3.7-11.2Z", "#E85D1F");
                Fill(group, "M16.2 12.5c1.5 2.3 4.3 4 4.8 7.5.5 3.2-1.4 7-5 7.5-3.9-.4-5.5-3.6-4.6-6.9.6-2 1.9-3.1 2.7-4.5.1 1.4.8 2.2 1.4 2.5-.2-2 .1-4.3.7-6.1Z", "#F8B12D");
                Circle(group, 16, 23.2, 2.5, "#FFF0A8");
                break;
            case "SearchCheck":
                Stroke(group, "M20.8 20.8 L27 27", "#005C67", 3.6);
                Circle(group, 14.2, 14.2, 8.8, "#E3F2F3", 1.0, "#005C67", 2.4);
                Stroke(group, "M10.5 14.3 L13.1 16.9 L18.3 11.6", "#1E9E6E", 2.3);
                break;
            case "Map":
                Fill(group, "M4 9.5 12 6v17l-8 3.5v-17Z", "#77BFA3");
                Fill(group, "M12 6 L20 9.5v17L12 23V6Z", "#EBF4EE");
                Fill(group, "M20 9.5 L28 6v17l-8 3.5v-17Z", "#6AA8C2");
                Fill(group, "M20.5 5.5a5 5 0 0 0-5 5c0 3.7 5 8.5 5 8.5s5-4.8 5-8.5a5 5 0 0 0-5-5Z", "#F26F33");
                Circle(group, 20.5, 10.4, 2.0, "#FFFFFF");
                break;
            case "Leaf":
                Fill(group, "M16 26C16 14 23 8 27.5 6.5 26 16.5 22 22.5 16 26Z", "#1E8E68");
                Fill(group, "M16 26C15 17 10 11 4.5 9.5 6 19 10 24 16 26Z", "#4DC293");
                Stroke(group, "M16 27.5V16", "#135A42", 1.8);
                break;
            case "Lightbulb":
                Stroke(group, "M16 4v2 M6.8 8.3l1.4 1.4 M25.2 8.3l-1.4 1.4 M4 16h2 M26 16h2", "#D6A429", 2.0);
                Fill(group, "M16 8a7.4 7.4 0 0 0-5 12.8c.9.9 1.5 2.1 1.7 3.2h6.6c.2-1.1.8-2.3 1.7-3.2A7.4 7.4 0 0 0 16 8Z", "#F5BA2E");
                Rect(group, 12.5, 23.5, 7, 3, 1.2, "#005C67");
                Rect(group, 13.5, 26.5, 5, 2, 1, "#4A777D");
                break;
            case "Bus":
                Rect(group, 4.5, 6, 23, 18, 4.2, "#005C67");
                Rect(group, 7, 9, 18, 7.5, 2, "#CBECEF");
                Rect(group, 7, 18.5, 18, 2, 1, "#F26F33");
                Circle(group, 9.2, 21.5, 1.4, "#FFD166");
                Circle(group, 22.8, 21.5, 1.4, "#FFD166");
                Rect(group, 7, 24, 4.2, 3.2, 1.4, "#2A3B42");
                Rect(group, 20.8, 24, 4.2, 3.2, 1.4, "#2A3B42");
                break;
            case "Landmark":
                Fill(group, "M16 4 4 10.5h24L16 4Z", "#005C67");
                Fill(group, "M16 6.2 8.2 10.5h15.6L16 6.2Z", "#F26F33");
                Rect(group, 6, 12.5, 3.2, 11, 0.8, "#2F7E87");
                Rect(group, 11.6, 12.5, 3.2, 11, 0.8, "#2F7E87");
                Rect(group, 17.2, 12.5, 3.2, 11, 0.8, "#2F7E87");
                Rect(group, 22.8, 12.5, 3.2, 11, 0.8, "#2F7E87");
                Rect(group, 3.5, 23.5, 25, 3.8, 1.2, "#005C67");
                break;
            case "Mail":
                Rect(group, 3.5, 7, 25, 18, 3.2, "#F5F7F9", "#D5DFE3", 1.0);
                Stroke(group, "M4.2 8.4 L16 17.6 L27.8 8.4", "#E04E39", 2.8);
                Fill(group, "M3.5 10.5v11.3a3.2 3.2 0 0 0 3.2 3.2H8V14l-4.5-3.5Z", "#2B5B78");
                Fill(group, "M28.5 10.5v11.3a3.2 3.2 0 0 1-3.2 3.2H24V14l4.5-3.5Z", "#1E8E68");
                break;
            case "MessageSquare":
                group.Children.Add(new GeometryDrawing(MakeBrush(onDarkRail ? "#A7AEFF" : "#6366F1", 0.92), null, new RectangleGeometry(new Rect(12, 9, 16, 14), 3.5, 3.5)));
                Rect(group, 4, 6, 17, 15, 3.8, onDarkRail ? "#6870E5" : "#464EB8");
                Circle(group, 24, 7.5, 2.6, "#32D4C0");
                Stroke(group, "M9.5 11.5 H15.5 M12.5 11.5 V17.5", "#FFFFFF", 2.1);
                break;
            case "Users":
                Circle(group, 21.5, 12, 4, "#5B7A67");
                Fill(group, "M16 25.5c0-3.7 2.8-6.4 6.5-6.4 3.2 0 5.5 2.4 5.5 6.4H16Z", "#5B7A67");
                Circle(group, 11.5, 11.5, 4.6, "#005C67");
                Fill(group, "M4 26c0-4.2 3.4-7.4 7.5-7.4s7.5 3.2 7.5 7.4H4Z", "#005C67");
                break;
            case "KeyRound":
                Circle(group, 11.5, 14, 6.8, "#D6A429");
                Circle(group, 11.5, 14, 2.8, "#FFF7E2");
                Fill(group, "M16.5 18 L26 27.5 L23.4 29.7 L21.2 27.5 L19.4 29.3 L17 26.9 L18.8 25.1 L14.3 20.6 Z", "#005C67");
                break;
            case "ShieldCheck":
                Fill(group, "M16 3 5.5 7.4v7.9c0 6.8 4.4 11.7 10.5 13.7 6.1-2 10.5-6.9 10.5-13.7V7.4L16 3Z", "#005C67");
                Fill(group, "M16 5.6 8 9v6.2c0 5.1 3.2 8.9 8 10.6V5.6Z", "#2A8F9A", 0.55);
                Stroke(group, "M11.5 16 L14.6 19.1 L20.6 12.9", "#5CE0B2", 2.6);
                break;
            case "Award":
                Fill(group, "M11 19 8.5 28.5l7.5-3.4 7.5 3.4L21 19H11Z", "#005C67");
                Circle(group, 16, 12.5, 8.2, "#D6A429");
                Circle(group, 16, 12.5, 5.5, "#F8CA52");
                Fill(group, "M16 9 L17.1 11.3 L19.6 11.7 L17.8 13.5 L18.2 16 L16 14.8 L13.8 16 L14.2 13.5 L12.4 11.7 L14.9 11.3 Z", "#C94E16");
                break;
            case "UserPlus":
                Circle(group, 13.5, 11, 5.2, "#B03B1E");
                Fill(group, "M4.5 26c0-4.6 4-8 9-8s9 3.4 9 8v1.2H4.5V26Z", "#D95C1F");
                Circle(group, 23.5, 21.5, 5.5, "#005C67");
                Stroke(group, "M23.5 19v5 M21 21.5h5", "#FFFFFF", 2.0);
                break;
            case "DoorOpen":
                Rect(group, 6, 4, 20, 24, 2, "#F9E3AE");
                Fill(group, "M7.5 4.5 18 7.5v20L7.5 24.5v-20Z", "#005C67");
                Circle(group, 15, 17.5, 1.2, "#FFD166");
                Rect(group, 4, 26.5, 24, 2, 1, "#8C9FA6");
                break;
            case "Scale":
                Rect(group, 14.7, 6, 2.6, 20, 1.2, "#2B5B78");
                Rect(group, 9, 25, 14, 3, 1.4, "#005C67");
                Rect(group, 6, 8, 20, 2.4, 1.2, "#D6A429");
                Fill(group, "M8.5 10.4 4.8 18h7.4l-3.7-7.6Z", "#77AFCB");
                Fill(group, "M23.5 10.4 19.8 18h7.4l-3.7-7.6Z", "#77AFCB");
                Circle(group, 16, 6.5, 2.2, "#F26F33");
                break;
            case "Cpu":
                Stroke(group, "M12 4v4 M16 4v4 M20 4v4 M12 24v4 M16 24v4 M20 24v4 M4 12h4 M4 16h4 M4 20h4 M24 12h4 M24 16h4 M24 20h4", "#D6A429", 2.2);
                Rect(group, 7.5, 7.5, 17, 17, 3.2, "#005C67");
                Rect(group, 11.5, 11.5, 9, 9, 1.8, "#3BB5C2");
                Circle(group, 16, 16, 2.0, "#FFE08A");
                break;
            case "Sparkle":
                Fill(group, "M16 3.5 19.8 12.2 28.5 16l-8.7 3.8L16 28.5l-3.8-8.7L3.5 16l8.7-3.8L16 3.5Z", "#D6A429");
                Fill(group, "M16 8.5 18.2 13.8 23.5 16l-5.3 2.2L16 23.5l-2.2-5.3L8.5 16l5.3-2.2L16 8.5Z", "#FFF2B8");
                break;
            case "MapPin":
                Stroke(group, "M5 24c2.8-2 5.6-2 8.4 0s5.6 2 8.4 0 5.2-2 5.2 0", "#008996", 2.6);
                Fill(group, "M16 4a8 8 0 0 0-8 8c0 5.5 8 13.2 8 13.2S24 17.5 24 12a8 8 0 0 0-8-8Z", "#E36426");
                Circle(group, 16, 12, 3.2, "#FFFFFF");
                break;
            case "Compass":
                Circle(group, 16, 16, 11.5, "#005C67");
                Circle(group, 16, 16, 8.8, "#E6F2F3");
                Fill(group, "M19.8 12.2 17.6 17.6 12.2 19.8 14.4 14.4 19.8 12.2Z", "#F26F33");
                Fill(group, "M16 16 17.6 17.6 12.2 19.8 14.4 14.4 16 16Z", "#005C67");
                Circle(group, 16, 16, 1.4, "#FFFFFF");
                break;
            case "Link2":
                Rect(group, 3.5, 11, 14, 10, 5, null, "#005C67", 3.2);
                Rect(group, 14.5, 11, 14, 10, 5, null, "#F26F33", 3.2);
                break;
            case "MessageCircle":
                Fill(group, "M16 5C9.4 5 4 9.5 4 15c0 2.7 1.3 5.2 3.5 7l-1.3 4.8 5.2-2.5c1.4.4 3 .7 4.6.7 6.6 0 12-4.5 12-10S22.6 5 16 5Z", "#005C67");
                Circle(group, 11.5, 15, 1.7, "#FFFFFF");
                Circle(group, 16, 15, 1.7, "#FFFFFF");
                Circle(group, 20.5, 15, 1.7, "#FFD166");
                break;
            case "AccountAvatar":
                Rect(group, 2, 2, 28, 28, 9, "#E6F2F3");
                Circle(group, 16, 12.5, 5, "#005C67");
                Fill(group, "M7.5 26.5c0-4.6 3.8-7.7 8.5-7.7s8.5 3.1 8.5 7.7a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3Z", "#008996");
                Stroke(group, "M12.5 19.3 L16 23 L19.5 19.3", "#F26F33", 2.2);
                break;
            case "AccountVerified":
                Rect(group, 2, 2, 28, 28, 9, "#E6F4EF");
                Circle(group, 15, 12.5, 4.8, "#005C67");
                Fill(group, "M6.8 26c0-4.4 3.7-7.4 8.2-7.4s8.2 3 8.2 7.4a2.8 2.8 0 0 1-2.8 2.8H9.6A2.8 2.8 0 0 1 6.8 26Z", "#1E7A5C");
                Circle(group, 24, 23.5, 6, "#22A06B", 1.0, "#FFFFFF", 1.8);
                Stroke(group, "M21.4 23.5 L23.2 25.3 L26.7 21.8", "#FFFFFF", 1.8);
                break;
            case "Globe":
            default:
                Circle(group, 16, 16, 11.5, "#0D7A87");
                Fill(group, "M8.5 9.5c2.2 1.2 4.5.3 6.2 1.8 1.5 1.3.7 3.7 2.8 4.4 2.3.8 4.3-.4 6.2 1.2-.5 4.8-4 9-8.8 9.9-.2-2-.9-3.6-2.5-4.3-2-.9-1.7-3.4-3.7-4.5-1.2-.7-1.6-2.4-1.3-4.1.2-1.6.5-3.1 1.1-4.4Z", "#39B08A");
                var orbit = new EllipseGeometry(new Point(16, 16), 13.8, 5.2, new RotateTransform(-24, 16, 16));
                group.Children.Add(new GeometryDrawing(null, MakePen("#F28C28", 1.8), orbit));
                Circle(group, 27.2, 11.2, 2.1, "#F26F33");
                break;
        }

        group.Freeze();
        var img = new DrawingImage(group);
        img.Freeze();
        return img;
    }

    private static Brush MakeBrush(string hex, double opacity = 1.0)
    {
        var color = (Color)ColorConverter.ConvertFromString(hex);
        var b = new SolidColorBrush(color) { Opacity = opacity };
        b.Freeze();
        return b;
    }

    private static Pen MakePen(string hex, double thickness)
    {
        var p = new Pen(MakeBrush(hex), thickness)
        {
            StartLineCap = PenLineCap.Round,
            EndLineCap = PenLineCap.Round,
            LineJoin = PenLineJoin.Round,
        };
        p.Freeze();
        return p;
    }

    private static void Fill(DrawingGroup g, string path, string hex, double opacity = 1.0)
    {
        var geo = Geometry.Parse(path);
        geo.Freeze();
        g.Children.Add(new GeometryDrawing(MakeBrush(hex, opacity), null, geo));
    }

    private static void Stroke(DrawingGroup g, string path, string hex, double width)
    {
        var geo = Geometry.Parse(path);
        geo.Freeze();
        g.Children.Add(new GeometryDrawing(null, MakePen(hex, width), geo));
    }

    private static void Circle(DrawingGroup g, double cx, double cy, double r, string fillHex, double opacity = 1.0, string? strokeHex = null, double strokeWidth = 0)
    {
        var geo = new EllipseGeometry(new Point(cx, cy), r, r);
        geo.Freeze();
        g.Children.Add(new GeometryDrawing(MakeBrush(fillHex, opacity), strokeHex is null ? null : MakePen(strokeHex, strokeWidth), geo));
    }

    private static void Rect(DrawingGroup g, double x, double y, double w, double h, double radius, string? fillHex, string? strokeHex = null, double strokeWidth = 0)
    {
        var geo = new RectangleGeometry(new Rect(x, y, w, h), radius, radius);
        geo.Freeze();
        g.Children.Add(new GeometryDrawing(
            fillHex is null ? null : MakeBrush(fillHex),
            strokeHex is null ? null : MakePen(strokeHex, strokeWidth),
            geo));
    }
}
