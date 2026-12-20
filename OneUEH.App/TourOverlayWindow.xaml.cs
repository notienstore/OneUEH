using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;

namespace OneUEH.App;

public partial class TourOverlayWindow : Window
{
    public sealed record TourStepDef(string Key, string Title, string Description, string Placement);

    private static readonly TourStepDef[] Steps =
    [
        new("home-search", "Tìm nhanh mọi cổng UEH",
            "Gõ tên cổng (Student, LMS, DRS, học phí, Quiz…) để lọc ngay trên trang chủ, hoặc nhấn Ctrl + K ở bất cứ đâu để mở thanh tìm nhanh.",
            "bottom"),
        new("home-cards", "Các mục sinh viên hay dùng nhất",
            "Gom gọn 4 nhóm thiết yếu: Đăng nhập, Học tập hằng ngày, Quiz/Rèn luyện và Thủ tục & Hỗ trợ. Bấm vào từng dòng để mở thẳng trang.",
            "top"),
        new("nav-drawer", "Ngăn danh mục đầy đủ",
            "Chứa toàn bộ cổng thông tin UEH chia theo từng nhóm. Bạn có thể ghim cổng hay dùng lên thanh bên trái.",
            "right"),
        new("nav-contacts", "Danh bạ liên hệ phòng ban",
            "Tra nhanh email, số điện thoại và đầu mối phụ trách của các phòng ban UEH khi cần hỗ trợ thủ tục.",
            "right"),
        new("rail-pinned", "Lối tắt đã ghim",
            "Các cổng bạn mở hằng ngày nằm sẵn tại đây. Dấu chấm xanh báo hiệu tab đang chạy nền — bấm để chuyển ngay.",
            "right"),
        new("rail-add", "Thêm liên kết riêng",
            "Bấm vào đây để gắn thêm công cụ cá nhân như Notion, Google Drive hay ChatGPT ngay trong OneUEH.",
            "right"),
        new("nav-personalize", "Cá nhân hóa bố cục",
            "Tùy chỉnh cổng được ghim, ẩn/hiện danh mục hoặc sắp xếp lại thứ tự hiển thị theo đúng nhu cầu học kỳ.",
            "right"),
        new("nav-settings", "Cài đặt, khóa app & cập nhật",
            "Đặt mật khẩu khóa ứng dụng, đổi thư mục tải xuống, kiểm tra cập nhật mới hoặc xem lại hướng dẫn ban đầu.",
            "right"),
        new("rail-auth", "Trung tâm Đăng nhập & Phiên",
            "Chọn 1 trong 3 cách đăng nhập (UEH, Google SSO, Teams) để dùng chung phiên cho toàn bộ cổng và giữ nguyên sau cập nhật. Nhớ xóa phiên khi dùng máy phòng lab.",
            "right"),
        new("titlebar-downloads", "Quản lý tải xuống",
            "Bấm vào đây để xem danh sách tệp vừa tải từ LMS hoặc cổng trường và mở nhanh tệp hoặc thư mục lưu.",
            "bottom"),
        new("titlebar-newtab", "Mở tab trình duyệt tự do",
            "Bấm dấu + để mở tab trống duyệt web bình thường ngay trong OneUEH, vẫn dùng chung phiên đăng nhập với các cổng UEH.",
            "bottom"),
    ];

    private const double Pad = 6;
    private const double Gap = 14;
    private const double EdgeMargin = 16;
    private const double CardWidth = 320;
    private const double ArrowDepth = 9;
    private const double ArrowHalfWidth = 8;

    private readonly Func<string, Rect> _resolveTargetRect;
    private readonly Action _onFinished;
    private int _stepIndex;
    private bool _showWelcome;
    private bool _closedNotified;
    private double _cornerRadius = 8;

    public TourOverlayWindow(Func<string, Rect> resolveTargetRect, Action onFinished)
    {
        InitializeComponent();
        _resolveTargetRect = resolveTargetRect;
        _onFinished = onFinished;

        LoadAssets();
        BuildStepContent();
        Loaded += (_, _) =>
        {
            Focus();
            UpdateLayoutAndVisuals();
            NextBtn.Focus();
        };
        Closed += (_, _) => NotifyFinishedOnce();
    }

    public void SetWindowCornerRadius(double radius)
    {
        _cornerRadius = radius;
        UpdateScrimGeometry(Rect.Empty);
        UpdateLayoutAndVisuals();
    }

