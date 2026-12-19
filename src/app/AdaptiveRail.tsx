import {
  ChevronRight,
  Home,
  LayoutGrid,
  Monitor,
  Moon,
  PanelLeftClose,
  Phone,
  Pin,
  Plus,
  Settings,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getPinnedIds, resolveAllModules } from "@/catalog/catalogUtils";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

const THEME_CYCLE = ["light", "dark", "system"] as const;
const THEME_SHORT = {
  light: "Sáng",
  dark: "Tối",
  system: "Tự động",
} as const;
const THEME_TIPS = {
  light: "Giao diện: Sáng (bấm chuyển Tối)",
  dark: "Giao diện: Tối (bấm chuyển Tự động)",
  system: "Giao diện: Tự động (bấm chuyển Sáng)",
} as const;

const RAIL_EXPANDED_LABELS: Record<string, string> = {
  dsa: "Chăm sóc SV (DSA)",
  youth: "Đoàn – Hội UEH",
};

/**
 * Full-height Tiered 2-mode Left Navigation Rail:
 * - Prominent Brand Header with large OneUEH logo (40×40 expanded / 38×38 compact) — single instance across app.
 * - Default: Always EXPANDED (216px) — never auto-hides or jumps when opening web pages!
 * - Manual Compact (74px / 62px): Only when the student clicks collapse (<|) or presses Alt+S.
 * - Visual Hierarchy (3 clear tiers):
 *   - Tier 1 (Primary Nav): Trang chủ, Ngăn danh mục — bolder weight & clean spacing.
 *   - Tier 2 (Pinned Shortcuts): Illustrated SVG emblems + active UEH Orange edge indicator.
 *   - Tier 3 (System Utilities): Distinct subtly recessed footer zone (Thêm, Giao diện, Cá nhân hóa, Cài đặt).
 */
