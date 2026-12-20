import {
  DEFAULT_CATEGORIES,
  DEFAULT_HIDDEN_CATEGORY_IDS,
  DEFAULT_MODULES,
  DEFAULT_PINNED_IDS,
} from "@/catalog/defaultCatalog";
import type {
  AppConfig,
  AuthSettings,
  CatalogCategory,
  ResolvedModule,
  SortMode,
  UserPreferences,
} from "@/catalog/types";
import { normalizeSearchText } from "@/lib/utils";

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "system",
  adaptiveLayout: true,
  restoreLastTabs: true,
  maxLiveViews: 6,
  closeToTray: false,
  defaultZoom: 0.9,
  compactRail: false,
  railExpanded: true,
  viewMode: "icons",
  sortMode: "manual",
  showCardAccentStrip: true,
  downloadDir: "",
  autoOpenDownloadFolder: false,
  showDownloadToast: true,
  adBlockEnabled: true,
  communityEnabled: false,
  messagingEnabled: false,
  cloudSyncEnabled: false,
};

export const DEFAULT_AUTH_SETTINGS: AuthSettings = {
  preferredMethod: "default",
  accountLabel: "",
  lastSignedInAt: {},
  autoDetectBanner: true,
};

export function createDefaultConfig(): AppConfig {
  return {
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    catalogOverrides: {},
    hiddenCategoryIds: null,
    categoryOrder: null,
    itemOrder: {},
    pinnedIds: null,
    recentIds: [],
    usageCounts: {},
    customLinks: [],
    lastOpenTabs: [],
    preferences: { ...DEFAULT_PREFERENCES },
    auth: { ...DEFAULT_AUTH_SETTINGS, lastSignedInAt: {} },
  };
}

export function getHiddenCategoryIds(config: AppConfig): string[] {
  return config.hiddenCategoryIds ?? DEFAULT_HIDDEN_CATEGORY_IDS;
}

export function getPinnedIds(config: AppConfig): string[] {
  return config.pinnedIds ?? DEFAULT_PINNED_IDS;
}

export function getOrderedCategories(config: AppConfig): Array<CatalogCategory & { hidden: boolean }> {
  const hiddenSet = new Set(getHiddenCategoryIds(config));
  const map = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
  const orderedIds: string[] = [];

  if (config.categoryOrder) {
    for (const id of config.categoryOrder) {
      if (map.has(id) && !orderedIds.includes(id)) {
        orderedIds.push(id);
      }
    }
  }
  for (const cat of DEFAULT_CATEGORIES) {
    if (!orderedIds.includes(cat.id)) {
      orderedIds.push(cat.id);
    }
  }

  return orderedIds.map((id) => ({
    ...map.get(id)!,
    hidden: hiddenSet.has(id),
  }));
}

export function resolveAllModules(config: AppConfig): ResolvedModule[] {
  const pinnedSet = new Set(getPinnedIds(config));
  const results: ResolvedModule[] = [];

  for (const mod of DEFAULT_MODULES) {
    if (mod.kind === "internal-app") {
      // Only include Phase 2 internal apps if their feature flag is enabled
      if (!config.preferences[mod.featureFlag]) continue;
      results.push({
        id: mod.id,
        kind: "internal-app",
        title: mod.title,
        shortTitle: mod.shortTitle ?? mod.title,
        description: mod.description,
        route: mod.route,
        categoryId: mod.categoryId,
        icon: mod.icon,
        layoutHint: "minimal",
        layoutMode: "auto",
        zoomFactor: 1,
        hidden: false,
        homeHidden: false,
        pinned: pinnedSet.has(mod.id),
        isCustom: false,
        requiresExternalBrowser: false,
        openExternal: false,
        keywords: mod.keywords ?? [],
        featureFlag: mod.featureFlag,
      });
      continue;
    }

    const ov = config.catalogOverrides[mod.id] ?? {};
    results.push({
      id: mod.id,
      kind: "external-web",
      title: ov.customTitle?.trim() || mod.title,
      shortTitle: ov.customTitle?.trim() || mod.shortTitle || mod.title,
      description: mod.description,
      url: ov.customUrl?.trim() || mod.url,
      categoryId: ov.customCategoryId || mod.categoryId,
      icon: mod.icon,
      layoutHint: mod.layoutHint,
      layoutMode: ov.layoutMode ?? "auto",
      zoomFactor: ov.zoomFactor ?? config.preferences.defaultZoom ?? 0.9,
      hidden: ov.hidden ?? !!mod.defaultHidden,
      homeHidden: ov.hidden ?? !!mod.defaultHomeHidden,
      pinned: pinnedSet.has(mod.id),
      isCustom: false,
      requiresExternalBrowser: !!mod.requiresExternalBrowser,
      openExternal: ov.openExternal ?? !!mod.requiresExternalBrowser,
      badge: mod.badge,
      keywords: mod.keywords ?? [],
    });
  }

  for (const link of config.customLinks) {
    const ov = config.catalogOverrides[link.id] ?? {};
    results.push({
      id: link.id,
      kind: "external-web",
      title: ov.customTitle?.trim() || link.title,
      shortTitle: ov.customTitle?.trim() || link.title,
      description: link.description?.trim() || "Liên kết cá nhân",
      url: link.url,
      categoryId: ov.customCategoryId || link.categoryId,
      icon: link.icon || "Globe",
      layoutHint: link.layoutHint || "top-nav",
      layoutMode: ov.layoutMode ?? "auto",
      zoomFactor: ov.zoomFactor ?? config.preferences.defaultZoom ?? 0.9,
      hidden: ov.hidden ?? false,
      homeHidden: ov.hidden ?? false,
      pinned: pinnedSet.has(link.id),
      isCustom: true,
      requiresExternalBrowser: false,
      openExternal: ov.openExternal ?? link.openExternal,
      badge: "Tự thêm",
      keywords: ["custom", "rieng", "ca nhan"],
    });
  }

  return results;
}

