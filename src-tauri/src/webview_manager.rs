use crate::config_store::app_webview_data_dir;
use crate::url_guard::{
    classify_auth_navigation, is_external_os_scheme, is_safe_http_url, is_session_cookie_name,
    sanitize_webview_label, should_open_popup_window,
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, WebviewBuilder};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Webview, WebviewUrl,
    WebviewWindowBuilder, Window,
};
use tauri_plugin_opener::OpenerExt;
use url::Url;

static POPUP_COUNTER: AtomicU64 = AtomicU64::new(1);

pub const SHELL_LABEL: &str = "shell";
pub const MAIN_WINDOW_LABEL: &str = "main";

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayoutInsets {
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
}

impl Default for LayoutInsets {
    fn default() -> Self {
        Self {
            left: 56.0,
            top: 40.0,
            right: 0.0,
            bottom: 0.0,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabMetaEvent {
    pub tab_id: String,
    pub url: Option<String>,
    pub title: Option<String>,
    pub loading: Option<bool>,
    pub error: Option<String>,
    pub evicted: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadToastEvent {
    pub status: String, // "started" | "finished" | "failed"
    pub file_name: String,
    pub path: Option<String>,
    pub url: String,
    pub size_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatusEvent {
    pub provider: String, // "ueh" | "google" | "microsoft"
    pub state: String,    // "signed-in" | "needs-login"
    pub source_url: String,
    pub tab_id: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSessionCheckResult {
    pub ueh: bool,
    pub google: bool,
    pub microsoft: bool,
    pub live_tab_checked: bool,
    pub checked_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenUrlNewTabEvent {
    pub url: String,
    pub opener_tab_id: Option<String>,
}

fn handle_download_event(app: &AppHandle, event: DownloadEvent) -> bool {
    let (custom_dir, auto_open) = app
        .try_state::<WebviewManagerState>()
        .map(|mgr| mgr.download_prefs())
        .unwrap_or_default();
    let trimmed = custom_dir.trim();
    let target_dir = if !trimmed.is_empty() {
        let p = std::path::PathBuf::from(trimmed);
        if p.is_dir() {
            Some(p)
        } else {
            dirs::download_dir()
        }
    } else {
        dirs::download_dir()
    };

    match event {
        DownloadEvent::Requested { url, destination } => {
            let file_name = destination
                .file_name()
                .map(|f| f.to_string_lossy().to_string())
                .unwrap_or_else(|| "tep-tai-ve".to_string());
            if let Some(dir) = target_dir {
                *destination = dir.join(&file_name);
            }
            let _ = app.emit(
                "download-event",
                DownloadToastEvent {
                    status: "started".to_string(),
                    file_name,
                    path: Some(destination.to_string_lossy().to_string()),
                    url: url.to_string(),
                    size_bytes: None,
                },
            );
        }
        DownloadEvent::Finished { url, path, success } => {
            let size_bytes = path
                .as_ref()
                .and_then(|p| std::fs::metadata(p).ok())
                .map(|m| m.len());
            let file_name = path
                .as_ref()
                .and_then(|p| p.file_name())
                .map(|f| f.to_string_lossy().to_string())
                .unwrap_or_else(|| "Tệp".to_string());
            let path_str = path.as_ref().map(|p| p.to_string_lossy().to_string());
            if success && auto_open {
                if let Some(ref p) = path_str {
                    let _ = app.opener().reveal_item_in_dir(p);
                }
            }
            let _ = app.emit(
                "download-event",
                DownloadToastEvent {
                    status: if success {
                        "finished".to_string()
                    } else {
                        "failed".to_string()
                    },
                    file_name,
                    path: path_str,
                    url: url.to_string(),
                    size_bytes,
                },
            );
        }
        _ => {}
    }
    true
}

fn is_safe_inline_new_window_url(url: &Url) -> bool {
    if url.scheme() == "blob" {
        return true;
    }
    if url.scheme() == "data" {
        let lower = url.as_str().to_ascii_lowercase();
        return lower.starts_with("data:application/pdf") || lower.starts_with("data:image/");
    }
    false
}

fn emit_auth_if_classified(app: &AppHandle, url: &Url, tab_id: &str) {
    if let Some((provider, state)) = classify_auth_navigation(url, tab_id) {
        let _ = app.emit(
            "auth-status",
            AuthStatusEvent {
                provider: provider.to_string(),
                state: state.to_string(),
                source_url: url.to_string(),
                tab_id: tab_id.to_string(),
            },
        );
    }
}

struct LiveTab {
    #[allow(dead_code)]
    label: String,
    url: String,
    title: String,
    zoom: f64,
    webview: Webview,
    visible: bool,
    last_rect: Option<(i32, i32, i32, i32)>,
}

pub struct WebviewManagerState {
    inner: Mutex<Inner>,
}

struct Inner {
    tabs: HashMap<String, LiveTab>,
    lru: VecDeque<String>, // front = oldest, back = most recently used
    active_tab_id: Option<String>,
    insets: LayoutInsets,
    overlay_hidden: bool,
    max_live_views: usize,
    download_dir: String,
    auto_open_download_folder: bool,
}

impl WebviewManagerState {
    pub fn new(
        max_live_views: usize,
        download_dir: String,
        auto_open_download_folder: bool,
    ) -> Self {
        Self {
            inner: Mutex::new(Inner {
                tabs: HashMap::new(),
                lru: VecDeque::new(),
                active_tab_id: None,
                insets: LayoutInsets::default(),
                overlay_hidden: false,
                max_live_views: max_live_views.clamp(2, 12),
                download_dir,
                auto_open_download_folder,
            }),
        }
    }

    pub fn set_download_prefs(&self, download_dir: String, auto_open_download_folder: bool) {
        if let Ok(mut inner) = self.inner.lock() {
            inner.download_dir = download_dir;
            inner.auto_open_download_folder = auto_open_download_folder;
        }
    }

    pub fn download_prefs(&self) -> (String, bool) {
        self.inner
            .lock()
            .map(|i| (i.download_dir.clone(), i.auto_open_download_folder))
            .unwrap_or_default()
    }

    pub fn set_max_live_views(&self, max: usize) {
        if let Ok(mut inner) = self.inner.lock() {
            inner.max_live_views = max.clamp(2, 12);
        }
    }

    /// Syncs ONLY child tab webviews — NEVER calls `shell.set_bounds()` because `shell` uses `.auto_resize()`.
    /// Calling `shell.set_bounds()` inside an IPC handler invoked by `shell` triggers an infinite
    /// ResizeObserver <-> SetBounds feedback loop that freezes WebView2 on Windows.
    pub fn sync_all_bounds(&self, window: &Window) {
        let Ok(size) = window.inner_size() else {
            return;
        };
        let scale = window.scale_factor().unwrap_or(1.0);
        let win_w = (size.width as f64 / scale).max(1.0);
        let win_h = (size.height as f64 / scale).max(1.0);

        let to_hide: Vec<Webview>;
        let to_show_move: Option<(Webview, Option<(i32, i32, i32, i32)>, bool)>;
        {
            let Ok(mut inner) = self.inner.lock() else {
                return;
            };
            let active_id = inner.active_tab_id.clone();
            let overlay_hidden = inner.overlay_hidden;
            let insets = inner.insets;

            let x = insets.left.max(0.0).round() as i32;
            let y = insets.top.max(0.0).round() as i32;
            let w = (win_w - x as f64 - insets.right.max(0.0)).max(1.0).round() as i32;
            let h = (win_h - y as f64 - insets.bottom.max(0.0)).max(1.0).round() as i32;
            let target_rect = (x, y, w, h);

            let mut hide_list = Vec::new();
            let mut active_action = None;

            for (id, tab) in inner.tabs.iter_mut() {
                let is_active = !overlay_hidden && active_id.as_deref() == Some(id.as_str());
                if is_active {
                    let move_rect = if tab.last_rect != Some(target_rect) {
                        tab.last_rect = Some(target_rect);
                        Some(target_rect)
                    } else {
                        None
                    };
                    let need_show = !tab.visible;
                    tab.visible = true;
                    if move_rect.is_some() || need_show {
                        active_action = Some((tab.webview.clone(), move_rect, need_show));
                    }
                } else if tab.visible {
                    tab.visible = false;
                    hide_list.push(tab.webview.clone());
                }
            }

            to_hide = hide_list;
            to_show_move = active_action;
        }

        for wv in to_hide {
            let _ = wv.hide();
        }
        if let Some((wv, move_rect, need_show)) = to_show_move {
            if let Some((x, y, w, h)) = move_rect {
                let _ = wv.set_bounds(tauri::Rect {
                    position: LogicalPosition::new(x as f64, y as f64).into(),
                    size: LogicalSize::new(w as f64, h as f64).into(),
                });
            }
            if need_show {
                let _ = wv.show();
            }
        }
    }

    pub fn update_insets(&self, window: &Window, insets: LayoutInsets) {
        let changed = if let Ok(mut inner) = self.inner.lock() {
            let old = inner.insets;
            let same = (old.left.round() as i32 == insets.left.round() as i32)
                && (old.top.round() as i32 == insets.top.round() as i32)
                && (old.right.round() as i32 == insets.right.round() as i32)
                && (old.bottom.round() as i32 == insets.bottom.round() as i32);
            inner.insets = insets;
            !same
        } else {
            false
        };
        if changed {
            self.sync_all_bounds(window);
        }
    }

    pub fn set_overlay_hidden(&self, window: &Window, hidden: bool) {
        let changed = if let Ok(mut inner) = self.inner.lock() {
            let same = inner.overlay_hidden == hidden;
            inner.overlay_hidden = hidden;
            !same
        } else {
            false
        };
        if changed {
            self.sync_all_bounds(window);
        }
    }

    pub fn activate_tab(&self, window: &Window, tab_id: Option<String>) {
        {
            let Ok(mut inner) = self.inner.lock() else {
                return;
            };
            inner.active_tab_id = tab_id.clone();
            if let Some(ref id) = tab_id {
                inner.lru.retain(|x| x != id);
                if inner.tabs.contains_key(id) {
                    inner.lru.push_back(id.clone());
                }
            }
        }
        self.sync_all_bounds(window);
    }

    pub fn close_tab(&self, window: &Window, tab_id: &str) {
        let removed = {
            let Ok(mut inner) = self.inner.lock() else {
                return;
            };
            inner.lru.retain(|x| x != tab_id);
            if inner.active_tab_id.as_deref() == Some(tab_id) {
                inner.active_tab_id = None;
            }
            inner.tabs.remove(tab_id)
        };
        if let Some(tab) = removed {
            let _ = tab.webview.close();
        }
        self.sync_all_bounds(window);
    }

    pub fn close_all_tabs(&self) {
        let removed: Vec<LiveTab> = {
            let Ok(mut inner) = self.inner.lock() else {
                return;
            };
            inner.lru.clear();
            inner.active_tab_id = None;
            inner.tabs.drain().map(|(_, v)| v).collect()
        };
        for tab in removed {
            let _ = tab.webview.close();
        }
    }

    pub fn eval_on_tab(&self, tab_id: &str, js: &str) -> Result<(), String> {
        let wv = {
            let inner = self.inner.lock().map_err(|_| "Lock error".to_string())?;
            inner.tabs.get(tab_id).map(|t| t.webview.clone())
        };
        let Some(wv) = wv else {
            return Err("Tab chưa được tải.".to_string());
        };
        wv.eval(js).map_err(|e| format!("Không thể thực thi lệnh trên tab: {e}"))
    }

    pub fn navigate_tab(&self, tab_id: &str, url_str: String) -> Result<bool, String> {
        if !is_safe_http_url(&url_str) {
            return Err("URL không hợp lệ (chỉ hỗ trợ http:// hoặc https://).".to_string());
        }
        let parsed = Url::parse(&url_str).map_err(|e| format!("URL sai định dạng: {e}"))?;
        let wv = {
            let mut inner = self.inner.lock().map_err(|_| "Lock error".to_string())?;
            if let Some(tab) = inner.tabs.get_mut(tab_id) {
                tab.url = url_str;
                Some(tab.webview.clone())
            } else {
                None
            }
        };
        if let Some(wv) = wv {
            wv.navigate(parsed)
                .map_err(|e| format!("Không thể điều hướng tới trang này: {e}"))?;
            Ok(true)
        } else {
            Ok(false)
        }
    }

    pub fn set_tab_zoom(&self, tab_id: &str, zoom: f64) -> Result<(), String> {
        let clamped = zoom.clamp(0.7, 1.5);
        let wv = {
            let mut inner = self.inner.lock().map_err(|_| "Lock error".to_string())?;
            if let Some(tab) = inner.tabs.get_mut(tab_id) {
                tab.zoom = clamped;
                Some(tab.webview.clone())
            } else {
                None
            }
        };
        if let Some(wv) = wv {
            wv.set_zoom(clamped)
                .map_err(|e| format!("Không thể chỉnh tỷ lệ phóng to: {e}"))?;
        }
        Ok(())
    }

    pub fn has_live_tab(&self, tab_id: &str) -> bool {
        self.inner
            .lock()
            .map(|i| i.tabs.contains_key(tab_id))
            .unwrap_or(false)
    }

    /// Reads ONLY boolean existence of session cookies from a live child webview
    /// sharing WebView2 `data_directory`. Cookie names and values are never logged or returned.
    pub fn check_auth_sessions(&self) -> AuthSessionCheckResult {
        let sample_wv = self
            .inner
            .lock()
            .ok()
            .and_then(|i| {
                i.active_tab_id
                    .as_ref()
                    .and_then(|id| i.tabs.get(id))
                    .or_else(|| i.tabs.values().next())
                    .map(|t| t.webview.clone())
            });

        let Some(wv) = sample_wv else {
            return AuthSessionCheckResult {
                ueh: false,
                google: false,
                microsoft: false,
                live_tab_checked: false,
                checked_at: chrono::Utc::now().to_rfc3339(),
            };
        };

        let check_domain = |provider: &str, urls: &[&str]| -> bool {
            let now = time_now_unix_secs();
            for raw in urls {
                if let Ok(parsed) = Url::parse(raw) {
                    if let Ok(cookies) = wv.cookies_for_url(parsed) {
                        if cookies.iter().any(|c| {
                            if !is_session_cookie_name(provider, c.name()) {
                                return false;
                            }
                            if let Some(exp) = c.expires_datetime() {
                                return exp.unix_timestamp() > now;
                            }
                            true
                        }) {
                            return true;
                        }
                    }
                }
            }
            false
        };

        let ueh = check_domain(
            "ueh",
            &[
                "https://loginst.ueh.edu.vn/",
                "https://student.ueh.edu.vn/",
                "https://lms.ueh.edu.vn/",
            ],
        );
        let google = check_domain(
            "google",
            &["https://mail.google.com/", "https://accounts.google.com/"],
        );
        let microsoft = check_domain(
            "microsoft",
            &[
                "https://login.microsoftonline.com/",
                "https://teams.microsoft.com/",
            ],
        );

        AuthSessionCheckResult {
            ueh,
            google,
            microsoft,
            live_tab_checked: true,
            checked_at: chrono::Utc::now().to_rfc3339(),
        }
    }

    pub fn open_or_activate(
        &self,
        app: &AppHandle,
        window: &Window,
        tab_id: String,
        url_str: String,
        title: String,
        zoom: f64,
    ) -> Result<bool, String> {
        if !is_safe_http_url(&url_str) {
            return Err("URL không hợp lệ (chỉ hỗ trợ http:// hoặc https://).".to_string());
        }
        let parsed = Url::parse(&url_str).map_err(|e| format!("URL sai định dạng: {e}"))?;

        // If already live, just activate it
        if self.has_live_tab(&tab_id) {
            self.activate_tab(window, Some(tab_id));
            return Ok(false);
        }

        // Evict LRU tab(s) if over capacity
        let evicted: Vec<(String, Webview)> = {
            let Ok(mut inner) = self.inner.lock() else {
                return Err("Lỗi đồng bộ trạng thái tab.".to_string());
            };
            let mut out = Vec::new();
            while inner.tabs.len() >= inner.max_live_views {
                if let Some(oldest_id) = inner.lru.pop_front() {
                    if let Some(old_tab) = inner.tabs.remove(&oldest_id) {
                        out.push((oldest_id, old_tab.webview));
                    }
                } else {
                    break;
                }
            }
            out
        };
        for (evicted_id, wv) in evicted {
            let _ = wv.close();
            let _ = app.emit(
                "tab-meta",
                TabMetaEvent {
                    tab_id: evicted_id,
                    url: None,
                    title: None,
                    loading: Some(false),
                    error: None,
                    evicted: Some(true),
                },
            );
        }

        // Calculate target bounds
        let scale = window.scale_factor().unwrap_or(1.0);
        let size = window
            .inner_size()
            .map_err(|e| format!("Không đọc được kích thước cửa sổ: {e}"))?;
        let win_w = (size.width as f64 / scale).max(1.0);
        let win_h = (size.height as f64 / scale).max(1.0);
        let (insets, _overlay_at_start) = {
            let inner = self.inner.lock().map_err(|_| "Lock error".to_string())?;
            (inner.insets, inner.overlay_hidden)
        };
        let x = insets.left.max(0.0);
        let y = insets.top.max(0.0);
        let w = (win_w - x - insets.right.max(0.0)).max(1.0);
        let h = (win_h - y - insets.bottom.max(0.0)).max(1.0);

        let data_dir = app_webview_data_dir();
        let _ = std::fs::create_dir_all(&data_dir);

        // Unique label including simple counter suffix avoids collision immediately after close()
        let base_label = sanitize_webview_label(&tab_id);
        let label = if window.get_webview(&base_label).is_some() {
            let ts = chrono::Utc::now().timestamp_millis() % 100_000;
            format!("{base_label}-{ts}")
        } else {
            base_label
        };

        let app_nav = app.clone();
        let tab_id_nav = tab_id.clone();

        let app_load = app.clone();
        let tab_id_load = tab_id.clone();

        let app_title = app.clone();
        let tab_id_title = tab_id.clone();

        let app_nw = app.clone();
        let tab_id_nw = tab_id.clone();

        let app_dl = app.clone();

        let builder = WebviewBuilder::new(label.clone(), WebviewUrl::External(parsed))
            .data_directory(data_dir)
            .general_autofill_enabled(true)
            .zoom_hotkeys_enabled(true)
            .disable_drag_drop_handler()
            .on_navigation(move |nav_url| {
                if is_external_os_scheme(nav_url.scheme()) {
                    let _ = app_nav.opener().open_url(nav_url.as_str(), None::<&str>);
                    return false;
                }
                if !matches!(nav_url.scheme(), "http" | "https" | "about" | "blob") {
                    return false;
                }
                if matches!(nav_url.scheme(), "http" | "https") {
                    let s = nav_url.to_string();
                    let mut url_changed = true;
                    if let Some(mgr) = app_nav.try_state::<WebviewManagerState>() {
                        if let Ok(mut inner) = mgr.inner.lock() {
                            if let Some(tab) = inner.tabs.get_mut(&tab_id_nav) {
                                url_changed = tab.url != s;
                                tab.url = s.clone();
                            }
                        }
                    }
                    if url_changed {
                        let _ = app_nav.emit(
                            "tab-meta",
                            TabMetaEvent {
                                tab_id: tab_id_nav.clone(),
                                url: Some(s),
                                title: None,
                                loading: None,
                                error: None,
                                evicted: None,
                            },
                        );
                    }
                    emit_auth_if_classified(&app_nav, nav_url, &tab_id_nav);
                }
                true
            })
            .on_page_load(move |_wv, payload| {
                let loading = matches!(payload.event(), PageLoadEvent::Started);
                let url_now = payload.url().to_string();
                let _ = app_load.emit(
                    "tab-meta",
                    TabMetaEvent {
                        tab_id: tab_id_load.clone(),
                        url: if url_now.starts_with("http") {
                            Some(url_now)
                        } else {
                            None
                        },
                        title: None,
                        loading: Some(loading),
                        error: None,
                        evicted: None,
                    },
                );
                if !loading {
                    emit_auth_if_classified(&app_load, payload.url(), &tab_id_load);
                }
            })
            .on_document_title_changed(move |_wv, new_title| {
                if new_title.trim().is_empty() {
                    return;
                }
                if let Some(mgr) = app_title.try_state::<WebviewManagerState>() {
                    if let Ok(mut inner) = mgr.inner.lock() {
                        if let Some(tab) = inner.tabs.get_mut(&tab_id_title) {
                            tab.title = new_title.clone();
                        }
                    }
                }
                let _ = app_title.emit(
                    "tab-meta",
                    TabMetaEvent {
                        tab_id: tab_id_title.clone(),
                        url: None,
                        title: Some(new_title),
                        loading: None,
                        error: None,
                        evicted: None,
                    },
                );
            })
            .on_new_window(move |target_url, features| {
                if is_external_os_scheme(target_url.scheme()) {
                    let _ = app_nw.opener().open_url(target_url.as_str(), None::<&str>);
                    return NewWindowResponse::Deny;
                }
                if is_safe_inline_new_window_url(&target_url) {
                    return NewWindowResponse::Allow;
                }
                let has_explicit_size = features.size().is_some();
                if should_open_popup_window(&target_url, has_explicit_size) {
                    let popup_label =
                        format!("popup-{}", POPUP_COUNTER.fetch_add(1, Ordering::Relaxed));
                    let Ok(blank) = Url::parse("about:blank") else {
                        return NewWindowResponse::Allow;
                    };
                    let app_popup_nav = app_nw.clone();
                    let app_popup_dl = app_nw.clone();
                    let app_popup_nw = app_nw.clone();
                    let mut pb = WebviewWindowBuilder::new(
                        &app_nw,
                        popup_label,
                        WebviewUrl::External(blank),
                    )
                    .window_features(features)
                    .title("OneUEH — Cửa sổ phụ")
                    .general_autofill_enabled(true)
                    .disable_drag_drop_handler()
                    .on_navigation(move |nav_url| {
                        if is_external_os_scheme(nav_url.scheme()) {
                            let _ = app_popup_nav
                                .opener()
                                .open_url(nav_url.as_str(), None::<&str>);
                            return false;
                        }
                        matches!(nav_url.scheme(), "http" | "https" | "about" | "blob")
                    })
                    .on_download(move |_wv, event| handle_download_event(&app_popup_dl, event))
                    .on_new_window(move |child_url, child_features| {
                        if is_external_os_scheme(child_url.scheme()) {
                            let _ = app_popup_nw
                                .opener()
                                .open_url(child_url.as_str(), None::<&str>);
                            return NewWindowResponse::Deny;
                        }
                        if is_safe_inline_new_window_url(&child_url) {
                            return NewWindowResponse::Allow;
                        }
                        if should_open_popup_window(&child_url, child_features.size().is_some()) {
                            return NewWindowResponse::Allow;
                        }
                        if matches!(child_url.scheme(), "http" | "https") {
                            let _ = app_popup_nw.emit(
                                "open-url-new-tab",
                                OpenUrlNewTabEvent {
                                    url: child_url.to_string(),
                                    opener_tab_id: None,
                                },
                            );
                        }
                        NewWindowResponse::Deny
                    });
                    if !has_explicit_size {
                        pb = pb.inner_size(960.0, 680.0).center();
                    }
                    return match pb.build() {
                        Ok(popup_win) => {
                            enable_webview2_persistence_on_window(&popup_win);
                            NewWindowResponse::Create { window: popup_win }
                        }
                        Err(err) => {
                            eprintln!(
                                "[OneUEH] Popup build failed for {}: {err}",
                                target_url.as_str()
                            );
                            NewWindowResponse::Allow
                        }
                    };
                }
                if matches!(target_url.scheme(), "http" | "https") {
                    let _ = app_nw.emit(
                        "open-url-new-tab",
                        OpenUrlNewTabEvent {
                            url: target_url.to_string(),
                            opener_tab_id: Some(tab_id_nw.clone()),
                        },
                    );
                }
                NewWindowResponse::Deny
            })
            .on_download(move |_wv, event| handle_download_event(&app_dl, event));

        let webview = window
            .add_child(builder, LogicalPosition::new(x, y), LogicalSize::new(w, h))
            .map_err(|e| format!("Không thể khởi tạo khung web nhúng: {e}"))?;

        enable_webview2_persistence(&webview);

        let clamped_zoom = zoom.clamp(0.7, 1.5);
        if (clamped_zoom - 1.0).abs() > 0.01 {
            let _ = webview.set_zoom(clamped_zoom);
        }

        // Store tab and re-apply FRESH bounds & visibility (never trust pre-add_child overlay_hidden or insets!)
        {
            let Ok(mut inner) = self.inner.lock() else {
                return Err("Lỗi đồng bộ trạng thái.".to_string());
            };
            inner.tabs.insert(
                tab_id.clone(),
                LiveTab {
                    label,
                    url: url_str,
                    title,
                    zoom: clamped_zoom,
                    webview: webview.clone(),
                    visible: true,
                    last_rect: None,
                },
            );
            inner.lru.retain(|id| id != &tab_id);
            inner.lru.push_back(tab_id.clone());
            inner.active_tab_id = Some(tab_id);
        }

        // sync_all_bounds hides all non-active tabs (or all tabs if overlay_hidden turned true during add_child)
        // and snaps the active tab to the latest insets cleanly.
        self.sync_all_bounds(window);

        Ok(true)
    }
}

fn time_now_unix_secs() -> i64 {
    chrono::Utc::now().timestamp()
}

/// Enables WebView2's native DPAPI-encrypted password autosave and general autofill
/// so logins (UEH, Google, Microsoft, etc.) persist inside the local user data folder
/// across restarts and app updates without OneUEH ever reading or storing passwords.
fn enable_webview2_persistence(webview: &Webview) {
    #[cfg(target_os = "windows")]
    {
        let _ = webview.with_webview(|platform| {
            apply_webview2_persistence_controller(&platform.controller());
        });
    }
    #[cfg(not(target_os = "windows"))]
    let _ = webview;
}

fn enable_webview2_persistence_on_window(win: &tauri::WebviewWindow) {
    #[cfg(target_os = "windows")]
    {
        let _ = win.with_webview(|platform| {
            apply_webview2_persistence_controller(&platform.controller());
        });
    }
    #[cfg(not(target_os = "windows"))]
    let _ = win;
}

#[cfg(target_os = "windows")]
static ADGUARD_LOADED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[cfg(target_os = "windows")]
fn resolve_adguard_dir() -> Option<std::path::PathBuf> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let p = dir.join("resources").join("adguard");
            if p.join("manifest.json").exists() {
                return Some(p);
            }
        }
    }
    let dev_p = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("resources")
        .join("adguard");
    if dev_p.join("manifest.json").exists() {
        return Some(dev_p);
    }
    None
}

#[cfg(target_os = "windows")]
fn apply_webview2_persistence_controller(
    controller: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller,
) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Profile6, ICoreWebView2Profile7, ICoreWebView2Settings4, ICoreWebView2_13,
    };
    use windows_core::{Interface, PCWSTR};

    unsafe {
        let Ok(core) = controller.CoreWebView2() else {
            return;
        };
        if let Ok(settings) = core.Settings() {
            if let Ok(s4) = settings.cast::<ICoreWebView2Settings4>() {
                let _ = s4.SetIsGeneralAutofillEnabled(true);
                let _ = s4.SetIsPasswordAutosaveEnabled(true);
            }
        }
        if let Ok(core13) = core.cast::<ICoreWebView2_13>() {
            if let Ok(profile) = core13.Profile() {
                if let Ok(p6) = profile.cast::<ICoreWebView2Profile6>() {
                    let _ = p6.SetIsGeneralAutofillEnabled(true);
                    let _ = p6.SetIsPasswordAutosaveEnabled(true);
                }
                if !ADGUARD_LOADED.swap(true, std::sync::atomic::Ordering::SeqCst) {
                    if let Ok(p7) = profile.cast::<ICoreWebView2Profile7>() {
                        if let Some(ext_dir) = resolve_adguard_dir() {
                            use std::os::windows::ffi::OsStrExt;
                            let wide: Vec<u16> = ext_dir
                                .as_os_str()
                                .encode_wide()
                                .chain(std::iter::once(0))
                                .collect();
                            let _ = p7.AddBrowserExtension(PCWSTR(wide.as_ptr()), None);
                        }
                    }
                }
            }
        }
    }
}