export function AdaptiveRail() {
  const {
    route,
    config,
    activeTabId,
    tabs,
    drawerOpen,
    zenMode,
    authState,
    setRoute,
    setDrawerOpen,
    openModule,
    openCustomLinkModal,
    toggleRailExpandedMode,
    updatePreferences,
  } = useAppStore();

  if (zenMode) return null;

  const expanded = config.preferences.railExpanded ?? true;
  const compact = !!config.preferences.compactRail;
  const widthClass = expanded ? "w-[216px]" : compact ? "w-[62px]" : "w-[74px]";

  const allModules = resolveAllModules(config);
  const pinnedIds = getPinnedIds(config);
  const pinnedModules = pinnedIds
    .map((id) => allModules.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => !!m && !m.hidden);

  const currentTheme = config.preferences.theme;
  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(currentTheme) + 1) % THEME_CYCLE.length];
  const ThemeIcon = currentTheme === "dark" ? Moon : currentTheme === "light" ? Sun : Monitor;

  const anySignedIn =
    authState.ueh === "signed-in" ||
    authState.google === "signed-in" ||
    authState.microsoft === "signed-in";
  const needsLogin = authState.ueh === "needs-login" && !anySignedIn;
  const authDotColor = anySignedIn ? "bg-success" : needsLogin ? "bg-ueh-orange" : "bg-muted-foreground/45";
  const authTitle = config.auth.accountLabel?.trim() || (anySignedIn ? "Tài khoản UEH" : "Đăng nhập UEH");
  const authStatusText = anySignedIn
    ? "Đã nhận diện phiên"
    : needsLogin
      ? "Cần đăng nhập lại"
      : "SSO · Google · Teams";

  return (
    <aside
      className={cn(
        widthClass,
        "shrink-0 h-full flex flex-col border-r border-border bg-surface select-none z-20 overflow-hidden"
      )}
      aria-label="Thanh điều hướng OneUEH"
    >
      {/* BRAND HEADER — large single OneUEH logo (never duplicated in top router bar) */}
      <div
        data-tauri-drag-region
        className={cn(
          "flex items-center border-b border-border-soft shrink-0",
          expanded ? "h-[60px] justify-between px-3 gap-2" : "h-[46px] justify-center px-1"
        )}
      >
        {expanded ? (
          <>
            <button
              type="button"
              onClick={() => setRoute("home")}
              className="group flex items-center gap-2.5 min-w-0 flex-1 rounded-[10px] py-0.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45"
              title="OneUEH — Quay về Trang chủ (Ctrl+T)"
              aria-label="OneUEH — Quay về Trang chủ"
            >
              <img
                src="/oneueh-logo.png"
                alt="OneUEH"
                data-logo-target
                className="h-[42px] w-[42px] shrink-0 rounded-[10px] object-cover ring-1 ring-black/10 dark:ring-white/15 shadow-sm transition-transform duration-150 group-hover:scale-[1.03]"
              />
              <div className="min-w-0 leading-tight">
                <p className="font-heading text-[15.5px] font-bold tracking-tight text-foreground truncate">
                  OneUEH
                </p>
                <p className="text-[10.5px] font-medium text-muted-foreground truncate mt-0.5">
                  Hệ sinh thái UEH
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={toggleRailExpandedMode}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-muted-foreground hover:text-foreground hover:bg-surface-recessed cursor-pointer transition-colors"
              title="Thu gọn thành thanh nhãn ngắn (Alt+S)"
              aria-label="Thu gọn thanh điều hướng"
            >
              <PanelLeftClose className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setRoute("home")}
                className="rounded-[10px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45"
                aria-label="OneUEH — Quay về Trang chủ"
              >
                <img
                  src="/oneueh-logo.png"
                  alt="OneUEH"
                  data-logo-target
                  className={cn(
                    compact ? "h-[32px] w-[32px]" : "h-[36px] w-[36px]",
                    "rounded-[9px] object-cover ring-1 ring-black/10 dark:ring-white/15 shadow-sm hover:scale-[1.04] transition-transform duration-150"
                  )}
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" variant="white">
              OneUEH — Trang chủ (Ctrl+T)
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* TIER 1 — Core Navigation (slightly higher emphasis, clean breathing room) */}
      <div
        className={cn(
          "flex flex-col border-b border-border-soft bg-surface shrink-0",
          expanded ? "gap-0.5 pt-2.5 pb-2.5 px-2.5" : "gap-0.5 py-1.5 px-1"
        )}
      >
        {expanded && (
          <div className="px-2 pb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground/80">
              Điều hướng
            </span>
          </div>
        )}

        <NavItem
          tier={1}
          expanded={expanded}
          compact={compact}
          active={route === "home"}
          label="Trang chủ"
          expandedLabel="Trang chủ"
          fullLabel="Trang chủ danh mục (Ctrl+T)"
          onClick={() => setRoute("home")}
          icon={<Home className="h-[17px] w-[17px]" />}
        />

        <div data-tour="nav-drawer" className="w-full">
          <NavItem
            tier={1}
            expanded={expanded}
            compact={compact}
            active={drawerOpen}
            label="Danh mục"
            expandedLabel="Ngăn danh mục"
            fullLabel="Mở ngăn danh mục UEH"
            onClick={() => setDrawerOpen(!drawerOpen)}
            icon={<LayoutGrid className="h-[17px] w-[17px]" />}
          />
        </div>

        <div data-tour="nav-contacts" className="w-full">
          <NavItem
            tier={1}
            expanded={expanded}
            compact={compact}
            active={route === "contacts"}
            label="Liên hệ"
            expandedLabel="Liên hệ phòng ban"
            fullLabel="Danh bạ email & SĐT phòng ban UEH"
            onClick={() => setRoute("contacts")}
            icon={<Phone className="h-[16px] w-[16px]" />}
          />
        </div>
      </div>

      {/* TIER 2 — Pinned UEH Portals (illustrated SVG emblems, clean vertical rhythm) */}
      <div
        className={cn(
          "flex flex-col flex-1 overflow-y-auto scrollbar-hide min-h-0",
          expanded ? "gap-0.5 py-3 px-2.5" : "gap-0 py-1.5 px-1"
        )}
      >
        {expanded ? (
          <div className="flex items-center justify-between px-2 pb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground/75">
              Đã ghim
            </span>
            <span className="text-[10.5px] font-mono text-muted-foreground/70 tabular-nums">
              {pinnedModules.length}
            </span>
          </div>
        ) : (
          <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground/70 text-center pb-1">
            Ghim
          </span>
        )}

        <div data-tour="rail-pinned" className="flex flex-col gap-0.5 min-h-0">
          {pinnedModules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-4 text-muted-foreground/45">
            <Pin className="h-3.5 w-3.5" />
          </div>
        ) : (
          pinnedModules.map((mod) => {
            const isActive =
              route === "tab" &&
              tabs.some((t) => t.id === activeTabId && t.moduleId === mod.id);
            const isOpen = tabs.some((t) => t.moduleId === mod.id);
            return (
              <NavItem
                key={mod.id}
                tier={2}
                expanded={expanded}
                compact={compact}
                active={isActive}
                openDot={isOpen && !isActive}
                label={mod.shortTitle}
                expandedLabel={RAIL_EXPANDED_LABELS[mod.id] ?? mod.title}
                fullLabel={mod.title}
                onClick={() => void openModule(mod)}
                icon={<PortalIcon name={mod.icon} className={expanded ? "h-[20px] w-[20px]" : "h-[22px] w-[22px]"} />}
              />
            );
          })
        )}
        </div>
      </div>

      {/* TIER 3 — System Utilities (subtle recessed footer surface for unmistakable hierarchy!) */}
      <div
        className={cn(
          "flex flex-col border-t border-border-soft bg-background/60 dark:bg-black/20 shrink-0",
          expanded ? "gap-0.5 py-2.5 px-2.5" : "gap-0 py-1.5 px-1"
        )}
      >
        {expanded && (
          <span className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.09em] text-muted-foreground/70">
            Tiện ích
          </span>
        )}

        <div data-tour="rail-add" className="w-full">
          <NavItem
            tier={3}
            expanded={expanded}
            compact={compact}
            active={false}
            label="Thêm"
            expandedLabel="Thêm liên kết riêng"
            fullLabel="Thêm liên kết riêng"
            onClick={() => openCustomLinkModal(null)}
            icon={<Plus className="h-[15px] w-[15px]" />}
          />
        </div>

        <NavItem
          tier={3}
          expanded={expanded}
          compact={compact}
          active={false}
          label={THEME_SHORT[currentTheme]}
          expandedLabel={`Giao diện: ${THEME_SHORT[currentTheme]}`}
          fullLabel={THEME_TIPS[currentTheme]}
          onClick={() => updatePreferences({ theme: nextTheme })}
          icon={<ThemeIcon className="h-[14px] w-[14px]" />}
        />

        <div data-tour="nav-personalize" className="w-full">
          <NavItem
            tier={3}
            expanded={expanded}
            compact={compact}
            active={route === "personalize"}
            label="Tùy biến"
            expandedLabel="Cá nhân hóa"
            fullLabel="Cá nhân hóa bố cục"
            onClick={() => setRoute("personalize")}
            icon={<SlidersHorizontal className="h-[14px] w-[14px]" />}
          />
        </div>

        <div data-tour="nav-settings" className="w-full">
          <NavItem
            tier={3}
            expanded={expanded}
            compact={compact}
            active={route === "settings"}
            label="Cài đặt"
            expandedLabel="Cài đặt"
            fullLabel="Cài đặt (Ctrl+,)"
            onClick={() => setRoute("settings")}
            icon={<Settings className="h-[14px] w-[14px]" />}
          />
        </div>

        {!expanded && (
          <button
            type="button"
            onClick={toggleRailExpandedMode}
            className="mt-0.5 flex h-5 w-full items-center justify-center rounded-[6px] text-muted-foreground/70 hover:text-primary hover:bg-surface-recessed transition-colors cursor-pointer"
            title="Mở rộng thanh điều hướng (Alt+S)"
            aria-label="Mở rộng thanh điều hướng"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* ACCOUNT / LOGIN FOOTER — dedicated section mirroring the top Brand Header */}
      <div
        data-tour="rail-auth"
        className={cn(
          "border-t border-border-soft bg-surface shrink-0",
          expanded ? "h-[60px] flex items-center px-3" : "h-[52px] flex items-center justify-center px-1"
        )}
      >
        {expanded ? (
          <button
            type="button"
            onClick={() => setRoute("login")}
            aria-label={`${authTitle} — ${authStatusText}`}
            className={cn(
              "relative group flex w-full items-center gap-2.5 rounded-[10px] py-1.5 px-1.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
              route === "login"
                ? "bg-primary-soft/75"
                : "hover:bg-surface-recessed/80"
            )}
          >
            {route === "login" && (
              <span className="absolute -left-[12px] h-6 w-[3px] rounded-r-full bg-ueh-orange" />
            )}
            <div className="relative shrink-0">
              <PortalIcon
                name={anySignedIn ? "AccountVerified" : "AccountAvatar"}
                className="h-[36px] w-[36px] transition-transform duration-150 group-hover:scale-[1.04]"
              />
              {!anySignedIn && needsLogin && (
                <span
                  className={cn(
                    "absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface",
                    authDotColor
                  )}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[13px] font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                {authTitle}
              </p>
              <p
                className={cn(
                  "text-[10.5px] font-medium truncate mt-0.5",
                  anySignedIn
                    ? "text-success"
                    : needsLogin
                      ? "text-ueh-orange-text"
                      : "text-muted-foreground"
                )}
              >
                {authStatusText}
              </p>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/70 group-hover:text-primary shrink-0 transition-colors" />
          </button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setRoute("login")}
                aria-label={`${authTitle} — ${authStatusText}`}
                className={cn(
                  "relative flex items-center justify-center rounded-[10px] transition-transform duration-150 hover:scale-[1.05] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
                  route === "login" && "ring-primary ring-2"
                )}
              >
                {route === "login" && (
                  <span className="absolute -left-[9px] h-5 w-[3px] rounded-r-full bg-ueh-orange" />
                )}
                <PortalIcon
                  name={anySignedIn ? "AccountVerified" : "AccountAvatar"}
                  className={compact ? "h-[32px] w-[32px]" : "h-[36px] w-[36px]"}
                />
                {!anySignedIn && needsLogin && (
                  <span
                    className={cn(
                      "absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface",
                      authDotColor
                    )}
                  />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" variant="white">
              {authTitle} · {authStatusText}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </aside>
  );
}

function NavItem({
  tier,
  expanded,
  compact,
  active,
  openDot,
  dotColor,
  label,
  expandedLabel,
  fullLabel,
  onClick,
  icon,
}: {
  tier: 1 | 2 | 3;
  expanded: boolean;
  compact: boolean;
  active: boolean;
  openDot?: boolean;
  dotColor?: string;
  label: string;
  expandedLabel: string;
  fullLabel: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  const indicatorClass = dotColor ?? (openDot ? "bg-success" : undefined);
  const button = expanded ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={fullLabel}
      className={cn(
        "relative flex w-full items-center gap-2.5 rounded-[8px] px-2 text-left transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
        tier === 1 && "h-[34px] text-[13px]",
        tier === 2 && "h-[33px] text-[12.5px]",
        tier === 3 && "h-[30px] text-[12px]",
        active
          ? "text-primary bg-primary-soft/75 font-semibold"
          : tier === 1
            ? "text-foreground font-semibold hover:bg-surface-recessed"
            : tier === 3
              ? "text-muted-foreground font-medium hover:text-foreground hover:bg-surface-recessed/80"
              : "text-foreground/90 font-medium hover:text-primary hover:bg-surface-recessed"
      )}
    >
      {active && (
        <span className="absolute -left-[10px] h-4 w-[3px] rounded-r-full bg-ueh-orange" />
      )}
      <span className="shrink-0 flex items-center">{icon}</span>
      <span className="truncate flex-1">{expandedLabel}</span>
      {indicatorClass && <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", indicatorClass)} />}
    </button>
  ) : (
    <button
      type="button"
      onClick={onClick}
      aria-label={fullLabel}
      className={cn(
        "relative flex flex-col items-center justify-center gap-0.5 w-full rounded-[7px] px-0.5 py-1 transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45",
        active
          ? "text-primary bg-primary-soft/75 font-semibold"
          : tier === 3
            ? "text-muted-foreground hover:text-foreground hover:bg-surface-recessed font-medium"
            : "text-foreground/80 hover:text-primary hover:bg-surface-recessed font-medium"
      )}
    >
      {active && (
        <span className="absolute -left-[4px] h-4 w-[3px] rounded-r-full bg-ueh-orange" />
      )}
      <span className="relative flex items-center justify-center">
        {icon}
        {indicatorClass && (
          <span className={cn("absolute -right-1.5 -top-0.5 h-1.5 w-1.5 rounded-full", indicatorClass)} />
        )}
      </span>
      <span
        className={cn(
          "leading-tight text-center truncate w-full",
          compact ? "text-[9px]" : "text-[9.5px]"
        )}
      >
        {label}
      </span>
    </button>
  );

  if (expanded) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right" variant="white">
        {fullLabel}
      </TooltipContent>
    </Tooltip>
  );
}
