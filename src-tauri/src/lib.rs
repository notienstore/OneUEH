mod app_lock;
mod commands;
mod config_store;
mod shortcuts;
mod url_guard;
mod webview_manager;

use app_lock::AppLockState;

use config_store::{
    config_file_path, load_config_from, load_window_state, save_window_state, WindowBoundsState,
};
use shortcuts::{register_focused_shortcuts, unregister_focused_shortcuts};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::WebviewBuilder;
use tauri::{
    Emitter, LogicalPosition, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WebviewUrl,
    WindowBuilder, WindowEvent,
};
use webview_manager::{WebviewManagerState, MAIN_WINDOW_LABEL, SHELL_LABEL};

pub fn run() {
    let initial_cfg = load_config_from(&config_file_path());
    let max_live = initial_cfg.preferences.max_live_views;
    let initial_lock = AppLockState::new(&initial_cfg.app_lock);

    // Load bundled AdGuard MV3 browser extension into WebView2 when enabled in preferences
    if initial_cfg.preferences.ad_block_enabled {
        let mut adguard_path: Option<std::path::PathBuf> = None;
        if let Ok(exe) = std::env::current_exe() {
            if let Some(dir) = exe.parent() {
                let p = dir.join("resources").join("adguard");
                if p.join("manifest.json").exists() {
                    adguard_path = Some(p);
                }
            }
        }
        if adguard_path.is_none() {
            let dev_p = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
                .join("resources")
                .join("adguard");
            if dev_p.join("manifest.json").exists() {
                adguard_path = Some(dev_p);
            }
        }
        if let Some(ext_dir) = adguard_path {
            let flag = format!(
                "--enable-features=msWebView2BrowserExtensions --load-extension=\"{}\"",
                ext_dir.display()
            );
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", flag);
        }
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(WebviewManagerState::new(max_live))
        .manage(initial_lock)
        .setup(|app| {
            // Create frameless parent window for multi-webview hosting
            let saved_win = load_window_state();
            let mut win_builder = WindowBuilder::new(app, MAIN_WINDOW_LABEL)
                .title("OneUEH")
                .decorations(false)
                .transparent(false)
                .min_inner_size(900.0, 600.0)
                .inner_size(1280.0, 820.0)
                .visible(false);

            if let Some(ref st) = saved_win {
                if st.width >= 900 && st.height >= 600 {
                    win_builder = win_builder.inner_size(st.width as f64, st.height as f64);
                }
            } else {
                win_builder = win_builder.center();
            }

            let window = win_builder.build()?;

            if let Some(ref st) = saved_win {
                if st.x > -4000 && st.y > -4000 {
                    let _ = window.set_position(PhysicalPosition::new(st.x, st.y));
                }
                if st.maximized {
                    let _ = window.maximize();
                }
            }

            // Compute shell webview size in logical units
            let scale = window.scale_factor().unwrap_or(1.0);
            let inner = window.inner_size().unwrap_or(PhysicalSize::new(1280, 820));
            let lw = (inner.width as f64 / scale).max(900.0);
            let lh = (inner.height as f64 / scale).max(600.0);

            // Attach the React shell webview filling the entire window
            let _shell = window.add_child(
                WebviewBuilder::new(SHELL_LABEL, WebviewUrl::App("index.html".into()))
                    .auto_resize(),
                LogicalPosition::new(0.0, 0.0),
                LogicalSize::new(lw, lh),
            )?;

            // System tray icon with Vietnamese menu
            let show_i = MenuItem::with_id(app, "show", "Mở OneUEH", true, None::<&str>)?;
            let home_i = MenuItem::with_id(app, "home", "Trang chủ danh mục", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Thoát hoàn toàn", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&show_i, &home_i, &quit_i])?;

            if let Some(icon) = app.default_window_icon() {
                let _ = TrayIconBuilder::new()
                    .icon(icon.clone())
                    .tooltip("OneUEH — Hệ sinh thái số UEH")
                    .menu(&tray_menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "show" => {
                            if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
                                let _ = w.show();
                                let _ = w.unminimize();
                                let _ = w.set_focus();
                            }
                        }
                        "home" => {
                            if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
                                let _ = w.show();
                                let _ = w.unminimize();
                                let _ = w.set_focus();
                            }
                            let _ = app.emit("shell-shortcut", "new-home");
                        }
                        "quit" => {
                            let mgr = app.state::<WebviewManagerState>();
                            mgr.close_all_tabs();
                            let app_q = app.clone();
                            tauri::async_runtime::spawn(async move {
                                tokio::time::sleep(std::time::Duration::from_millis(260)).await;
                                app_q.exit(0);
                            });
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();
                            if let Some(w) = app.get_window(MAIN_WINDOW_LABEL) {
                                let _ = w.show();
                                let _ = w.unminimize();
                                let _ = w.set_focus();
                            }
                        }
                    })
                    .build(app);
            }

            // Track resize, focus shortcuts, close-to-tray, and window bounds persistence
            let app_evt = app.handle().clone();
            let win_evt = window.clone();
            let exiting = Arc::new(AtomicBool::new(false));
            window.on_window_event(move |event| match event {
                WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
                    let mgr = app_evt.state::<WebviewManagerState>();
                    mgr.sync_all_bounds(&win_evt);
                    let maximized = win_evt.is_maximized().unwrap_or(false);
                    let _ = app_evt.emit("window-maximized", maximized);
                }
                WindowEvent::Focused(true) => {
                    register_focused_shortcuts(&app_evt);
                }
                WindowEvent::Focused(false) => {
                    unregister_focused_shortcuts(&app_evt);
                }
                WindowEvent::CloseRequested { api, .. } => {
                    // Persist bounds before closing/hiding
                    let maximized = win_evt.is_maximized().unwrap_or(false);
                    if let (Ok(pos), Ok(size)) = (win_evt.outer_position(), win_evt.inner_size()) {
                        let scale = win_evt.scale_factor().unwrap_or(1.0);
                        save_window_state(&WindowBoundsState {
                            x: pos.x,
                            y: pos.y,
                            width: (size.width as f64 / scale).round() as u32,
                            height: (size.height as f64 / scale).round() as u32,
                            maximized,
                        });
                    }
                    let cfg = load_config_from(&config_file_path());
                    if cfg.preferences.close_to_tray {
                        api.prevent_close();
                        let _ = win_evt.hide();
                    } else if !exiting.swap(true, Ordering::SeqCst) {
                        // Prevent abrupt teardown so child WebView2 tabs flush Cookies & Login Data WAL cleanly
                        api.prevent_close();
                        let mgr = app_evt.state::<WebviewManagerState>();
                        mgr.close_all_tabs();
                        let app_q = app_evt.clone();
                        tauri::async_runtime::spawn(async move {
                            tokio::time::sleep(std::time::Duration::from_millis(260)).await;
                            app_q.exit(0);
                        });
                    }
                }
                _ => {}
            });

            let _ = window.show();
            let _ = window.set_focus();
            register_focused_shortcuts(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::load_config,
            commands::save_config,
            commands::reset_config,
            commands::get_app_lock_status,
            commands::set_app_lock_password,
            commands::disable_app_lock,
            commands::unlock_app,
            commands::clear_webview_data,
            commands::open_tab,
            commands::activate_tab,
            commands::close_tab,
            commands::tab_back,
            commands::tab_forward,
            commands::tab_reload,
            commands::tab_navigate,
            commands::tab_set_zoom,
            commands::update_layout_insets,
            commands::set_overlay_hidden,
            commands::check_auth_sessions,
            commands::open_external,
            commands::reveal_path,
            commands::open_config_folder,
            commands::get_default_download_dir,
            commands::open_download_folder,
            commands::open_downloaded_file,
            commands::write_export_json,
            commands::read_import_json,
            commands::window_minimize,
            commands::window_toggle_maximize,
            commands::window_is_maximized,
            commands::window_close,
            commands::download_and_install_update,
        ])
        .run(tauri::generate_context!())
        .expect("Lỗi khi khởi chạy ứng dụng OneUEH");
}
