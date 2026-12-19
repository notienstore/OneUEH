/**
 * Phase 2 Supabase Readiness Contracts (Local-first MVP)
 *
 * MVP hiện tại KHÔNG cài `@supabase/supabase-js` và không kết nối backend nào.
 * Khi triển khai Phase 2 (Cộng đồng, Nhắn tin Realtime, Cloud Sync tùy chọn),
 * chỉ cần thay stub implementation bằng Supabase client độc lập với DB UEH.
 */
import type { AppConfig } from "@/catalog/types";

export interface OneUehUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  studentVerified: boolean;
}

export interface AuthProvider {
  getCurrentUser(): Promise<OneUehUser | null>;
  signInWithStudentEmail(): Promise<void>;
  signOut(): Promise<void>;
}

export interface SyncProvider {
  pullWorkspacePrefs(): Promise<Partial<AppConfig> | null>;
  pushWorkspacePrefs(config: AppConfig): Promise<void>;
}

export const noopAuthProvider: AuthProvider = {
  async getCurrentUser() {
    return null;
  },
  async signInWithStudentEmail() {
    throw new Error("Tài khoản OneUEH (Supabase) sẽ khả dụng ở phiên bản Phase 2.");
  },
  async signOut() {},
};

export const noopSyncProvider: SyncProvider = {
  async pullWorkspacePrefs() {
    return null;
  },
  async pushWorkspacePrefs() {},
};
