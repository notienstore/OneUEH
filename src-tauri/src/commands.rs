use crate::app_lock::{AppLockState, AppLockStatus};
use crate::config_store::{
    app_config_dir, app_webview_data_dir, config_file_path, load_config_from, save_config_to,
    AppConfig,
};
use crate::url_guard::is_safe_http_url;
use crate::webview_manager::{
    AuthSessionCheckResult, LayoutInsets, WebviewManagerState, MAIN_WINDOW_LABEL,
};
use serde::Serialize;
use std::fs;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub version: String,
    pub config_path: String,
    pub data_dir: String,
    pub os: String,
}

#[tauri::command]
pub fn get_app_info(app: AppHandle) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        config_path: config_file_path().to_string_lossy().to_string(),
        data_dir: app_webview_data_dir().to_string_lossy().to_string(),
        os: std::env::consts::OS.to_string(),
    }
}

#[tauri::command]
pub fn load_config() -> AppConfig {
    load_config_from(&config_file_path())
}

#[tauri::command]
pub fn save_config(
    mut config: AppConfig,
    mgr: State<'_, WebviewManagerState>,
) -> Result<AppConfig, String> {
    // Always preserve app_lock from disk so UI config saves cannot bypass or erase passcode
    let existing = load_config_from(&config_file_path());
    config.app_lock = existing.app_lock;
    let saved = save_config_to(&config_file_path(), config)?;
    mgr.set_max_live_views(saved.preferences.max_live_views);
    mgr.set_download_prefs(
        saved.preferences.download_dir.clone(),
        saved.preferences.auto_open_download_folder,
    );
    Ok(saved)
}

#[tauri::command]
pub fn reset_config(mgr: State<'_, WebviewManagerState>) -> Result<AppConfig, String> {
    let existing = load_config_from(&config_file_path());
    let mut fresh = AppConfig::default();
    fresh.app_lock = existing.app_lock;
    let saved = save_config_to(&config_file_path(), fresh)?;
    mgr.set_max_live_views(saved.preferences.max_live_views);
    mgr.set_download_prefs(
        saved.preferences.download_dir.clone(),
        saved.preferences.auto_open_download_folder,
    );
    Ok(saved)
}

#[tauri::command]
pub fn get_app_lock_status(lock: State<'_, AppLockState>) -> AppLockStatus {
    let cfg = load_config_from(&config_file_path());
    lock.status(&cfg.app_lock)
}

#[tauri::command]
pub async fn set_app_lock_password(
    app: AppHandle,
    current: Option<String>,
    new_password: String,
) -> Result<AppLockStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<AppLockState>()
            .set_password(current.as_deref(), &new_password)
    })
    .await
    .map_err(|_| "Lỗi xử lý đặt mật khẩu.".to_string())?
}

#[tauri::command]
pub async fn disable_app_lock(app: AppHandle, current: String) -> Result<AppLockStatus, String> {
    tauri::async_runtime::spawn_blocking(move || app.state::<AppLockState>().disable(&current))
        .await
        .map_err(|_| "Lỗi xử lý tắt khóa ứng dụng.".to_string())?
}

#[tauri::command]
pub async fn unlock_app(app: AppHandle, password: String) -> Result<AppLockStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<AppLockState>().verify_and_unlock(&password)
    })
    .await
    .map_err(|_| "Lỗi xử lý mở khóa.".to_string())?
}

#[tauri::command]
pub async fn clear_webview_data(mgr: State<'_, WebviewManagerState>) -> Result<(), String> {
    mgr.close_all_tabs();
    let dir = app_webview_data_dir();
    if dir.exists() {
        // Give WebView2 a brief moment to release file handles
        tokio::time::sleep(std::time::Duration::from_millis(300)).await;
        if let Err(e) = fs::remove_dir_all(&dir) {
            return Err(format!(
                "Không thể xóa hết dữ liệu khi WebView2 đang giữ tệp ({e}). Hãy đóng và mở lại OneUEH."
            ));
        }
    }
    Ok(())
}

