import React from "react";
import { ArrowLeft, ExternalLink, Pencil, Pin, Plus, Search, X } from "lucide-react";
import { PortalContextMenu } from "@/components/PortalContextMenu";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
import { UnderlineTabBar } from "@/components/ui/tabs";
import {
  filterModules,
  getOrderedCategories,
  resolveAllModules,
  sortModulesForCategory,
} from "@/catalog/catalogUtils";
import type { ResolvedModule } from "@/catalog/types";
import { cn, getHostname } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

type ScopeTab = "all" | "pinned" | "running";

export function CatalogView() {
  const {
    config,
    tabs,
    activeTabId,
    previousRouteBeforeCatalog,
    setRoute,
    closeCatalog,
    openModule,
    activateTab,
    togglePin,
    openCustomLinkModal,
  } = useAppStore();

  const [query, setQuery] = React.useState("");
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>("all");
  const [scope, setScope] = React.useState<ScopeTab>("all");
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const categories = getOrderedCategories(config).filter((c) => !c.hidden);
  const visibleCatIds = new Set(categories.map((c) => c.id));
  const allVisible = resolveAllModules(config).filter(
    (m) => !m.hidden && visibleCatIds.has(m.categoryId)
  );
  const runningByModule = new Map(tabs.map((t) => [t.moduleId, t]));
  const pinnedCount = allVisible.filter((m) => m.pinned).length;
  const openCount = allVisible.filter((m) => runningByModule.has(m.id)).length;
  const returnTab =
    previousRouteBeforeCatalog === "tab" && activeTabId
      ? tabs.find((t) => t.id === activeTabId) ?? null
      : null;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        if (
          document.querySelector(
            "[data-radix-popper-content-wrapper], [role='menu'], [role='dialog'], [role='alertdialog']"
          )
        ) {
          return;
        }
        if (query.trim()) {
          setQuery("");
        } else {
          closeCatalog();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query, closeCatalog]);

  const applyFilters = (list: ResolvedModule[]): ResolvedModule[] => {
    let items = list;
    if (scope === "pinned") items = items.filter((m) => m.pinned);
    else if (scope === "running") items = items.filter((m) => runningByModule.has(m.id));
    return filterModules(items, query);
  };

  const filteredAll = applyFilters(allVisible);

  const visibleSections = categories
    .filter((cat) => selectedCategoryId === "all" || cat.id === selectedCategoryId)
    .map((cat) => ({
      cat,
      items: sortModulesForCategory(filteredAll, cat.id, config),
    }))
    .filter((sec) => sec.items.length > 0);

  const totalMatches = visibleSections.reduce((sum, sec) => sum + sec.items.length, 0);

  return (
    <div className="h-full overflow-y-auto custom-scrollbar animate-in fade-in-0 duration-150">
      <div className="mx-auto max-w-[1120px] px-7 pb-12 pt-5 space-y-5">
        <PageHeroHeader
          title="Ngăn danh mục UEH"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Ngăn danh mục" },
          ]}
          onHomeClick={() => setRoute("home")}
        >
          <div className="flex flex-wrap items-center gap-2">
            {returnTab && (
              <Button
                variant="outline"
                size="sm"
                onClick={closeCatalog}
                title="Quay lại tab đang mở (Esc)"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại {returnTab.title}</span>
              </Button>
            )}

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Lọc nhanh ${allVisible.length} cổng...`}
                data-search-input="true"
                className="flex h-8 w-full rounded-md border border-input bg-surface pl-8 pr-14 text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/25 transition-colors"
              />
              {!query && (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center font-mono text-[10.5px] font-medium text-muted-foreground">
                  Ctrl F
                </kbd>
              )}
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <Button size="sm" onClick={() => openCustomLinkModal(null)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm liên kết</span>
            </Button>
          </div>
        </PageHeroHeader>

        {/* Sticky translucent scroll-edge underline tabs & scope toggles */}
        <div className="scroll-edge-bar -mx-7 px-7 pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4">
          <UnderlineTabBar
            value={selectedCategoryId}
            layoutId="catalog-cat-underline"
            ariaLabel="Lọc theo nhóm danh mục"
            onChange={setSelectedCategoryId}
            className="flex-1"
            items={[
              { id: "all", label: "Tất cả" },
              ...categories.map((cat) => ({ id: cat.id, label: cat.shortTitle })),
            ]}
          />

          <div className="flex items-center gap-4 pb-2 md:pb-2.5 text-[12px] shrink-0">
            {(
              [
                { id: "all", label: `Tất cả (${allVisible.length})` },
                { id: "pinned", label: `Đã ghim (${pinnedCount})` },
                { id: "running", label: `Đang mở (${openCount})` },
              ] as Array<{ id: ScopeTab; label: string }>
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={cn(
                  "rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
                  scope === s.id
                    ? "font-semibold text-primary-text"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {totalMatches === 0 ? (
          <EmptyState
            icon={
              <img
                src="/zeen-icons/zeen-glasses.png"
                alt=""
                aria-hidden="true"
                draggable={false}
                className="h-[88px] w-[88px] object-contain select-none pointer-events-none"
              />
            }
            title="Không tìm thấy cổng nào phù hợp"
            description="Thử đổi từ khóa lọc hoặc bỏ giới hạn danh mục."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setSelectedCategoryId("all");
                  setScope("all");
                }}
              >
                Xem tất cả cổng
              </Button>
            }
          />
        ) : (
          <div className="space-y-6">
            {visibleSections.map(({ cat, items }, idx) => (
              <section key={cat.id} className="space-y-2.5">
                {/* Tier 1 — Calm sentence-case section heading */}
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
                  <h2 className="flex items-baseline gap-2 font-sans text-[14.5px] font-bold tracking-[0.025em] text-ueh-gold-text">
                    <span className="font-mono tabular-nums text-[12px] font-bold">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="uppercase">{cat.title}</span>
                    <span className="text-[12px] font-normal tracking-normal text-muted-foreground">
                      · {items.length} cổng
                    </span>
                  </h2>
                  <p className="hidden lg:block text-[12px] text-muted-foreground">
                    {cat.description}
                  </p>
                </div>

                {/* Tier 2 — Airy 3-column portal grid inside one calm surface (zero spreadsheet borders) */}
                <div className="rounded-lg border border-border bg-card shadow-card dark:shadow-card-dark p-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1">
                    {items.map((mod) => {
                      const openTab = runningByModule.get(mod.id);
                      const customItem = mod.isCustom
                        ? config.customLinks.find((c) => c.id === mod.id)
                        : undefined;
                      return (
                        <PortalContextMenu key={mod.id} mod={mod}>
                          <div className="group relative rounded-md hover:bg-surface-recessed transition-colors duration-150">
                            <button
                              type="button"
                              onClick={() =>
                                openTab ? void activateTab(openTab.id) : void openModule(mod)
                              }
                              className={cn(
                                "w-full flex items-start gap-3 rounded-md pl-3 py-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                customItem ? "pr-16" : "pr-9"
                              )}
                            >
                              <PortalIcon
                                name={mod.icon}
                                className="mt-0.5 h-6 w-6 shrink-0"
                              />
                              <span className="block min-w-0 flex-1 space-y-0.5">
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span className="truncate text-[13px] font-semibold text-foreground group-hover:text-primary-text transition-colors">
                                    {mod.title}
                                  </span>
                                  {openTab && (
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full bg-success"
                                      title="Đang mở"
                                    />
                                  )}
                                  {mod.requiresExternalBrowser && (
                                    <ExternalLink
                                      className="h-3 w-3 shrink-0 text-muted-foreground"
                                      aria-label="Mở bằng trình duyệt / SEB ngoài"
                                    />
                                  )}
                                </span>

                                <span className="block truncate text-[12px] text-muted-foreground leading-snug">
                                  {mod.description}
                                </span>

                                <span
                                  className={cn(
                                    "block text-[11px] font-mono truncate",
                                    openTab ? "text-primary-text font-medium" : "text-muted-foreground"
                                  )}
                                >
                                  {openTab
                                    ? "Đang mở · bấm để chuyển tab"
                                    : mod.requiresExternalBrowser
                                      ? `Mở ngoài · ${mod.url ? getHostname(mod.url) : ""}`
                                      : mod.url
                                        ? getHostname(mod.url)
                                        : ""}
                                </span>
                              </span>
                            </button>

                            <div className="absolute right-2 top-2 flex items-center gap-0.5">
                              {customItem && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openCustomLinkModal(customItem);
                                  }}
                                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all cursor-pointer"
                                  title="Sửa liên kết riêng"
                                  aria-label={`Sửa ${mod.title}`}
                                >
                                  <Pencil className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePin(mod.id);
                                }}
                                className={cn(
                                  "flex h-6 w-6 items-center justify-center rounded-md focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all cursor-pointer",
                                  mod.pinned
                                    ? "text-ueh-gold-text opacity-100"
                                    : "text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-ueh-gold-text"
                                )}
                                title={mod.pinned ? "Bỏ ghim khỏi thanh trái" : "Ghim lên thanh trái"}
                                aria-label={mod.pinned ? `Bỏ ghim ${mod.title}` : `Ghim ${mod.title}`}
                              >
                                <Pin className={cn("h-3 w-3", mod.pinned && "fill-current")} />
                              </button>
                            </div>
                          </div>
                        </PortalContextMenu>
                      );
                    })}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
