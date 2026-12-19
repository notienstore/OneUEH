use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

pub const CURRENT_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogItemOverride {
    #[serde(default)]
    pub hidden: Option<bool>,
    #[serde(default)]
    pub custom_title: Option<String>,
    #[serde(default)]
    pub custom_category_id: Option<String>,
    #[serde(default)]
    pub custom_url: Option<String>,
    #[serde(default)]
    pub layout_mode: Option<String>,
    #[serde(default)]
    pub zoom_factor: Option<f64>,
    #[serde(default)]
    pub open_external: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomLink {
    pub id: String,
    pub title: String,
    pub url: String,
    #[serde(default)]
    pub description: Option<String>,
    pub category_id: String,
    #[serde(default = "default_icon")]
    pub icon: String,
    #[serde(default = "default_layout_hint")]
    pub layout_hint: String,
    #[serde(default)]
    pub open_external: bool,
    #[serde(default)]
    pub created_at: String,
}

fn default_icon() -> String {
    "Globe".to_string()
}

fn default_layout_hint() -> String {
    "top-nav".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserPreferences {
    #[serde(default = "default_theme")]
    pub theme: String,
    #[serde(default = "default_true")]
    pub adaptive_layout: bool,
    #[serde(default = "default_true")]
    pub restore_last_tabs: bool,
    #[serde(default = "default_max_views")]
    pub max_live_views: usize,
    #[serde(default)]
    pub close_to_tray: bool,
    #[serde(default = "default_zoom")]
    pub default_zoom: f64,
    #[serde(default)]
    pub compact_rail: bool,
    #[serde(default = "default_true")]
    pub rail_expanded: bool,
    #[serde(default = "default_view_mode")]
    pub view_mode: String,
    #[serde(default = "default_sort_mode")]
    pub sort_mode: String,
    #[serde(default = "default_true")]
    pub show_card_accent_strip: bool,
    // Basic download preferences
    #[serde(default)]
    pub download_dir: String,
    #[serde(default)]
    pub auto_open_download_folder: bool,
    #[serde(default = "default_true")]
    pub show_download_toast: bool,
    #[serde(default = "default_true")]
    pub ad_block_enabled: bool,
    // Phase 2 Supabase Feature Flags (always false in MVP, ready for future toggle)
    #[serde(default)]
    pub community_enabled: bool,
    #[serde(default)]
    pub messaging_enabled: bool,
    #[serde(default)]
    pub cloud_sync_enabled: bool,
}

fn default_theme() -> String {
    "system".to_string()
}
fn default_view_mode() -> String {
    "icons".to_string()
}
fn default_sort_mode() -> String {
    "manual".to_string()
}
fn default_true() -> bool {
    true
}
fn default_max_views() -> usize {
    6
}
fn default_zoom() -> f64 {
    1.0
}

impl Default for UserPreferences {
    fn default() -> Self {
        Self {
            theme: default_theme(),
            adaptive_layout: true,
            restore_last_tabs: true,
            max_live_views: 6,
            close_to_tray: false,
            default_zoom: 1.0,
            compact_rail: false,
            rail_expanded: true,
            view_mode: default_view_mode(),
            sort_mode: default_sort_mode(),
            show_card_accent_strip: true,
            download_dir: String::new(),
            auto_open_download_folder: false,
            show_download_toast: true,
            ad_block_enabled: true,
            community_enabled: false,
            messaging_enabled: false,
            cloud_sync_enabled: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedTab {
    pub id: String,
    pub module_id: String,
    pub title: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthSettings {
    #[serde(default = "default_login_method")]
    pub preferred_method: String, // "default" | "sso" | "microsoft"
    #[serde(default)]
    pub account_label: String,
    #[serde(default)]
    pub last_signed_in_at: HashMap<String, String>,
    #[serde(default = "default_true")]
    pub auto_detect_banner: bool,
}

fn default_login_method() -> String {
    "default".to_string()
}

impl Default for AuthSettings {
    fn default() -> Self {
        Self {
            preferred_method: default_login_method(),
            account_label: String::new(),
            last_signed_in_at: HashMap::new(),
            auto_detect_banner: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppLockConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub salt_hex: String,
    #[serde(default)]
    pub hash_hex: String,
    #[serde(default = "default_lock_iterations")]
    pub iterations: u32,
}

fn default_lock_iterations() -> u32 {
    120_000
}

impl Default for AppLockConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            salt_hex: String::new(),
            hash_hex: String::new(),
            iterations: default_lock_iterations(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
    #[serde(default = "now_iso")]
    pub updated_at: String,
    #[serde(default)]
    pub catalog_overrides: HashMap<String, CatalogItemOverride>,
    #[serde(default)]
    pub hidden_category_ids: Option<Vec<String>>,
    #[serde(default)]
    pub category_order: Option<Vec<String>>,
    #[serde(default)]
    pub item_order: HashMap<String, Vec<String>>,
    #[serde(default)]
    pub pinned_ids: Option<Vec<String>>,
    #[serde(default)]
    pub recent_ids: Vec<String>,
    #[serde(default)]
    pub usage_counts: HashMap<String, u32>,
    #[serde(default)]
    pub custom_links: Vec<CustomLink>,
    #[serde(default)]
    pub last_open_tabs: Vec<SavedTab>,
    #[serde(default)]
    pub preferences: UserPreferences,
    #[serde(default)]
    pub auth: AuthSettings,
    #[serde(default)]
    pub app_lock: AppLockConfig,
}

fn default_schema_version() -> u32 {
    CURRENT_SCHEMA_VERSION
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            schema_version: CURRENT_SCHEMA_VERSION,
            updated_at: now_iso(),
            catalog_overrides: HashMap::new(),
            hidden_category_ids: None,
            category_order: None,
            item_order: HashMap::new(),
            pinned_ids: None,
            recent_ids: Vec::new(),
            usage_counts: HashMap::new(),
            custom_links: Vec::new(),
            last_open_tabs: Vec::new(),
            preferences: UserPreferences::default(),
            auth: AuthSettings::default(),
            app_lock: AppLockConfig::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowBoundsState {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
}

pub fn app_config_dir() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("OneUEH")
}

pub fn app_webview_data_dir() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("vn.edu.oneueh.desktop").join("webview2")
}

pub fn config_file_path() -> PathBuf {
    app_config_dir().join("config.json")
}

pub fn window_state_path() -> PathBuf {
    app_config_dir().join("window_state.json")
}

pub fn load_config_from(path: &Path) -> AppConfig {
    if !path.exists() {
        return AppConfig::default();
    }
    match fs::read_to_string(path) {
        Ok(raw) => match serde_json::from_str::<AppConfig>(&raw) {
            Ok(mut cfg) => {
                // Clamp safe bounds
                cfg.preferences.max_live_views = cfg.preferences.max_live_views.clamp(2, 12);
                cfg.preferences.default_zoom = cfg.preferences.default_zoom.clamp(0.7, 1.5);
                cfg.schema_version = CURRENT_SCHEMA_VERSION;
                cfg
            }
            Err(_) => {
                // Backup corrupted file safely and fall back to defaults
                let bak = path.with_extension("json.bak");
                let _ = fs::copy(path, &bak);
                AppConfig::default()
            }
        },
        Err(_) => AppConfig::default(),
    }
}

pub fn save_config_to(path: &Path, mut config: AppConfig) -> Result<AppConfig, String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Không thể tạo thư mục cấu hình: {e}"))?;
    }
    config.schema_version = CURRENT_SCHEMA_VERSION;
    config.updated_at = now_iso();
    config.preferences.max_live_views = config.preferences.max_live_views.clamp(2, 12);
    config.preferences.default_zoom = config.preferences.default_zoom.clamp(0.7, 1.5);

    let json = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Không thể mã hóa cấu hình: {e}"))?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| format!("Không thể ghi file tạm: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Không thể lưu cấu hình: {e}")
    })?;
    Ok(config)
}

pub fn load_window_state() -> Option<WindowBoundsState> {
    let path = window_state_path();
    let raw = fs::read_to_string(path).ok()?;
    serde_json::from_str::<WindowBoundsState>(&raw).ok()
}

pub fn save_window_state(state: &WindowBoundsState) {
    let path = window_state_path();
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(state) {
        let tmp = path.with_extension("json.tmp");
        if fs::write(&tmp, json).is_ok() {
            let _ = fs::rename(&tmp, &path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_and_atomic_save() {
        let dir = std::env::temp_dir().join(format!("oneueh_cfg_test_{}", std::process::id()));
        let path = dir.join("config.json");
        let mut cfg = AppConfig::default();
        cfg.preferences.max_live_views = 99; // should clamp to 12
        cfg.pinned_ids = Some(vec!["student".into(), "gmail".into()]);
        let saved = save_config_to(&path, cfg).unwrap();
        assert_eq!(saved.preferences.max_live_views, 12);
        let loaded = load_config_from(&path);
        assert_eq!(loaded.pinned_ids, Some(vec!["student".into(), "gmail".into()]));
        assert_eq!(loaded.schema_version, CURRENT_SCHEMA_VERSION);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn recovers_from_corrupted_json_with_backup() {
        let dir = std::env::temp_dir().join(format!("oneueh_bak_test_{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("config.json");
        fs::write(&path, "{broken json!!!").unwrap();
        let loaded = load_config_from(&path);
        assert_eq!(loaded.schema_version, CURRENT_SCHEMA_VERSION);
        assert!(path.with_extension("json.bak").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn migrates_v1_0_config_missing_v1_1_fields() {
        let dir = std::env::temp_dir().join(format!("oneueh_v10_test_{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let path = dir.join("config.json");
        fs::write(
            &path,
            r#"{"schemaVersion":1,"preferences":{"theme":"dark","adaptiveLayout":true}}"#,
        )
        .unwrap();
        let loaded = load_config_from(&path);
        assert_eq!(loaded.preferences.theme, "dark");
        assert_eq!(loaded.preferences.view_mode, "icons");
        assert_eq!(loaded.preferences.sort_mode, "manual");
        assert!(loaded.preferences.rail_expanded);
        assert!(loaded.preferences.show_card_accent_strip);
        assert!(loaded.usage_counts.is_empty());
        assert_eq!(loaded.auth.preferred_method, "default");
        assert!(loaded.auth.auto_detect_banner);
        let _ = fs::remove_dir_all(&dir);
    }
}
