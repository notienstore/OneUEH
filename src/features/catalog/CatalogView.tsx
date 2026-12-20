import React from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ExternalLink, Pencil, Pin, Plus, Search, X } from "lucide-react";
import { PortalContextMenu } from "@/components/PortalContextMenu";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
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
      <div className="mx-auto max-w-[1160px] px-7 pb-12 pt-4 space-y-5">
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
                className="flex h-8 w-full rounded-sm border border-border bg-surface pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground/75 focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring transition-colors"
              />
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

        {/* Underline category tabs & scope toggles — stacks cleanly on narrow viewports */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-4 border-b border-border">
          <nav
            className="flex items-center gap-5 min-w-0 flex-1 overflow-x-auto scrollbar-hide"
            aria-label="Lọc theo nhóm danh mục"
          >
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={cn(
                "relative whitespace-nowrap pb-2.5 text-[12.5px] font-medium rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
                selectedCategoryId === "all"
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Tất cả
              {selectedCategoryId === "all" && (
                <motion.span
                  layoutId="catalog-cat-underline"
                  transition={{ duration: 0.16, ease: "easeOut" }}
                  className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary"
                />
              )}
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={cn(
                    "relative whitespace-nowrap pb-2.5 text-[12.5px] font-medium rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
                    active
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {cat.shortTitle}
                  {active && (
                    <motion.span
                      layoutId="catalog-cat-underline"
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary"
                    />
                  )}
                </button>
              );
            })}
          </nav>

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
                    ? "font-semibold text-primary"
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
            icon={<Search className="h-7 w-7" />}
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
              <section key={cat.id} className="space-y-2">
                {/* Tier 1 — UEH Orange brand token category heading */}
                <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
                  <h2 className="flex items-baseline gap-2.5 font-sans text-[15.5px] font-bold uppercase tracking-tight text-ueh-orange-text">
                    <span className="font-mono text-[13px] text-ueh-orange-text">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{cat.title}</span>
                    <span className="font-mono text-[11px] font-normal lowercase text-muted-foreground">
                      · {items.length} cổng
                    </span>
                  </h2>
                  <p className="hidden lg:block text-[11.5px] text-muted-foreground">
                    {cat.description}
                  </p>
                </div>

                {/* Tier 2 — Unified hairline 3-column directory grid */}
                <div className="rounded-[12px] border border-border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.07),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.05)] overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 -mr-px -mb-px">
                    {items.map((mod) => {
                      const openTab = runningByModule.get(mod.id);
                      const customItem = mod.isCustom
                        ? config.customLinks.find((c) => c.id === mod.id)
                        : undefined;
                      return (
                        <PortalContextMenu key={mod.id} mod={mod}>
                          <div
                            role="button"
                          tabIndex={0}
                          onClick={() =>
                            openTab ? void activateTab(openTab.id) : void openModule(mod)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              if (openTab) void activateTab(openTab.id);
                              else void openModule(mod);
                            }
                          }}
                          className="group flex items-start gap-3 border-r border-b border-border-soft px-4 py-3.5 text-left hover:bg-surface-recessed hover:shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.28)] transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:bg-surface-hover"
                        >
                          <PortalIcon
                            name={mod.icon}
                            className="mt-0.5 h-6 w-6 shrink-0 transition-transform duration-150 group-hover:scale-105"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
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
                                    className="h-3 w-3 shrink-0 text-ueh-orange-text"
                                    aria-label="Mở bằng trình duyệt / SEB ngoài"
                                  />
                                )}
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0">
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
                                      ? "text-ueh-orange opacity-100"
                                      : "text-muted-foreground/55 opacity-0 group-hover:opacity-100 hover:text-ueh-orange"
                                  )}
                                  title={mod.pinned ? "Bỏ ghim khỏi thanh trái" : "Ghim lên thanh trái"}
                                  aria-label={mod.pinned ? `Bỏ ghim ${mod.title}` : `Ghim ${mod.title}`}
                                >
                                  <Pin className={cn("h-3 w-3", mod.pinned && "fill-current")} />
                                </button>
                              </div>
                            </div>

                            <p className="text-[11.5px] text-muted-foreground line-clamp-1 leading-snug">
                              {mod.description}
                            </p>

                            <p
                              className={cn(
                                "text-[10.5px] font-mono truncate",
                                openTab ? "text-primary font-medium" : "text-muted-foreground/75"
                              )}
                            >
                              {openTab
                                ? "Đang mở · bấm để chuyển tab"
                                : mod.requiresExternalBrowser
                                  ? `Mở ngoài · ${mod.url ? getHostname(mod.url) : ""}`
                                  : mod.url
                                    ? getHostname(mod.url)
                                    : ""}
                            </p>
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
