use crate::config_store::{config_file_path, load_config_from, save_config_to, AppLockConfig};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const PBKDF2_ITERATIONS: u32 = 120_000;
const MAX_FAILED_ATTEMPTS: u32 = 5;
const COOLDOWN_SECS: u64 = 15;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppLockStatus {
    pub enabled: bool,
    pub unlocked: bool,
    pub has_password: bool,
    pub cooldown_secs: u64,
}

pub struct AppLockState {
    unlocked: Mutex<bool>,
    attempts: Mutex<(u32, Option<Instant>)>,
}

impl AppLockState {
    pub fn new(cfg: &AppLockConfig) -> Self {
        let locked_at_start = cfg.enabled && !cfg.hash_hex.is_empty() && !cfg.salt_hex.is_empty();
        Self {
            unlocked: Mutex::new(!locked_at_start),
            attempts: Mutex::new((0, None)),
        }
    }

    fn remaining_cooldown(&self) -> u64 {
        let Ok(guard) = self.attempts.lock() else {
            return 0;
        };
        if let Some(until) = guard.1 {
            let now = Instant::now();
            if until > now {
                return (until - now).as_secs().max(1);
            }
        }
        0
    }

    fn record_failure(&self) -> u64 {
        let Ok(mut guard) = self.attempts.lock() else {
            return 0;
        };
        guard.0 += 1;
        if guard.0 >= MAX_FAILED_ATTEMPTS {
            guard.0 = 0;
            guard.1 = Some(Instant::now() + Duration::from_secs(COOLDOWN_SECS));
            return COOLDOWN_SECS;
        }
        0
    }

    fn clear_failures(&self) {
        if let Ok(mut guard) = self.attempts.lock() {
            guard.0 = 0;
            guard.1 = None;
        }
    }

    pub fn is_unlocked(&self) -> bool {
        self.unlocked.lock().map(|g| *g).unwrap_or(false)
    }

    pub fn set_unlocked(&self, value: bool) {
        if let Ok(mut g) = self.unlocked.lock() {
            *g = value;
        }
    }

    pub fn status(&self, cfg: &AppLockConfig) -> AppLockStatus {
        let has_password = !cfg.hash_hex.is_empty() && !cfg.salt_hex.is_empty();
        let enabled = cfg.enabled && has_password;
        let unlocked = if enabled { self.is_unlocked() } else { true };
        AppLockStatus {
            enabled,
            unlocked,
            has_password,
            cooldown_secs: self.remaining_cooldown(),
        }
    }

    pub fn verify_and_unlock(&self, password: &str) -> Result<AppLockStatus, String> {
        let wait = self.remaining_cooldown();
        if wait > 0 {
            return Err(format!("Thử sai quá nhiều lần. Vui lòng đợi {wait} giây."));
        }
        let cfg = load_config_from(&config_file_path());
        if !cfg.app_lock.enabled || cfg.app_lock.hash_hex.is_empty() {
            self.set_unlocked(true);
            return Ok(self.status(&cfg.app_lock));
        }
        if verify_password(password, &cfg.app_lock) {
            self.clear_failures();
            self.set_unlocked(true);
            Ok(self.status(&cfg.app_lock))
        } else {
            let cooldown = self.record_failure();
            if cooldown > 0 {
                Err(format!(
                    "Mật khẩu không đúng. Đã tạm khóa nhập trong {cooldown} giây."
                ))
            } else {
                Err("Mật khẩu không đúng. Vui lòng thử lại.".to_string())
            }
        }
    }

    pub fn set_password(
        &self,
        current: Option<&str>,
        new_password: &str,
    ) -> Result<AppLockStatus, String> {
        let mut cfg = load_config_from(&config_file_path());
        let has_existing = cfg.app_lock.enabled && !cfg.app_lock.hash_hex.is_empty();
        if has_existing {
            let wait = self.remaining_cooldown();
            if wait > 0 {
                return Err(format!("Vui lòng đợi {wait} giây trước khi thử lại."));
            }
            let cur = current.unwrap_or("");
            if !verify_password(cur, &cfg.app_lock) {
                let cooldown = self.record_failure();
                return Err(if cooldown > 0 {
                    format!("Mật khẩu hiện tại không đúng. Đợi {cooldown} giây.")
                } else {
                    "Mật khẩu hiện tại không đúng.".to_string()
                });
            }
            self.clear_failures();
        }
        let trimmed_len = new_password.chars().count();
        if trimmed_len < 4 {
            return Err("Mật khẩu phải có ít nhất 4 ký tự.".to_string());
        }
        if trimmed_len > 128 {
            return Err("Mật khẩu quá dài (tối đa 128 ký tự).".to_string());
        }
        cfg.app_lock = create_lock_config(new_password)?;
        let saved = save_config_to(&config_file_path(), cfg)?;
        self.set_unlocked(true);
        Ok(self.status(&saved.app_lock))
    }

