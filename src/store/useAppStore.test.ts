import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultConfig, resolveAllModules } from "@/catalog/catalogUtils";

vi.mock("@/lib/tauriApi", () => ({
  ipcActivateTab: vi.fn().mockResolvedValue(undefined),
  ipcCheckAuthSessions: vi.fn().mockResolvedValue({
    ueh: false,
    google: false,
    microsoft: false,
    liveTabChecked: false,
    checkedAt: "2026-12-20T00:00:00.000Z",
  }),
  ipcClearWebviewData: vi.fn().mockResolvedValue(undefined),
  ipcCloseTab: vi.fn().mockResolvedValue(undefined),
  ipcLoadConfig: vi.fn().mockResolvedValue(null),
  ipcOpenExternal: vi.fn().mockResolvedValue(undefined),
  ipcOpenTab: vi.fn().mockResolvedValue(undefined),
  ipcResetConfig: vi.fn().mockResolvedValue(createDefaultConfig()),
  ipcSaveConfig: vi.fn().mockResolvedValue(undefined),
  ipcSetOverlayHidden: vi.fn().mockResolvedValue(undefined),
  ipcTabBack: vi.fn().mockResolvedValue(undefined),
  ipcTabForward: vi.fn().mockResolvedValue(undefined),
  ipcTabNavigate: vi.fn().mockResolvedValue(true),
  ipcTabReload: vi.fn().mockResolvedValue(undefined),
  ipcTabSetZoom: vi.fn().mockResolvedValue(undefined),
  ipcUpdateLayoutInsets: vi.fn().mockResolvedValue(undefined),
  resetChromeIpcCache: vi.fn(),
}));

import { ipcCloseTab, ipcTabNavigate } from "@/lib/tauriApi";
import { useAppStore } from "@/store/useAppStore";