/// Async command prevents WebView2 deadlock when calling `window.add_child`.
#[tauri::command]
pub async fn open_tab(
    app: AppHandle,
    tab_id: String,
    url: String,
    title: String,
    zoom: Option<f64>,
) -> Result<bool, String> {
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Không tìm thấy cửa sổ chính.".to_string())?;
    let mgr = app.state::<WebviewManagerState>();
    mgr.open_or_activate(&app, &window, tab_id, url, title, zoom.unwrap_or(1.0))
}

#[tauri::command]
pub async fn activate_tab(app: AppHandle, tab_id: Option<String>) -> Result<(), String> {
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Không tìm thấy cửa sổ chính.".to_string())?;
    app.state::<WebviewManagerState>()
        .activate_tab(&window, tab_id);
    Ok(())
}

#[tauri::command]
pub async fn close_tab(app: AppHandle, tab_id: String) -> Result<(), String> {
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Không tìm thấy cửa sổ chính.".to_string())?;
    app.state::<WebviewManagerState>()
        .close_tab(&window, &tab_id);
    Ok(())
}

#[tauri::command]
pub fn tab_back(app: AppHandle, tab_id: String) -> Result<(), String> {
    app.state::<WebviewManagerState>()
        .eval_on_tab(&tab_id, "window.history.back();")
}

#[tauri::command]
pub fn tab_forward(app: AppHandle, tab_id: String) -> Result<(), String> {
    app.state::<WebviewManagerState>()
        .eval_on_tab(&tab_id, "window.history.forward();")
}

#[tauri::command]
pub fn tab_reload(app: AppHandle, tab_id: String) -> Result<(), String> {
    app.state::<WebviewManagerState>()
        .eval_on_tab(&tab_id, "window.location.reload();")
}

#[tauri::command]
pub fn tab_navigate(app: AppHandle, tab_id: String, url: String) -> Result<bool, String> {
    app.state::<WebviewManagerState>().navigate_tab(&tab_id, url)
}

#[tauri::command]
pub fn tab_set_zoom(app: AppHandle, tab_id: String, zoom: f64) -> Result<(), String> {
    app.state::<WebviewManagerState>().set_tab_zoom(&tab_id, zoom)
}

#[tauri::command]
pub async fn update_layout_insets(app: AppHandle, insets: LayoutInsets) -> Result<(), String> {
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Không tìm thấy cửa sổ chính.".to_string())?;
    app.state::<WebviewManagerState>()
        .update_insets(&window, insets);
    Ok(())
}

#[tauri::command]
pub async fn set_overlay_hidden(app: AppHandle, hidden: bool) -> Result<(), String> {
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Không tìm thấy cửa sổ chính.".to_string())?;
    app.state::<WebviewManagerState>()
        .set_overlay_hidden(&window, hidden);
    Ok(())
}

/// MUST be `async` + `spawn_blocking` because Tauri's `cookies_for_url()` calls
/// `run_on_main_thread_with_webview_blocking` (`rx.recv()`). Calling it inside a synchronous
/// `#[tauri::command]` permanently deadlocks the Windows WebView2 main event loop!
#[tauri::command]
pub async fn check_auth_sessions(app: AppHandle) -> AuthSessionCheckResult {
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        handle.state::<WebviewManagerState>().check_auth_sessions()
    })
    .await
    .unwrap_or_else(|_| AuthSessionCheckResult {
        ueh: false,
        google: false,
        microsoft: false,
        live_tab_checked: false,
        checked_at: chrono::Utc::now().to_rfc3339(),
    })
}

#[tauri::command]
pub fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    if !is_safe_http_url(&url) {
        return Err("Chỉ cho phép mở liên kết http:// hoặc https://.".to_string());
    }
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| format!("Không thể mở trình duyệt ngoài: {e}"))
}

#[tauri::command]
pub fn reveal_path(app: AppHandle, path: String) -> Result<(), String> {
    app.opener()
        .reveal_item_in_dir(&path)
        .map_err(|e| format!("Không thể mở thư mục: {e}"))
}