    public void RefreshTargetPosition()
    {
        if (!IsLoaded) return;
        UpdateLayoutAndVisuals();
    }

    public void CloseSilently()
    {
        _closedNotified = true;
        try
        {
            Close();
        }
        catch
        {
            // Ignore if already closing with owner
        }
    }

    private void LoadAssets()
    {
        var logo = MainWindow.ResolvePublicAsset("oneueh-logo.png");
        if (logo is not null)
            WelcomeLogo.Source = MainWindow.LoadBitmap(logo);
        var mascot = MainWindow.ResolvePublicAsset("zeen-welcome.png");
        if (mascot is not null)
            WelcomeMascot.Source = MainWindow.LoadBitmap(mascot);
    }

    private void BuildStepContent()
    {
        if (_showWelcome)
        {
            CardCanvas.Visibility = Visibility.Collapsed;
            HighlightCanvas.Visibility = Visibility.Collapsed;
            WelcomeCard.Visibility = Visibility.Visible;
            UpdateScrimGeometry(Rect.Empty);
            FinishBtn.Focus();
            return;
        }

        WelcomeCard.Visibility = Visibility.Collapsed;
        CardCanvas.Visibility = Visibility.Visible;
        HighlightCanvas.Visibility = Visibility.Visible;

        var step = Steps[_stepIndex];
        var isFirst = _stepIndex == 0;
        var isLast = _stepIndex == Steps.Length - 1;

        StepCounterText.Text = $"Bước {_stepIndex + 1} / {Steps.Length}";
        StepTitleText.Text = step.Title;
        StepDescText.Text = step.Description;
        PrevBtn.Visibility = isFirst ? Visibility.Collapsed : Visibility.Visible;
        NextBtnLabel.Text = isLast ? "Xong" : "Tiếp";
        NextBtnIcon.Visibility = isLast ? Visibility.Collapsed : Visibility.Visible;

        RenderStepDots();
        UpdateLayoutAndVisuals();
    }

    private void RenderStepDots()
    {
        StepDotsPanel.Children.Clear();
        for (var i = 0; i < Steps.Length; i++)
        {
            var isCurrent = i == _stepIndex;
            var isPast = i < _stepIndex;
            StepDotsPanel.Children.Add(new Border
            {
                Width = isCurrent ? 18 : 6,
                Height = 6,
                CornerRadius = new CornerRadius(3),
                Margin = new Thickness(0, 0, 5, 0),
                Background = (Brush)FindResource(isCurrent
                    ? "PrimaryBrush"
                    : isPast
                        ? "PrimaryTextBrush"
                        : "BorderBrush"),
                Opacity = isCurrent ? 1.0 : isPast ? 0.45 : 0.7,
            });
        }
    }

