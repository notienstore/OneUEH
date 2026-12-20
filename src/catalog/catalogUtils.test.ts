import { describe, expect, it } from "vitest";
import {
  computeChromeInsets,
  createDefaultConfig,
  filterModules,
  getHiddenCategoryIds,
  getOrderedCategories,
  getPinnedIds,
  matchModuleForUrl,
  resolveAllModules,
  sortModulesByMode,
} from "./catalogUtils";
import { extractDroppedUrl, isValidHttpUrl, normalizeSearchText, normalizeUrl, resolveOmniboxInput } from "@/lib/utils";

describe("catalogUtils", () => {
  it("hides expected secondary categories by default", () => {
    const cfg = createDefaultConfig();
    const hidden = getHiddenCategoryIds(cfg);
    expect(hidden).toContain("postgrad");
    expect(hidden).toContain("admissions");
    expect(hidden).toContain("colleges");
    expect(hidden).toContain("alumni");
    expect(hidden).not.toContain("study");
    expect(hidden).not.toContain("account");
  });

  it("pins Gmail and Microsoft Teams alongside core UEH portals by default", () => {
    const cfg = createDefaultConfig();
    const pinned = getPinnedIds(cfg);
    expect(pinned).toContain("student");
    expect(pinned).toContain("lms");
    expect(pinned).toContain("drs");
    expect(pinned).toContain("dsa");
    expect(pinned).toContain("youth");
    expect(pinned).toContain("gmail");
    expect(pinned).toContain("teams");
  });

  it("keeps Phase 2 Supabase internal apps hidden while feature flags are false", () => {
    const cfg = createDefaultConfig();
    const mods = resolveAllModules(cfg);
    expect(mods.some((m) => m.id === "community")).toBe(false);
    expect(mods.some((m) => m.id === "messages")).toBe(false);
  });

  it("filters portals accurately without Vietnamese diacritics", () => {
    const cfg = createDefaultConfig();
    const mods = resolveAllModules(cfg);
    expect(filterModules(mods, "hoc bong").some((m) => m.id === "dsa-hoc-bong")).toBe(true);
    expect(filterModules(mods, "dkhp").some((m) => m.id === "student")).toBe(true);
    expect(filterModules(mods, "ktx").some((m) => m.id === "kytucxa")).toBe(true);
    expect(normalizeSearchText("Điểm rèn luyện")).toBe("diem ren luyen");
  });

  it("reorders categories safely and keeps any newly added default categories", () => {
    const cfg = createDefaultConfig();
    cfg.categoryOrder = ["campus", "study"];
    const ordered = getOrderedCategories(cfg);
    expect(ordered[0].id).toBe("campus");
    expect(ordered[1].id).toBe("study");
    expect(ordered.length).toBeGreaterThan(2);
  });

  it("computes adaptive webview insets cleanly", () => {
    expect(
      computeChromeInsets({
        isHomeOrInternal: true,
        zenMode: false,
        railCollapsed: false,
        railExpanded: false,
        drawerOpen: false,
        topAutoHidden: false,
        compactRail: false,
      })
    ).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });

    expect(
      computeChromeInsets({
        isHomeOrInternal: false,
        zenMode: false,
        railCollapsed: true,
        railExpanded: false,
        drawerOpen: false,
        topAutoHidden: false,
        compactRail: false,
      })
    ).toEqual({ left: 6, top: 40, right: 0, bottom: 0 });

    expect(
      computeChromeInsets({
        isHomeOrInternal: false,
        zenMode: false,
        railCollapsed: false,
        railExpanded: false,
        drawerOpen: true,
        topAutoHidden: false,
        compactRail: false,
      })
    ).toEqual({ left: 358, top: 40, right: 0, bottom: 0 });

    expect(
      computeChromeInsets({
        isHomeOrInternal: false,
        zenMode: false,
        railCollapsed: false,
        railExpanded: true,
        drawerOpen: false,
        topAutoHidden: false,
        compactRail: false,
      })
    ).toEqual({ left: 216, top: 40, right: 0, bottom: 0 });
  });

  it("sorts modules by name, recent, and frequent usage", () => {
    const cfg = createDefaultConfig();
    cfg.recentIds = ["drs", "lms"];
    cfg.usageCounts = { youth: 9, student: 4 };
    const mods = resolveAllModules(cfg).filter((m) =>
      ["student", "lms", "drs", "youth"].includes(m.id)
    );
    expect(sortModulesByMode(mods, "recent", cfg)[0].id).toBe("drs");
    expect(sortModulesByMode(mods, "frequent", cfg)[0].id).toBe("youth");
    expect(sortModulesByMode(mods, "frequent", cfg)[1].id).toBe("student");
    const byName = sortModulesByMode(mods, "name", cfg);
    expect(byName.map((m) => m.title)).toEqual(
      [...byName.map((m) => m.title)].sort((a, b) => a.localeCompare(b, "vi"))
    );
  });
});