#[tauri::command]
pub fn open_config_folder(app: AppHandle) -> Result<(), String> {
    let dir = app_config_dir();
    let _ = fs::create_dir_all(&dir);
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Không thể mở thư mục cấu hình: {e}"))
}

#[tauri::command]
pub fn get_default_download_dir() -> String {
    dirs::download_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default()
}

#[tauri::command]
pub fn open_download_folder(app: AppHandle) -> Result<(), String> {
    let cfg = load_config_from(&config_file_path());
    let custom = cfg.preferences.download_dir.trim();
    let dir = if !custom.is_empty() && std::path::Path::new(custom).is_dir() {
        std::path::PathBuf::from(custom)
    } else {
        dirs::download_dir().ok_or_else(|| "Không xác định được thư mục Downloads.".to_string())?
    };
    let _ = fs::create_dir_all(&dir);
    app.opener()
        .open_path(dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Không thể mở thư mục tải xuống: {e}"))
}

#[tauri::command]
pub fn open_downloaded_file(app: AppHandle, path: String) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    if !p.exists() || !p.is_file() {
        return Err("Tệp không còn tồn tại trên máy.".to_string());
    }
    app.opener()
        .open_path(&path, None::<&str>)
        .map_err(|e| format!("Không thể mở tệp: {e}"))
}

#[tauri::command]
pub fn write_export_json(path: String, content: String) -> Result<(), String> {
    let p = std::path::PathBuf::from(&path);
    if p.extension()
        .and_then(|e| e.to_str())
        .map(|e| !e.eq_ignore_ascii_case("json"))
        .unwrap_or(true)
    {
        return Err("Chỉ cho phép xuất tệp định dạng .json.".to_string());
    }
    serde_json::from_str::<serde_json::Value>(&content)
        .map_err(|_| "Nội dung xuất không phải JSON hợp lệ.".to_string())?;
    fs::write(&p, content).map_err(|e| format!("Không thể ghi tệp xuất: {e}"))
}

#[tauri::command]
pub fn read_import_json(path: String) -> Result<String, String> {
    let p = std::path::PathBuf::from(&path);
    if p.extension()
        .and_then(|e| e.to_str())
        .map(|e| !e.eq_ignore_ascii_case("json"))
        .unwrap_or(true)
    {
        return Err("Chỉ cho phép nhập tệp định dạng .json.".to_string());
    }
    let meta = fs::metadata(&p).map_err(|e| format!("Không đọc được tệp: {e}"))?;
    if meta.len() > 2 * 1024 * 1024 {
        return Err("Tệp cấu hình quá lớn (tối đa 2 MB).".to_string());
    }
    fs::read_to_string(&p).map_err(|e| format!("Không thể đọc tệp nhập: {e}"))
}

#[tauri::command]
pub fn window_minimize(app: AppHandle) {
    if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
        let _ = w.minimize();
    }
}

#[tauri::command]
pub async fn window_toggle_maximize(app: AppHandle) -> bool {
    if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
        let max = w.is_maximized().unwrap_or(false);
        if max {
            let _ = w.unmaximize();
            return false;
        } else {
            let _ = w.maximize();
            return true;
        }
    }
    false
}

#[tauri::command]
pub async fn window_is_maximized(app: AppHandle) -> bool {
    app.get_window(MAIN_WINDOW_LABEL)
        .and_then(|w| w.is_maximized().ok())
        .unwrap_or(false)
}

#[tauri::command]
pub async fn window_close(
    app: AppHandle,
    mgr: State<'_, WebviewManagerState>,
    force_quit: Option<bool>,
) -> Result<(), String> {
    let cfg = load_config_from(&config_file_path());
    if !force_quit.unwrap_or(false) && cfg.preferences.close_to_tray {
        if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
            let _ = w.hide();
        }
        return Ok(());
    }
    // Gracefully close child WebView2 tabs and wait briefly so Chromium flushes persistent cookies to disk
    mgr.close_all_tabs();
    tokio::time::sleep(std::time::Duration::from_millis(260)).await;
    app.exit(0);
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgressEvent {
    pub stage: String, // "downloading" | "verifying" | "installing" | "error"
    pub message: String,
}