    private void UpdateLayoutAndVisuals()
    {
        var vw = OverlayRoot.ActualWidth;
        var vh = OverlayRoot.ActualHeight;
        if (vw <= 10 || vh <= 10) return;

        if (_showWelcome)
        {
            UpdateScrimGeometry(Rect.Empty);
            return;
        }

        var step = Steps[_stepIndex];
        var raw = _resolveTargetRect(step.Key);
        var hasTarget = !raw.IsEmpty && raw.Width > 1 && raw.Height > 1;
        var spotlight = Rect.Empty;

        if (hasTarget)
        {
            var x1 = Math.Max(2, raw.Left - Pad);
            var y1 = Math.Max(2, raw.Top - Pad);
            var x2 = Math.Min(vw - 2, raw.Right + Pad);
            var y2 = Math.Min(vh - 2, raw.Bottom + Pad);
            if (x2 - x1 > 4 && y2 - y1 > 4)
            {
                spotlight = new Rect(x1, y1, x2 - x1, y2 - y1);
            }
            else
            {
                hasTarget = false;
            }
        }

        UpdateScrimGeometry(spotlight);

        if (hasTarget)
        {
            SpotlightRing.Visibility = Visibility.Visible;
            SpotlightRing.Width = spotlight.Width;
            SpotlightRing.Height = spotlight.Height;
            Canvas.SetLeft(SpotlightRing, spotlight.Left);
            Canvas.SetTop(SpotlightRing, spotlight.Top);
        }
        else
        {
            SpotlightRing.Visibility = Visibility.Collapsed;
        }

        // Use wider compact card for Step 2 (home-cards) so it stays cleanly above the 2x2 grid (never overlapping Zeen)
        var isHomeCards = step.Key == "home-cards";
        var cw = isHomeCards ? Math.Min(500, vw - EdgeMargin * 2) : CardWidth;
        TooltipCard.Width = cw;
        TooltipCard.Padding = isHomeCards ? new Thickness(16, 12, 16, 12) : new Thickness(16);
        TooltipCard.Measure(new Size(cw, double.PositiveInfinity));
        var ch = Math.Max(124, TooltipCard.DesiredSize.Height);

        if (!hasTarget)
        {
            Canvas.SetLeft(TooltipCard, Math.Max(EdgeMargin, (vw - cw) / 2));
            Canvas.SetTop(TooltipCard, Math.Max(EdgeMargin, (vh - ch) / 2));
            PointerArrow.Visibility = Visibility.Collapsed;
            return;
        }

        string placement;
        double cardLeft;
        double cardTop;

        if (isHomeCards && spotlight.Top >= 112)
        {
            placement = "top";
            cardLeft = Clamp(spotlight.Left + spotlight.Width / 2 - cw / 2, EdgeMargin, vw - cw - EdgeMargin);
            cardTop = Math.Max(10, spotlight.Top - 10 - ch);
        }
        else
        {
            placement = ChooseBestPlacement(step.Placement, spotlight, cw, ch, vw, vh);
            switch (placement)
            {
                case "bottom":
                    cardLeft = Clamp(spotlight.Left + spotlight.Width / 2 - cw / 2, EdgeMargin, vw - cw - EdgeMargin);
                    cardTop = Math.Min(vh - ch - EdgeMargin, spotlight.Bottom + Gap);
                    break;
                case "top":
                    cardLeft = Clamp(spotlight.Left + spotlight.Width / 2 - cw / 2, EdgeMargin, vw - cw - EdgeMargin);
                    cardTop = Math.Max(EdgeMargin, spotlight.Top - Gap - ch);
                    break;
                case "right":
                    cardLeft = Math.Min(vw - cw - EdgeMargin, spotlight.Right + Gap);
                    cardTop = Clamp(spotlight.Top + spotlight.Height / 2 - ch / 2, EdgeMargin, vh - ch - EdgeMargin);
                    break;
                default: // left
                    cardLeft = Math.Max(EdgeMargin, spotlight.Left - Gap - cw);
                    cardTop = Clamp(spotlight.Top + spotlight.Height / 2 - ch / 2, EdgeMargin, vh - ch - EdgeMargin);
                    break;
            }
        }

        // Final safety clamp if window is very small
        cardLeft = Clamp(cardLeft, EdgeMargin, Math.Max(EdgeMargin, vw - cw - EdgeMargin));
        cardTop = Clamp(cardTop, EdgeMargin, Math.Max(EdgeMargin, vh - ch - EdgeMargin));

        Canvas.SetLeft(TooltipCard, cardLeft);
        Canvas.SetTop(TooltipCard, cardTop);
        UpdateArrow(placement, spotlight, cardLeft, cardTop, cw, ch);
    }

    private static string ChooseBestPlacement(string preferred, Rect target, double cw, double ch, double vw, double vh)
    {
        var fits = new Dictionary<string, bool>
        {
            ["right"] = vw - target.Right - Gap - EdgeMargin >= cw,
            ["left"] = target.Left - Gap - EdgeMargin >= cw,
            ["bottom"] = vh - target.Bottom - Gap - EdgeMargin >= ch,
            ["top"] = target.Top - Gap - EdgeMargin >= ch,
        };

        if (fits.TryGetValue(preferred, out var ok) && ok)
            return preferred;

        var fallbackOrder = preferred switch
        {
            "left" => new[] { "top", "bottom", "right" },
            "right" => new[] { "bottom", "top", "left" },
            "top" => new[] { "bottom", "right", "left" },
            _ => new[] { "top", "right", "left" },
        };

        foreach (var candidate in fallbackOrder)
        {
            if (fits[candidate])
                return candidate;
        }

        // Pick side with largest available clearance
        var space = new (string Side, double Px)[]
        {
            ("right", vw - target.Right),
            ("left", target.Left),
            ("bottom", vh - target.Bottom),
            ("top", target.Top),
        };
        return space.OrderByDescending(s => s.Px).First().Side;
    }