export function sortModulesForCategory(
  modules: ResolvedModule[],
  categoryId: string,
  config: AppConfig
): ResolvedModule[] {
  const inCat = modules.filter((m) => m.categoryId === categoryId);
  const order = config.itemOrder[categoryId];
  if (!order || order.length === 0) return inCat;
  const idxMap = new Map(order.map((id, i) => [id, i]));
  return [...inCat].sort((a, b) => {
    const ia = idxMap.has(a.id) ? idxMap.get(a.id)! : 9999;
    const ib = idxMap.has(b.id) ? idxMap.get(b.id)! : 9999;
    return ia - ib;
  });
}

export function filterModules(modules: ResolvedModule[], query: string): ResolvedModule[] {
  const q = normalizeSearchText(query);
  if (!q) return modules;
  const terms = q.split(/\s+/).filter(Boolean);
  return modules.filter((mod) => {
    const haystack = normalizeSearchText(
      [mod.title, mod.shortTitle, mod.description, mod.url ?? "", ...mod.keywords].join(" ")
    );
    return terms.every((t) => haystack.includes(t));
  });
}

export function sortModulesByMode(
  modules: ResolvedModule[],
  mode: SortMode,
  config: AppConfig
): ResolvedModule[] {
  if (mode === "name") {
    return [...modules].sort((a, b) => a.title.localeCompare(b.title, "vi"));
  }
  if (mode === "recent") {
    const idx = new Map(config.recentIds.map((id, i) => [id, i]));
    return [...modules].sort((a, b) => {
      const ia = idx.has(a.id) ? idx.get(a.id)! : 9999;
      const ib = idx.has(b.id) ? idx.get(b.id)! : 9999;
      if (ia !== ib) return ia - ib;
      return a.title.localeCompare(b.title, "vi");
    });
  }
  if (mode === "frequent") {
    const counts = config.usageCounts ?? {};
    return [...modules].sort((a, b) => {
      const diff = (counts[b.id] ?? 0) - (counts[a.id] ?? 0);
      if (diff !== 0) return diff;
      return a.title.localeCompare(b.title, "vi");
    });
  }
  return modules;
}

function normalizeMatchHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

function normalizeMatchPath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
}

/**
 * Matches a URL against embeddable web modules using normalized hostname
 * (ignoring leading `www.`) and longest matching path prefix.
 */
export function matchModuleForUrl(
  rawUrl: string,
  modules: ResolvedModule[]
): ResolvedModule | null {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return null;
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") return null;
  const targetHost = normalizeMatchHost(target.hostname);
  const targetPath = normalizeMatchPath(target.pathname);

  let best: ResolvedModule | null = null;
  let bestPathLen = -1;

  for (const mod of modules) {
    if (
      mod.kind !== "external-web" ||
      mod.openExternal ||
      mod.requiresExternalBrowser ||
      !mod.url
    ) {
      continue;
    }
    let modUrl: URL;
    try {
      modUrl = new URL(mod.url);
    } catch {
      continue;
    }
    if (normalizeMatchHost(modUrl.hostname) !== targetHost) continue;
    const modPath = normalizeMatchPath(modUrl.pathname);
    const matchesPath =
      modPath === "/" ||
      targetPath === modPath ||
      targetPath.startsWith(`${modPath}/`);
    if (!matchesPath) continue;
    const pathLen = modPath === "/" ? 0 : modPath.length;
    if (pathLen > bestPathLen) {
      best = mod;
      bestPathLen = pathLen;
    }
  }
  return best;
}

export function computeChromeInsets(opts: {
  isHomeOrInternal: boolean;
  zenMode: boolean;
  railCollapsed: boolean;
  railExpanded: boolean;
  drawerOpen: boolean;
  topAutoHidden: boolean;
  compactRail: boolean;
}): { left: number; top: number; right: number; bottom: number } {
  if (opts.isHomeOrInternal || opts.zenMode) {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  const railW = opts.railCollapsed
    ? 6
    : opts.railExpanded
      ? 216
      : opts.compactRail
        ? 62
        : 74;
  const topH = opts.topAutoHidden ? 6 : 40;
  const drawerW = opts.drawerOpen ? 284 : 0;
  return {
    left: railW + drawerW,
    top: topH,
    right: 0,
    bottom: 0,
  };
}
