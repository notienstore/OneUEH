import React from "react";
import { Command } from "cmdk";
import { Download, ExternalLink, Globe, Home, LayoutGrid, LogIn, Moon, Plus, Search, Settings, SlidersHorizontal, Star, Sun } from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import { Kbd } from "@/components/ui/kbd";
import { getOrderedCategories, resolveAllModules } from "@/catalog/catalogUtils";
import { cn, getHostname, normalizeSearchText } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

export function CommandPalette() {
  const {
    config,
    commandOpen,
    setCommandOpen,
    openModule,
    openNewBrowserTab,
    setRoute,
    openCustomLinkModal,
    updatePreferences,
  } = useAppStore();
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    if (!commandOpen) setSearch("");
  }, [commandOpen]);

  React.useEffect(() => {
    if (!commandOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandOpen, setCommandOpen]);

  if (!commandOpen) return null;

  const allModules = resolveAllModules(config);
  const categories = getOrderedCategories(config);
  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--scrim)] backdrop-blur-[2px] pt-[11vh] px-4 animate-in fade-in-0 duration-150"
      onClick={() => setCommandOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm nhanh cổng thông tin UEH"
    >
      <div
        className="w-full max-w-xl rounded-xl border border-border bg-popover shadow-modal dark:ring-1 dark:ring-inset dark:ring-white/[0.06] overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <Command
          label="Tìm nhanh OneUEH"
          filter={(value, query) => {
            const nv = normalizeSearchText(value);
            const nq = normalizeSearchText(query);
            if (!nq) return 1;
            const terms = nq.split(/\s+/).filter(Boolean);
            return terms.every((t) => nv.includes(t)) ? 1 : 0;
          }}
        >
          <div className="flex items-center gap-3 border-b border-border px-4">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <Command.Input
              autoFocus
              value={search}
              onValueChange={setSearch}
              placeholder="Gõ tên trang, viết tắt (DKHP, DRS, LMS, học bổng, KTX...)"
              className="flex h-12 w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
            <Kbd className="shrink-0">Esc</Kbd>
          </div>

          <Command.List className="max-h-[420px] overflow-y-auto custom-scrollbar p-2">
            <Command.Empty className="py-10 text-center text-sm text-muted-foreground">
              Không tìm thấy cổng nào khớp với &ldquo;{search}&rdquo;.
            </Command.Empty>

            <Command.Group
              heading="Điều hướng nhanh"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              <Command.Item
                value="Trang chủ danh mục home"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("home");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Home className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Trang chủ danh mục</span>
              </Command.Item>
              <Command.Item
                value="Ngăn danh mục UEH tat ca cong thong tin catalog"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("catalog");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <LayoutGrid className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Ngăn danh mục UEH</span>
              </Command.Item>
              <Command.Item
                value="Mở tab trình duyệt mới new tab browser google web"
                onSelect={() => {
                  setCommandOpen(false);
                  void openNewBrowserTab();
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Mở tab trình duyệt mới (tự nhập web / tìm kiếm)</span>
              </Command.Item>
              <Command.Item
                value="Trung tâm đăng nhập UEH login sso microsoft teams loginst"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("login");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <LogIn className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Trung tâm Đăng nhập UEH (SSO / Teams)</span>
              </Command.Item>
              <Command.Item
                value="Cá nhân hóa ghim ẩn hiện sắp xếp customize"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("personalize");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <SlidersHorizontal className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Cá nhân hóa không gian</span>
              </Command.Item>
              <Command.Item
                value="Thêm liên kết riêng custom link"
                onSelect={() => {
                  setCommandOpen(false);
                  openCustomLinkModal(null);
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Plus className="h-4 w-4 text-ueh-gold-text shrink-0" />
                <span className="font-medium">Thêm liên kết cá nhân</span>
              </Command.Item>
              <Command.Item
                value="Cài đặt giao diện theme settings"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("settings");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Settings className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium flex-1">Cài đặt ứng dụng</span>
                <Kbd>Ctrl ,</Kbd>
              </Command.Item>
              <Command.Item
                value="Tải xuống downloads tep"
                onSelect={() => {
                  setCommandOpen(false);
                  setRoute("downloads");
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Download className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Quản lý tải xuống</span>
              </Command.Item>
              <Command.Item
                value="Xem lại hướng dẫn nhanh 11 bước tour guide help"
                onSelect={() => {
                  setCommandOpen(false);
                  window.dispatchEvent(new CustomEvent("oneueh:replay-tour"));
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                <Star className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="font-medium">Xem lại hướng dẫn nhanh (11 bước)</span>
              </Command.Item>
              <Command.Item
                value="Chuyển giao diện sáng tối dark light theme"
                onSelect={() => {
                  setCommandOpen(false);
                  const next = config.preferences.theme === "dark" ? "light" : "dark";
                  updatePreferences({ theme: next });
                }}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft aria-selected:text-primary-text"
              >
                {config.preferences.theme === "dark" ? (
                  <Sun className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <Moon className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span className="font-medium">
                  {config.preferences.theme === "dark"
                    ? "Chuyển sang giao diện Sáng"
                    : "Chuyển sang giao diện Tối"}
                </span>
              </Command.Item>
            </Command.Group>

            <Command.Group
              heading="Hệ sinh thái UEH"
              className="mt-2 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
            >
              {allModules.map((mod) => {
                const cat = catMap.get(mod.categoryId);
                return (
                  <Command.Item
                    key={mod.id}
                    value={`${mod.title} ${mod.shortTitle} ${mod.description} ${mod.url ?? ""} ${mod.keywords.join(" ")} ${cat?.title ?? ""}`}
                    onSelect={() => void openModule(mod)}
                    className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-primary-soft"
                  >
                    <PortalIcon name={mod.icon} className="h-[20px] w-[20px] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-foreground truncate">{mod.title}</span>
                        {mod.pinned && <Star className="h-3 w-3 text-ueh-gold-text fill-current shrink-0" />}
                        {mod.requiresExternalBrowser && (
                          <ExternalLink className="h-3 w-3 text-ueh-gold-text shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {mod.url ? getHostname(mod.url) : mod.description}
                      </p>
                    </div>
                    {cat && (
                      <span className={cn("text-[11px] text-muted-foreground shrink-0")}>
                        {cat.shortTitle}
                      </span>
                    )}
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
          <div className="flex items-center justify-between gap-3 border-t border-border-soft bg-surface-recessed px-4 py-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                <span>Di chuyển</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Kbd>↵</Kbd>
                <span>Mở</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1">
              <Kbd>Esc</Kbd>
              <span>Đóng</span>
            </span>
          </div>
        </Command>
      </div>
    </div>
  );
}