fn is_allowed_update_url(raw: &str) -> bool {
    let Ok(parsed) = url::Url::parse(raw.trim()) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    let Some(host) = parsed.host_str().map(|h| h.to_ascii_lowercase()) else {
        return false;
    };
    matches!(
        host.as_str(),
        "github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
    )
}

#[tauri::command]
pub async fn download_and_install_update(
    app: AppHandle,
    version: String,
    download_url: String,
) -> Result<(), String> {
    if !is_allowed_update_url(&download_url) {
        return Err("Liên kết cập nhật không hợp lệ (chỉ cho phép HTTPS từ GitHub Releases).".to_string());
    }
    let clean_ver: String = version
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.')
        .collect();
    if clean_ver.is_empty() {
        return Err("Số phiên bản cập nhật không hợp lệ.".to_string());
    }

    let _ = app.emit(
        "update-progress",
        UpdateProgressEvent {
            stage: "downloading".to_string(),
            message: format!("Đang tải OneUEH v{clean_ver}..."),
        },
    );

    let temp_dir = std::env::temp_dir();
    let installer_path = temp_dir.join(format!("OneUEH_{clean_ver}_x64-setup.exe"));
    let dest_str = installer_path.to_string_lossy().to_string();
    let url_clone = download_url.clone();

    let dl_res = tauri::async_runtime::spawn_blocking(move || {
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            let status = std::process::Command::new("curl.exe")
                .args(["-L", "--fail", "--silent", "--show-error", "--max-time", "300", "-o", &dest_str, &url_clone])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
                .map_err(|e| format!("Không gọi được curl.exe: {e}"))?;
            if !status.status.success() {
                let stderr = String::from_utf8_lossy(&status.stderr);
                return Err(format!("Tải bản cập nhật thất bại: {}", stderr.trim()));
            }
            let meta = std::fs::metadata(&dest_str)
                .map_err(|e| format!("Không tìm thấy tệp vừa tải: {e}"))?;
            if meta.len() < 100_000 {
                return Err("Tệp cập nhật tải về không đầy đủ.".to_string());
            }
            Ok(())
        }
        #[cfg(not(target_os = "windows"))]
        {
            let _ = (&dest_str, &url_clone);
            Err("Tự cài đặt trong app hiện chỉ hỗ trợ Windows.".to_string())
        }
    })
    .await
    .map_err(|_| "Lỗi tiến trình tải cập nhật.".to_string())?;

    if let Err(err) = dl_res {
        let _ = app.emit(
            "update-progress",
            UpdateProgressEvent {
                stage: "error".to_string(),
                message: err.clone(),
            },
        );
        return Err(err);
    }

    let _ = app.emit(
        "update-progress",
        UpdateProgressEvent {
            stage: "installing".to_string(),
            message: "Đang mở trình cập nhật — vui lòng không mở lại app…".to_string(),
        },
    );

    // Flush child WebView2 tabs cleanly so Cookies & Login Data are preserved across upgrade
    app.state::<WebviewManagerState>().close_all_tabs();
    tokio::time::sleep(std::time::Duration::from_millis(320)).await;

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Không xác định được đường dẫn ứng dụng: {e}"))?;
        let old_pid = std::process::id();
        let escaped_installer = installer_path.to_string_lossy().replace('\'', "''");
        let escaped_exe = current_exe.to_string_lossy().replace('\'', "''");
        let escaped_ver = clean_ver.replace('\'', "''");

        // Write a UTF-8-with-BOM PowerShell WinForms splash helper so the user always sees
        // a clean live update window during silent NSIS install & auto-relaunch (no blank gap).
        let script_path = temp_dir.join(format!("oneueh_update_splash_{escaped_ver}.ps1"));
        let escaped_script = script_path.to_string_lossy().replace('\'', "''");
        let ps_body = format!(
            r#"Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$installer = '{escaped_installer}'
$exePath   = '{escaped_exe}'
$version   = '{escaped_ver}'
$oldPid    = {old_pid}
$scriptSelf = '{escaped_script}'

# Capture app icon in RAM before NSIS overwrites the binary
$logoBmp = $null
try {{
    $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($exePath)
    if ($ico) {{ $logoBmp = $ico.ToBitmap() }}
}} catch {{}}

$form = New-Object System.Windows.Forms.Form
$form.Text = "Đang cập nhật OneUEH"
$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$form.Size = New-Object System.Drawing.Size(420, 212)
$form.BackColor = [System.Drawing.Color]::FromArgb(255, 255, 255)
$form.TopMost = $true
$form.ShowInTaskbar = $true

# Round corners cleanly on Windows 11/10 via DWM or GraphicsPath fallback
try {{
    Add-Type -Namespace Win32 -Name Dwm -MemberDefinition @"
[DllImport("dwmapi.dll")]
public static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);
"@
    $pref = 2
    [void][Win32.Dwm]::DwmSetWindowAttribute($form.Handle, 33, [ref]$pref, 4)
}} catch {{}}