describe("URL guards", () => {
  it("accepts http/https and rejects dangerous schemes", () => {
    expect(isValidHttpUrl("https://student.ueh.edu.vn")).toBe(true);
    expect(isValidHttpUrl("http://example.com")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpUrl("file:///C:/Windows")).toBe(false);
    expect(isValidHttpUrl(normalizeUrl("javascript:alert(1)"))).toBe(false);
    expect(normalizeUrl("student.ueh.edu.vn")).toBe("https://student.ueh.edu.vn");
  });

  it("resolves omnibox domains, localhost, searches, and blocks unsafe schemes", () => {
    expect(resolveOmniboxInput("youtube.com")).toBe("https://youtube.com");
    expect(resolveOmniboxInput("https://scholar.google.com")).toBe("https://scholar.google.com");
    expect(resolveOmniboxInput("localhost:3000")).toBe("http://localhost:3000");
    expect(resolveOmniboxInput("lich thi ueh")).toBe(
      "https://www.google.com/search?q=lich%20thi%20ueh"
    );
    expect(resolveOmniboxInput("javascript:alert(1)")).toBeNull();
    expect(resolveOmniboxInput("file:///C:/Windows")).toBeNull();
    expect(resolveOmniboxInput("   ")).toBeNull();
  });

  it("curates Home (/) to essential action portals while keeping informational portals in catalog", () => {
    const cfg = createDefaultConfig();
    const mods = resolveAllModules(cfg);
    const byId = new Map(mods.map((m) => [m.id, m]));
    expect(byId.get("student")?.homeHidden).toBe(false);
    expect(byId.get("lms")?.homeHidden).toBe(false);
    expect(byId.get("advisor")?.homeHidden).toBe(false);
    expect(byId.get("internship")?.homeHidden).toBe(false);
    expect(byId.get("global")?.homeHidden).toBe(true);
    expect(byId.get("daotao")?.homeHidden).toBe(true);
    expect(byId.get("global")?.hidden).toBe(false); // still visible in Ngăn danh mục!
    expect(byId.get("daotao")?.hidden).toBe(false);
  });

  it("matches URLs by normalized hostname and longest path prefix", () => {
    const cfg = createDefaultConfig();
    const mods = resolveAllModules(cfg);
    expect(matchModuleForUrl("https://drs.ueh.edu.vn/lich-su", mods)?.id).toBe("drs");
    expect(matchModuleForUrl("https://www.drs.ueh.edu.vn/", mods)?.id).toBe("drs");
    expect(matchModuleForUrl("https://dsa.ueh.edu.vn/hoc-bong/2026", mods)?.id).toBe("dsa-hoc-bong");
    expect(matchModuleForUrl("https://dsa.ueh.edu.vn/tin-tuc", mods)?.id).toBe("dsa");
    expect(matchModuleForUrl("https://dsa.ueh.edu.vn/hoc-bong-2", mods)?.id).toBe("dsa");
    expect(matchModuleForUrl("https://ueh.edu.vn/college/cob/about", mods)?.id).toBe("cob");
    expect(matchModuleForUrl("https://www.ueh.edu.vn/khoa-hoc/bai-viet", mods)?.id).toBe("ueh-research");
    expect(matchModuleForUrl("https://www.google.com/search?q=ueh", mods)).toBeNull();
  });

  it("extracts safe http(s) URLs from HTML5 DataTransfer payloads", () => {
    const dt = (map: Record<string, string>) => ({
      getData: (type: string) => map[type] ?? "",
    });
    expect(
      extractDroppedUrl(
        dt({
          "text/uri-list": "# comment line\r\nhttps://lms.ueh.edu.vn/my/\r\nhttps://example.com",
        })
      )
    ).toEqual({ url: "https://lms.ueh.edu.vn/my/", rejectedUnsafe: false });
    expect(extractDroppedUrl(dt({ "text/plain": "https://example.com/path" }))).toEqual({
      url: "https://example.com/path",
      rejectedUnsafe: false,
    });
    expect(extractDroppedUrl(dt({ "text/plain": "ueh.edu.vn" }))).toEqual({
      url: "https://ueh.edu.vn",
      rejectedUnsafe: false,
    });
    expect(extractDroppedUrl(dt({ "text/plain": "hello world" }))).toEqual({
      url: null,
      rejectedUnsafe: false,
    });
    expect(extractDroppedUrl(dt({ "text/uri-list": "javascript:alert(1)" }))).toEqual({
      url: null,
      rejectedUnsafe: true,
    });
    expect(extractDroppedUrl(dt({ "text/plain": "file:///C:/Windows" }))).toEqual({
      url: null,
      rejectedUnsafe: true,
    });
  });
});
