use tauri::{AppHandle, Emitter};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

fn bindings() -> Vec<(&'static str, Shortcut)> {
    vec![
        ("command-palette", Shortcut::new(Some(Modifiers::CONTROL), Code::KeyK)),
        ("new-home", Shortcut::new(Some(Modifiers::CONTROL), Code::KeyT)),
        ("close-tab", Shortcut::new(Some(Modifiers::CONTROL), Code::KeyW)),
        ("open-settings", Shortcut::new(Some(Modifiers::CONTROL), Code::Comma)),
        ("toggle-rail", Shortcut::new(Some(Modifiers::ALT), Code::KeyS)),
        ("toggle-top", Shortcut::new(Some(Modifiers::ALT), Code::KeyT)),
        ("reload-tab", Shortcut::new(None, Code::F5)),
        ("toggle-zen", Shortcut::new(None, Code::F11)),
        ("reload-tab", Shortcut::new(Some(Modifiers::CONTROL), Code::KeyR)),
    ]
}

pub fn register_focused_shortcuts(app: &AppHandle) {
    let gs = app.global_shortcut();
    for (action, shortcut) in bindings() {
        let app_clone = app.clone();
        let action_owned = action.to_string();
        let _ = gs.on_shortcut(shortcut, move |_app, _sc, event| {
            if event.state() == ShortcutState::Pressed {
                let _ = app_clone.emit("shell-shortcut", &action_owned);
            }
        });
    }
}

pub fn unregister_focused_shortcuts(app: &AppHandle) {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
}