    private void UpdateArrow(string placement, Rect target, double cardLeft, double cardTop, double cw, double ch)
    {
        var tx = target.Left + target.Width / 2;
        var ty = target.Top + target.Height / 2;
        var pts = new PointCollection();

        if (placement == "bottom")
        {
            var ax = Clamp(tx, cardLeft + 20, cardLeft + cw - 20);
            pts.Add(new Point(ax - ArrowHalfWidth, cardTop + 1));
            pts.Add(new Point(ax, cardTop - ArrowDepth));
            pts.Add(new Point(ax + ArrowHalfWidth, cardTop + 1));
        }
        else if (placement == "top")
        {
            var ax = Clamp(tx, cardLeft + 20, cardLeft + cw - 20);
            pts.Add(new Point(ax - ArrowHalfWidth, cardTop + ch - 1));
            pts.Add(new Point(ax, cardTop + ch + ArrowDepth));
            pts.Add(new Point(ax + ArrowHalfWidth, cardTop + ch - 1));
        }
        else if (placement == "right")
        {
            var ay = Clamp(ty, cardTop + 20, cardTop + ch - 20);
            pts.Add(new Point(cardLeft + 1, ay - ArrowHalfWidth));
            pts.Add(new Point(cardLeft - ArrowDepth, ay));
            pts.Add(new Point(cardLeft + 1, ay + ArrowHalfWidth));
        }
        else
        {
            var ay = Clamp(ty, cardTop + 20, cardTop + ch - 20);
            pts.Add(new Point(cardLeft + cw - 1, ay - ArrowHalfWidth));
            pts.Add(new Point(cardLeft + cw + ArrowDepth, ay));
            pts.Add(new Point(cardLeft + cw - 1, ay + ArrowHalfWidth));
        }

        PointerArrow.Points = pts;
        PointerArrow.Visibility = Visibility.Visible;
    }

    private void UpdateScrimGeometry(Rect spotlight)
    {
        var vw = OverlayRoot.ActualWidth;
        var vh = OverlayRoot.ActualHeight;
        if (vw <= 1 || vh <= 1) return;

        var outer = new RectangleGeometry(new Rect(0, 0, vw, vh), _cornerRadius, _cornerRadius);
        if (spotlight.IsEmpty || spotlight.Width <= 1 || spotlight.Height <= 1)
        {
            ScrimPath.Data = outer;
            return;
        }

        var hole = new RectangleGeometry(spotlight, 8, 8);
        ScrimPath.Data = new CombinedGeometry(GeometryCombineMode.Exclude, outer, hole);
    }

    private static double Clamp(double n, double min, double max) =>
        max < min ? min : Math.Max(min, Math.Min(max, n));

    private void Advance()
    {
        if (_showWelcome)
        {
            FinishTour();
            return;
        }
        if (_stepIndex >= Steps.Length - 1)
        {
            _showWelcome = true;
            BuildStepContent();
        }
        else
        {
            _stepIndex++;
            BuildStepContent();
        }
    }

    private void GoBack()
    {
        if (_showWelcome)
        {
            _showWelcome = false;
            BuildStepContent();
            return;
        }
        if (_stepIndex > 0)
        {
            _stepIndex--;
            BuildStepContent();
        }
    }

    private void FinishTour()
    {
        NotifyFinishedOnce();
        try
        {
            Close();
        }
        catch
        {
            // Ignore if already closing with owner
        }
    }

    private void NotifyFinishedOnce()
    {
        if (_closedNotified) return;
        _closedNotified = true;
        _onFinished();
    }

    private void OnOverlaySizeChanged(object sender, SizeChangedEventArgs e) => UpdateLayoutAndVisuals();
    private void OnScrimMouseDown(object sender, MouseButtonEventArgs e) => FinishTour();
    private void OnSkipClick(object sender, RoutedEventArgs e) => FinishTour();
    private void OnPrevClick(object sender, RoutedEventArgs e) => GoBack();
    private void OnNextClick(object sender, RoutedEventArgs e) => Advance();
    private void OnFinishClick(object sender, RoutedEventArgs e) => FinishTour();

    private void OnOverlayPreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Escape)
        {
            e.Handled = true;
            FinishTour();
            return;
        }
        if (e.Key == Key.Right)
        {
            e.Handled = true;
            Advance();
            return;
        }
        if (e.Key == Key.Left)
        {
            e.Handled = true;
            GoBack();
            return;
        }
        if (e.Key == Key.Enter)
        {
            // Respect focused button (e.g. Skip / Prev / Close) instead of hijacking Enter!
            if (Keyboard.FocusedElement is Button)
                return;
            e.Handled = true;
            Advance();
        }
    }
}