    pub fn disable(&self, current: &str) -> Result<AppLockStatus, String> {
        let mut cfg = load_config_from(&config_file_path());
        if cfg.app_lock.enabled && !cfg.app_lock.hash_hex.is_empty() {
            let wait = self.remaining_cooldown();
            if wait > 0 {
                return Err(format!("Vui lòng đợi {wait} giây trước khi thử lại."));
            }
            if !verify_password(current, &cfg.app_lock) {
                let cooldown = self.record_failure();
                return Err(if cooldown > 0 {
                    format!("Mật khẩu không đúng. Đợi {cooldown} giây.")
                } else {
                    "Mật khẩu không đúng.".to_string()
                });
            }
            self.clear_failures();
        }
        cfg.app_lock = AppLockConfig::default();
        let saved = save_config_to(&config_file_path(), cfg)?;
        self.set_unlocked(true);
        Ok(self.status(&saved.app_lock))
    }
}

pub fn create_lock_config(password: &str) -> Result<AppLockConfig, String> {
    let mut salt = [0u8; 16];
    getrandom::fill(&mut salt).map_err(|_| "Không thể tạo muối ngẫu nhiên an toàn.".to_string())?;
    let dk = pbkdf2_hmac_sha256(password.as_bytes(), &salt, PBKDF2_ITERATIONS);
    Ok(AppLockConfig {
        enabled: true,
        salt_hex: to_hex(&salt),
        hash_hex: to_hex(&dk),
        iterations: PBKDF2_ITERATIONS,
    })
}

pub fn verify_password(password: &str, cfg: &AppLockConfig) -> bool {
    let (Some(salt), Some(expected)) = (from_hex(&cfg.salt_hex), from_hex(&cfg.hash_hex)) else {
        return false;
    };
    if expected.len() != 32 || cfg.iterations == 0 {
        return false;
    }
    let derived = pbkdf2_hmac_sha256(password.as_bytes(), &salt, cfg.iterations);
    constant_time_eq(&derived, &expected)
}

fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    let mut k_pad = [0u8; 64];
    if key.len() > 64 {
        let mut h = Sha256::new();
        h.update(key);
        let hashed = h.finalize();
        k_pad[..32].copy_from_slice(&hashed);
    } else {
        k_pad[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..64 {
        ipad[i] ^= k_pad[i];
        opad[i] ^= k_pad[i];
    }

    let mut inner = Sha256::new();
    inner.update(ipad);
    inner.update(data);
    let inner_hash = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(opad);
    outer.update(inner_hash);
    let out = outer.finalize();
    let mut res = [0u8; 32];
    res.copy_from_slice(&out);
    res
}

/// RFC 2898 PBKDF2-HMAC-SHA256 producing a 32-byte derived key.
fn pbkdf2_hmac_sha256(password: &[u8], salt: &[u8], iterations: u32) -> [u8; 32] {
    let mut block_input = Vec::with_capacity(salt.len() + 4);
    block_input.extend_from_slice(salt);
    block_input.extend_from_slice(&1u32.to_be_bytes());

    let mut u = hmac_sha256(password, &block_input);
    let mut dk = u;
    for _ in 1..iterations {
        u = hmac_sha256(password, &u);
        for i in 0..32 {
            dk[i] ^= u[i];
        }
    }
    dk
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn to_hex(bytes: &[u8]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out
}

fn from_hex(s: &str) -> Option<Vec<u8>> {
    if s.len() % 2 != 0 {
        return None;
    }
    let mut out = Vec::with_capacity(s.len() / 2);
    let bytes = s.as_bytes();
    for pair in bytes.chunks_exact(2) {
        let hi = (pair[0] as char).to_digit(16)?;
        let lo = (pair[1] as char).to_digit(16)?;
        out.push(((hi << 4) | lo) as u8);
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc6070_style_pbkdf2_consistency_and_verify() {
        let cfg = create_lock_config("ueh@2026!").unwrap();
        assert!(cfg.enabled);
        assert_eq!(cfg.salt_hex.len(), 32);
        assert_eq!(cfg.hash_hex.len(), 64);
        assert!(verify_password("ueh@2026!", &cfg));
        assert!(!verify_password("wrongpass", &cfg));
        assert!(!verify_password("", &cfg));
    }

    #[test]
    fn hmac_sha256_matches_rfc4231_vector_1() {
        let key = [0x0bu8; 20];
        let mac = hmac_sha256(&key, b"Hi There");
        assert_eq!(
            to_hex(&mac),
            "b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7"
        );
    }

    #[test]
    fn lock_state_starts_locked_when_enabled() {
        let cfg = create_lock_config("1234").unwrap();
        let st = AppLockState::new(&cfg);
        assert!(!st.is_unlocked());
        st.set_unlocked(true);
        assert!(st.is_unlocked());
    }
}