$form.Add_Paint({{
    param($sender, $e)
    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(215, 226, 228), 1)
    $e.Graphics.DrawRectangle($pen, 0, 0, $sender.Width - 1, $sender.Height - 1)
    $pen.Dispose()
    $accent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(0, 95, 105))
    $e.Graphics.FillRectangle($accent, 0, 0, $sender.Width, 4)
    $accent.Dispose()
}})

if ($logoBmp) {{
    $pic = New-Object System.Windows.Forms.PictureBox
    $pic.Image = $logoBmp
    $pic.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom
    $pic.Size = New-Object System.Drawing.Size(40, 40)
    $pic.Location = New-Object System.Drawing.Point(190, 24)
    $form.Controls.Add($pic)
}}

$title = New-Object System.Windows.Forms.Label
$title.Text = "Đang cập nhật OneUEH v$version"
$title.Font = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)
$title.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$title.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$title.Size = New-Object System.Drawing.Size(380, 28)
$title.Location = New-Object System.Drawing.Point(20, 76)
$form.Controls.Add($title)

$subtitle = New-Object System.Windows.Forms.Label
$subtitle.Text = "Vui lòng chờ giây lát và đừng mở lại ứng dụng.`r`nOneUEH sẽ tự khởi chạy ngay khi hoàn tất."
$subtitle.Font = New-Object System.Drawing.Font("Segoe UI", 9.5)
$subtitle.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
$subtitle.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
$subtitle.Size = New-Object System.Drawing.Size(376, 42)
$subtitle.Location = New-Object System.Drawing.Point(22, 108)
$form.Controls.Add($subtitle)

# Smooth pulsing 3-dot indicator (no % progress bar)
$dots = @()
for ($i = 0; $i -lt 3; $i++) {{
    $dot = New-Object System.Windows.Forms.Panel
    $dot.Size = New-Object System.Drawing.Size(10, 10)
    $dot.Location = New-Object System.Drawing.Point((189 + ($i * 16)), 162)
    $dot.BackColor = [System.Drawing.Color]::FromArgb(203, 213, 225)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddEllipse(0, 0, 10, 10)
    $dot.Region = New-Object System.Drawing.Region($path)
    $form.Controls.Add($dot)
    $dots += $dot
}}

$closeBtn = New-Object System.Windows.Forms.Button
$closeBtn.Text = "Đóng"
$closeBtn.Font = New-Object System.Drawing.Font("Segoe UI", 9, [System.Drawing.FontStyle]::Bold)
$closeBtn.Size = New-Object System.Drawing.Size(96, 30)
$closeBtn.Location = New-Object System.Drawing.Point(162, 160)
$closeBtn.Visible = $false
$closeBtn.Add_Click({{ $form.Close() }})
$form.Controls.Add($closeBtn)

