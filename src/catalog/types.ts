export type LayoutHint = "left-nav" | "top-nav" | "minimal" | "canvas";

export type LayoutModeOverride = "auto" | "rail" | "top-dock" | "zen";

export type ViewMode = "grid" | "list" | "icons";

export type SortMode = "manual" | "name" | "recent" | "frequent";

export type ScopeFilter = "all" | "pinned" | "running" | "recent";

export type LoginMethod = "default" | "sso" | "microsoft";

export type AuthProvider = "ueh" | "google" | "microsoft";

export interface AuthSettings {
  preferredMethod: LoginMethod;
  accountLabel: string;
  lastSignedInAt: Partial<Record<AuthProvider, string>>;
  autoDetectBanner: boolean;
}

export interface CatalogCategory {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  icon: string;
  accentHex: string;
  softHex: string;
  darkAccentHex: string;
  darkSoftHex: string;
  systemLabel: string;
  defaultHidden?: boolean;
}

export type ExternalWebModule = {
  kind: "external-web";
  id: string;
  title: string;
  shortTitle?: string;
  description: string;
  url: string;
  categoryId: string;
  icon: string;
  layoutHint: LayoutHint;
  defaultPinned?: boolean;
  defaultHidden?: boolean;
  defaultHomeHidden?: boolean;
  requiresExternalBrowser?: boolean;
  badge?: string;
  keywords?: string[];
};

export type InternalAppModule = {
  kind: "internal-app";
  id: string;
  title: string;
  shortTitle?: string;
  description: string;
  route: "/community" | "/messages";
  categoryId: string;
  icon: string;
  badgeCount?: number;
  featureFlag: "communityEnabled" | "messagingEnabled";
  keywords?: string[];
};

export type AppModule = ExternalWebModule | InternalAppModule;

export interface CatalogItemOverride {
  hidden?: boolean;
  customTitle?: string;
  customCategoryId?: string;
  customUrl?: string;
  layoutMode?: LayoutModeOverride;
  zoomFactor?: number;
  openExternal?: boolean;
}

export interface CustomLink {
  id: string;
  title: string;
  url: string;
  description?: string;
  categoryId: string;
  icon: string;
  layoutHint: LayoutHint;
  openExternal: boolean;
  createdAt: string;
}

export interface UserPreferences {
  theme: "system" | "light" | "dark";
  adaptiveLayout: boolean;
  restoreLastTabs: boolean;
  maxLiveViews: number;
  closeToTray: boolean;
  defaultZoom: number;
  compactRail: boolean;
  railExpanded: boolean;
  viewMode: ViewMode;
  sortMode: SortMode;
  showCardAccentStrip: boolean;
  // Basic download preferences
  downloadDir: string;
  autoOpenDownloadFolder: boolean;
  showDownloadToast: boolean;
  adBlockEnabled: boolean;
  // Phase 2 Supabase Feature Flags (always false in MVP — local-first)
  communityEnabled: boolean;
  messagingEnabled: boolean;
  cloudSyncEnabled: boolean;
}

export interface SavedTab {
  id: string;
  moduleId: string;
  title: string;
  url: string;
}

export interface AppConfig {
  schemaVersion: number;
  updatedAt: string;
  catalogOverrides: Record<string, CatalogItemOverride>;
  hiddenCategoryIds: string[] | null;
  categoryOrder: string[] | null;
  itemOrder: Record<string, string[]>;
  pinnedIds: string[] | null;
  recentIds: string[];
  usageCounts: Record<string, number>;
  customLinks: CustomLink[];
  lastOpenTabs: SavedTab[];
  preferences: UserPreferences;
  auth: AuthSettings;
}

export interface ResolvedModule {
  id: string;
  kind: "external-web" | "internal-app";
  title: string;
  shortTitle: string;
  description: string;
  url?: string;
  route?: string;
  categoryId: string;
  icon: string;
  layoutHint: LayoutHint;
  layoutMode: LayoutModeOverride;
  zoomFactor: number;
  hidden: boolean;
  homeHidden: boolean;
  pinned: boolean;
  isCustom: boolean;
  requiresExternalBrowser: boolean;
  openExternal: boolean;
  badge?: string;
  keywords: string[];
  featureFlag?: "communityEnabled" | "messagingEnabled";
}

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  path?: string;
  status: "started" | "finished" | "failed";
  sizeBytes?: number;
  updatedAt: string;
}

export interface OpenTab {
  id: string;
  moduleId: string;
  title: string;
  url: string;
  icon: string;
  layoutHint: LayoutHint;
  loading: boolean;
  evicted: boolean;
  zoom: number;
  isBrowser?: boolean;
}