describe("useAppStore tab navigation & module detachment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    });
    useAppStore.setState({
      initialized: true,
      config: createDefaultConfig(),
      route: "home",
      tabs: [],
      activeTabId: null,
      drawerOpen: false,
      commandOpen: false,
      zenMode: false,
      railCollapsed: false,
      topAutoHidden: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("detaches a catalog tab to a free browser tab on external URL and reopens DRS without ID collision", async () => {
    const mods = resolveAllModules(useAppStore.getState().config);
    const drs = mods.find((m) => m.id === "drs")!;

    await useAppStore.getState().openModule(drs);
    expect(useAppStore.getState().tabs).toHaveLength(1);
    expect(useAppStore.getState().tabs[0]).toMatchObject({
      id: "drs",
      moduleId: "drs",
      title: drs.shortTitle,
    });

    // User double-clicks DRS tab and navigates to an external site
    await useAppStore.getState().navigateTab("drs", "https://example.com/news");
    const detached = useAppStore.getState().tabs[0];
    expect(detached).toMatchObject({
      id: "drs",
      moduleId: "browser",
      url: "https://example.com/news",
      title: "example.com",
      icon: "Globe",
      isBrowser: true,
    });

    // Page title event now updates the detached tab title
    useAppStore.getState().applyTabMeta({
      tabId: "drs",
      title: "Example News",
      loading: false,
    });
    expect(useAppStore.getState().tabs[0].title).toBe("Example News");

    // Clicking DRS in the left rail opens a brand-new DRS tab without colliding or hijacking
    await useAppStore.getState().openModule(drs);
    const tabs = useAppStore.getState().tabs;
    expect(tabs).toHaveLength(2);
    expect(tabs[0].url).toBe("https://example.com/news");
    expect(tabs[0].moduleId).toBe("browser");
    expect(tabs[1].moduleId).toBe("drs");
    expect(tabs[1].url).toBe(drs.url);
    expect(tabs[1].title).toBe(drs.shortTitle);
    expect(tabs[1].id).not.toBe(tabs[0].id);
  });

  it("keeps module binding when navigating within the same catalog host", async () => {
    const mods = resolveAllModules(useAppStore.getState().config);
    const drs = mods.find((m) => m.id === "drs")!;

    await useAppStore.getState().openModule(drs);
    await useAppStore.getState().navigateTab("drs", "https://drs.ueh.edu.vn/lich-su");
    const tab = useAppStore.getState().tabs[0];
    expect(tab.moduleId).toBe("drs");
    expect(tab.title).toBe(drs.shortTitle);
    expect(tab.isBrowser).toBe(false);

    // Document title should NOT overwrite catalog tab shortTitle
    useAppStore.getState().applyTabMeta({
      tabId: "drs",
      title: "Very Long Portal Page Title",
      loading: false,
    });
    expect(useAppStore.getState().tabs[0].title).toBe(drs.shortTitle);
  });

  it("rebinds to another catalog module when not already open, or detaches when already open", async () => {
    const mods = resolveAllModules(useAppStore.getState().config);
    const drs = mods.find((m) => m.id === "drs")!;
    const lms = mods.find((m) => m.id === "lms")!;

    await useAppStore.getState().openModule(drs);
    await useAppStore.getState().navigateTab("drs", lms.url!);
    expect(useAppStore.getState().tabs[0]).toMatchObject({
      id: "drs",
      moduleId: "lms",
      title: lms.shortTitle,
      icon: lms.icon,
      isBrowser: false,
    });

    // Open DRS in a second tab, then navigate it to LMS (already open) -> detaches to browser
    await useAppStore.getState().openModule(drs);
    const secondId = useAppStore.getState().tabs[1].id;
    await useAppStore.getState().navigateTab(secondId, lms.url!);
    expect(useAppStore.getState().tabs[1]).toMatchObject({
      id: secondId,
      moduleId: "browser",
      isBrowser: true,
      icon: "Globe",
    });
  });

  it("skips redundant navigation when URL is unchanged", async () => {
    const mods = resolveAllModules(useAppStore.getState().config);
    const drs = mods.find((m) => m.id === "drs")!;

    await useAppStore.getState().openModule(drs);
    vi.clearAllMocks();
    await useAppStore.getState().navigateTab("drs", drs.url!);
    expect(ipcTabNavigate).not.toHaveBeenCalled();
  });

  it("closes matching custom link tab by its actual tab id when deleted", async () => {
    const store = useAppStore.getState();
    store.addCustomLink({
      title: "My Club",
      url: "https://club.example.com",
      categoryId: "study",
      icon: "Link2",
      layoutHint: "top-nav",
      openExternal: false,
    });
    const customLink = useAppStore.getState().config.customLinks[0];
    const mod = resolveAllModules(useAppStore.getState().config).find(
      (m) => m.id === customLink.id
    )!;

    // Simulate a reopened custom link tab whose id carries a timestamp suffix
    useAppStore.setState({
      tabs: [
        {
          id: `${mod.id}-reopened`,
          moduleId: mod.id,
          title: mod.shortTitle,
          url: mod.url!,
          icon: mod.icon,
          layoutHint: mod.layoutHint,
          loading: false,
          evicted: false,
          zoom: 1,
        },
      ],
    });
    useAppStore.getState().deleteCustomLink(customLink.id);
    await Promise.resolve();
    expect(ipcCloseTab).toHaveBeenCalledWith(`${mod.id}-reopened`);
  });

  it("opens dropped/external URLs in a new tab and preserves deep module links", async () => {
    await useAppStore.getState().openUrlInNewTab("https://example.com/doc");
    expect(useAppStore.getState().tabs).toHaveLength(1);
    expect(useAppStore.getState().tabs[0]).toMatchObject({
      moduleId: "browser",
      url: "https://example.com/doc",
      title: "example.com",
      isBrowser: true,
      zoom: 0.9,
    });

    // Deep link to a catalog portal not yet open -> binds to module while keeping exact deep URL
    await useAppStore.getState().openUrlInNewTab("https://lms.ueh.edu.vn/mod/assign/view.php?id=99");
    expect(useAppStore.getState().tabs).toHaveLength(2);
    expect(useAppStore.getState().tabs[1]).toMatchObject({
      id: "lms",
      moduleId: "lms",
      url: "https://lms.ueh.edu.vn/mod/assign/view.php?id=99",
      title: "LMS",
      isBrowser: false,
    });

    // Second deep link to an already-open catalog module -> opens as a separate free browser tab
    await useAppStore.getState().openUrlInNewTab("https://lms.ueh.edu.vn/my/");
    expect(useAppStore.getState().tabs).toHaveLength(3);
    expect(useAppStore.getState().tabs[2]).toMatchObject({
      moduleId: "browser",
      url: "https://lms.ueh.edu.vn/my/",
      title: "lms.ueh.edu.vn",
      isBrowser: true,
    });

    // Unsafe URL is rejected without adding a tab
    await useAppStore.getState().openUrlInNewTab("javascript:alert(1)");
    expect(useAppStore.getState().tabs).toHaveLength(3);
  });
});