$script:phase = "wait_exit"
$script:tick = 0
$script:waitTicks = 0
$script:installerProc = $null
$script:relaunchTicks = 0

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 180
$timer.Add_Tick({{
    $script:tick++
    $active = $script:tick % 3
    for ($i = 0; $i -lt 3; $i++) {{
        if ($i -eq $active) {{
            $dots[$i].BackColor = [System.Drawing.Color]::FromArgb(242, 111, 51)
        }} else {{
            $dots[$i].BackColor = [System.Drawing.Color]::FromArgb(0, 95, 105)
        }}
    }}

    if ($script:phase -eq "wait_exit") {{
        $script:waitTicks++
        $oldAlive = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
        if (-not $oldAlive -or $script:waitTicks -ge 30) {{
            try {{
                $psi = New-Object System.Diagnostics.ProcessStartInfo
                $psi.FileName = $installer
                $psi.Arguments = "/S"
                $psi.UseShellExecute = $true
                $script:installerProc = [System.Diagnostics.Process]::Start($psi)
                $subtitle.Text = "Đang cài đặt phiên bản mới v$version…`r`nVui lòng không mở lại ứng dụng trong lúc này."
                $script:phase = "installing"
            }} catch {{
                $title.Text = "Không khởi chạy được bộ cài"
                $subtitle.Text = $_.Exception.Message
                foreach ($d in $dots) {{ $d.Visible = $false }}
                $closeBtn.Visible = $true
                $timer.Stop()
            }}
        }}
    }} elseif ($script:phase -eq "installing") {{
        if ($script:installerProc -and $script:installerProc.HasExited) {{
            if ($script:installerProc.ExitCode -eq 0) {{
                $title.Text = "Cài đặt hoàn tất!"
                $subtitle.Text = "Đang mở lại OneUEH v$version…"
                try {{
                    Start-Process -FilePath $exePath | Out-Null
                }} catch {{}}
                $script:phase = "relaunching"
                $script:relaunchTicks = 0
            }} else {{
                $title.Text = "Cài đặt chưa hoàn tất"
                $subtitle.Text = "Mã lỗi: $($script:installerProc.ExitCode). Vui lòng thử cập nhật lại."
                foreach ($d in $dots) {{ $d.Visible = $false }}
                $closeBtn.Visible = $true
                $timer.Stop()
            }}
        }}
    }} elseif ($script:phase -eq "relaunching") {{
        $script:relaunchTicks++
        $newProc = Get-Process -Name "oneueh" -ErrorAction SilentlyContinue | Where-Object {{ $_.Id -ne $oldPid -and $_.MainWindowHandle -ne 0 }}
        if ($newProc -or $script:relaunchTicks -ge 28) {{
            $timer.Stop()
            try {{ Remove-Item -Path $installer -Force -ErrorAction SilentlyContinue }} catch {{}}
            try {{ Remove-Item -Path $scriptSelf -Force -ErrorAction SilentlyContinue }} catch {{}}
            $form.Close()
        }}
    }}
}})

$form.Add_Shown({{ $timer.Start() }})
[void]$form.ShowDialog()
"#
        );

        let mut content_with_bom = Vec::with_capacity(3 + ps_body.len());
        content_with_bom.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
        content_with_bom.extend_from_slice(ps_body.as_bytes());
        std::fs::write(&script_path, content_with_bom)
            .map_err(|e| format!("Không tạo được trình cập nhật: {e}"))?;

        std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-STA",
                "-ExecutionPolicy",
                "Bypass",
                "-WindowStyle",
                "Hidden",
                "-File",
                &script_path.to_string_lossy(),
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Không thể khởi chạy trình cập nhật: {e}"))?;

        // Give the native splash card time to paint on screen before closing old app
        tokio::time::sleep(std::time::Duration::from_millis(550)).await;
    }

    app.exit(0);
    Ok(())
}

pub const FLOATING_POPUP_LABEL: &str = "floating-popup";

#[derive(Default)]
struct FloatingPopupInner {
    kind: Option<String>,
    visible: bool,
    last_hidden_kind: Option<String>,
    last_hidden_at: Option<std::time::Instant>,
}

pub struct FloatingPopupState(std::sync::Mutex<FloatingPopupInner>);

