import React from "react";
import { ExternalLink, Pin, Plus, Search, X } from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import { Input } from "@/components/ui/input";
import {
  filterModules,
  getOrderedCategories,
  resolveAllModules,
  sortModulesForCategory,
} from "@/catalog/catalogUtils";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

export function CategoryDrawer() {
  const {
    config,
    drawerOpen,
    zenMode,
    setDrawerOpen,
    openModule,
    togglePin,
    openCustomLinkModal,
  } = useAppStore();
  const [query, setQuery] = React.useState("");

  if (!drawerOpen || zenMode) return null;

  const categories = getOrderedCategories(config).filter((c) => !c.hidden);
  const visibleCatIds = new Set(categories.map((c) => c.id));
  const allVisible = resolveAllModules(config).filter(
    (m) => !m.hidden && visibleCatIds.has(m.categoryId)
  );
  const filtered = filterModules(allVisible, query);

  return (
    <aside
      className="w-[284px] shrink-0 h-full border-r border-border bg-surface flex flex-col z-20 animate-slide-in-left"
      aria-label="Danh mục cổng thông tin UEH"
    >
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-border/70">
        <div>
          <h2 className="font-heading text-sm font-bold text-foreground">Danh mục UEH</h2>
          <p className="text-[11px] text-muted-foreground">
            {allVisible.length} cổng đang hiển thị
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5 dark:hover:bg-white/10 hover:text-foreground transition-colors cursor-pointer"
          aria-label="Đóng ngăn danh mục"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3 border-b border-border/50">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Lọc nhanh..."
            className="h-9 pl-9 pr-3 text-xs rounded-xl"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-4">
        {categories.map((cat) => {
          const items = sortModulesForCategory(filtered, cat.id, config);
          if (items.length === 0) return null;
          return (
            <div key={cat.id} className="space-y-1">
              <div className="px-2 py-1 flex items-center gap-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.accentHex }}
                />
                <span className="truncate">{cat.shortTitle}</span>
              </div>
              {items.map((mod) => (
                <div
                  key={mod.id}
                  onClick={() => void openModule(mod)}
                  title={mod.title}
                  className="group flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 hover:bg-surface-recessed transition-colors cursor-pointer"
                >
                  <PortalIcon name={mod.icon} className="h-[18px] w-[18px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-[12.5px] font-medium text-foreground truncate group-hover:text-primary transition-colors">
                        {mod.title}
                      </span>
                      {mod.requiresExternalBrowser && (
                        <ExternalLink className="h-3 w-3 text-ueh-orange-text shrink-0" />
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePin(mod.id);
                    }}
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] transition-all cursor-pointer",
                      mod.pinned
                        ? "text-ueh-orange opacity-100"
                        : "text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-ueh-orange"
                    )}
                    title={mod.pinned ? "Bỏ ghim" : "Ghim lên thanh bên"}
                    aria-label={mod.pinned ? `Bỏ ghim ${mod.title}` : `Ghim ${mod.title}`}
                  >
                    <Pin className={cn("h-3 w-3", mod.pinned && "fill-current")} />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-border/70">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            openCustomLinkModal(null);
          }}
          className="flex w-full h-9 items-center justify-center gap-1.5 rounded-[10px] bg-primary-soft text-primary text-xs font-semibold hover:bg-primary/15 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Thêm liên kết riêng
        </button>
      </div>
    </aside>
  );
}