impl FloatingPopupState {
    pub fn new() -> Self {
        Self(std::sync::Mutex::new(FloatingPopupInner::default()))
    }
}

pub fn hide_floating_popup(app: &AppHandle) {
    if let Ok(mut st) = app.state::<FloatingPopupState>().0.lock() {
        st.visible = false;
        st.last_hidden_kind = None;
        st.last_hidden_at = None;
    }
    if let Some(win) = app.get_webview_window(FLOATING_POPUP_LABEL) {
        let _ = win.hide();
    }
}

#[tauri::command]
pub async fn open_floating_popup(
    app: AppHandle,
    kind: String,
    anchor_right: f64,
    anchor_bottom: f64,
    width: f64,
    height: f64,
    toggle: Option<bool>,
) -> Result<bool, String> {
    let should_toggle = toggle.unwrap_or(false);
    let existing = app.get_webview_window(FLOATING_POPUP_LABEL);
    let os_visible = existing
        .as_ref()
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(false);

    if should_toggle {
        let popup_state = app.state::<FloatingPopupState>();
        let mut st = popup_state
            .0
            .lock()
            .map_err(|_| "Lỗi trạng thái popup.".to_string())?;
        let same_kind = st.kind.as_deref() == Some(kind.as_str());
        let recently_hidden_same = !os_visible
            && st.last_hidden_kind.as_deref() == Some(kind.as_str())
            && st
                .last_hidden_at
                .map(|t| t.elapsed() < std::time::Duration::from_millis(450))
                .unwrap_or(false);

        if (os_visible && same_kind) || recently_hidden_same {
            st.visible = false;
            st.last_hidden_kind = None;
            st.last_hidden_at = None;
            drop(st);
            if let Some(win) = existing {
                let _ = win.hide();
            }
            return Ok(false);
        }
    }

    let (x, y) = if let Some(main_win) = app.get_window(MAIN_WINDOW_LABEL) {
        let scale = main_win.scale_factor().unwrap_or(1.0);
        let origin = main_win
            .inner_position()
            .or_else(|_| main_win.outer_position())
            .map(|p| (p.x as f64 / scale, p.y as f64 / scale))
            .unwrap_or((0.0, 0.0));
        (
            (origin.0 + anchor_right - width).max(origin.0 + 8.0),
            origin.1 + anchor_bottom + 6.0,
        )
    } else {
        (anchor_right - width, anchor_bottom + 6.0)
    };

    if let Ok(mut st) = app.state::<FloatingPopupState>().0.lock() {
        st.kind = Some(kind.clone());
        st.visible = true;
        st.last_hidden_kind = None;
        st.last_hidden_at = None;
    }

    if let Some(win) = existing {
        let _ = win.set_size(tauri::LogicalSize::new(width, height));
        let _ = win.set_position(tauri::LogicalPosition::new(x, y));
        let _ = app.emit_to(FLOATING_POPUP_LABEL, "floating-popup-kind", &kind);
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(true);
    }

    let url = tauri::WebviewUrl::App(format!("index.html?popup={kind}").into());
    let win = tauri::WebviewWindowBuilder::new(&app, FLOATING_POPUP_LABEL, url)
        .decorations(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .shadow(true)
        .focused(true)
        .inner_size(width, height)
        .position(x, y)
        .build()
        .map_err(|e| format!("Không thể tạo cửa sổ popup: {e}"))?;

    let app_clone = app.clone();
    let win_clone = win.clone();
    win.on_window_event(move |event| {
        if let tauri::WindowEvent::Focused(false) = event {
            if let Ok(mut st) = app_clone.state::<FloatingPopupState>().0.lock() {
                if st.visible {
                    st.visible = false;
                    st.last_hidden_kind = st.kind.clone();
                    st.last_hidden_at = Some(std::time::Instant::now());
                }
            }
            let _ = win_clone.hide();
        }
    });

    Ok(true)
}

#[tauri::command]
pub fn close_floating_popup(app: AppHandle) {
    hide_floating_popup(&app);
}
