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
 * - Default: Always EXPANDED (240px) — never auto-hides or jumps when opening web pages!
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
    zenMode,
    authState,
    setRoute,
    toggleCatalog,
    openModule,
    openCustomLinkModal,
    toggleRailExpandedMode,
    updatePreferences,
  } = useAppStore();

  if (zenMode) return null;

  const expanded = config.preferences.railExpanded ?? true;
  const compact = !!config.preferences.compactRail;
  const widthClass = expanded ? "w-[240px]" : compact ? "w-[62px]" : "w-[74px]";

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
  const authDotColor = anySignedIn ? "bg-rail-success" : needsLogin ? "bg-rail-gold" : "bg-rail-muted";
  const authTitle = config.auth.accountLabel?.trim() || (anySignedIn ? "Tài khoản UEH" : "Đăng nhập UEH");
  const authStatusText = anySignedIn
    ? "Đã nhận diện phiên"
    : needsLogin
      ? "Cần đăng nhập lại"
      : "UEH · SSO · Teams";

  return (
    <aside
      className={cn(
        widthClass,
        "oneueh-rail-text shrink-0 h-full flex flex-col border-r border-rail-border bg-rail text-rail-foreground select-none z-20 overflow-hidden"
      )}
      aria-label="Thanh điều hướng OneUEH"
    >
      {/* BRAND HEADER — large single OneUEH logo (never duplicated in top router bar) */}
      <div
        className={cn(
          "flex items-center shrink-0",
          expanded ? "h-[60px] justify-between px-3 gap-2" : "h-[46px] justify-center px-1"
        )}
      >
        {expanded ? (
          <>
            <button
              type="button"
              onClick={() => setRoute("home")}
              className="group flex items-center gap-2.5 min-w-0 flex-1 rounded-md py-0.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-gold"
              title="OneUEH — Quay về Trang chủ (Ctrl+T)"
              aria-label="OneUEH — Quay về Trang chủ"
            >
              <img
                src="/oneueh-logo.png"
                alt="OneUEH"
                data-logo-target
                className="h-[42px] w-[42px] shrink-0 rounded-md object-contain bg-white ring-1 ring-white/25 shadow-sm transition-transform duration-150 group-hover:scale-[1.03]"
              />
              <div className="min-w-0 leading-tight">
                <p className="font-sans text-[15px] font-bold tracking-tight text-rail-foreground truncate">
                  OneUEH
                </p>
                <p className="text-[11px] font-medium text-rail-muted truncate mt-0.5">
                  Hệ sinh thái UEH
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={toggleRailExpandedMode}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-rail-muted hover:text-rail-foreground hover:bg-rail-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-gold cursor-pointer transition-colors"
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
                className="rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-gold"
                aria-label="OneUEH — Quay về Trang chủ"
              >
                <img
                  src="/oneueh-logo.png"
                  alt="OneUEH"
                  data-logo-target
                  className={cn(
                    compact ? "h-[32px] w-[32px]" : "h-[36px] w-[36px]",
                    "rounded-md object-contain bg-white ring-1 ring-white/25 shadow-sm hover:scale-[1.04] transition-transform duration-150"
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

      {/* TIER 1 — Core Navigation */}
      <div
        className={cn(
          "flex flex-col bg-rail shrink-0",
          expanded ? "gap-0 pt-1.5 pb-2.5" : "gap-0 py-1.5"
        )}
      >
        {expanded && (
          <div className="px-4 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-rail-muted">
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
          icon={<Home className="h-4 w-4" strokeWidth={route === "home" ? 2.2 : 1.75} />}
        />

        <div data-tour="nav-drawer" className="w-full">
          <NavItem
            tier={1}
            expanded={expanded}
            compact={compact}
            active={route === "catalog"}
            label="Danh mục"
            expandedLabel="Ngăn danh mục"
            fullLabel="Ngăn danh mục UEH"
            onClick={toggleCatalog}
            icon={<LayoutGrid className="h-4 w-4" strokeWidth={route === "catalog" ? 2.2 : 1.75} />}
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
            icon={<Phone className="h-4 w-4" strokeWidth={route === "contacts" ? 2.2 : 1.75} />}
          />
        </div>
      </div>

      {/* TIER 2 — Pinned UEH Portals (illustrated SVG emblems, clean vertical rhythm) */}
      <div
        className={cn(
          "flex flex-col flex-1 overflow-y-auto custom-scrollbar min-h-0",
          expanded ? "gap-0 py-2" : "gap-0 py-1.5"
        )}
      >
        {expanded ? (
          <div className="flex items-center justify-between px-4 pb-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-rail-muted">
              Đã ghim
            </span>
            <span className="text-[11px] font-mono text-rail-muted tabular-nums">
              {pinnedModules.length}
            </span>
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-rail-muted text-center pb-1">
            Ghim
          </span>
        )}

        <div data-tour="rail-pinned" className="flex flex-col gap-0 min-h-0">
          {pinnedModules.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-4 text-rail-muted">
            <Pin className="h-3.5 w-3.5" />
          </div>
        ) : (
          pinnedModules.map((mod) => {
            const isActive =
              route === "tab" &&
              tabs.some((t) => t.id === activeTabId && t.moduleId === mod.id);
            return (
              <NavItem
                key={mod.id}
                tier={2}
                expanded={expanded}
                compact={compact}
                active={isActive}
                label={mod.shortTitle}
                expandedLabel={RAIL_EXPANDED_LABELS[mod.id] ?? mod.title}
                fullLabel={mod.title}
                onClick={() => void openModule(mod)}
                icon={
                  <PortalIcon
                    name={mod.icon}
                    variant="rail"
                    className={expanded ? "h-6 w-6" : compact ? "h-6 w-6" : "h-[26px] w-[26px]"}
                  />
                }
              />
            );
          })
        )}
        </div>
      </div>

      {/* TIER 3 — System Utilities */}
      <div
        className={cn(
          "flex flex-col border-t border-rail-border bg-rail shrink-0",
          expanded ? "gap-0 py-2.5" : "gap-0 py-1.5"
        )}
      >
        {expanded && (
          <span className="px-4 pb-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-rail-muted">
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
            icon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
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
          icon={<ThemeIcon className="h-4 w-4" strokeWidth={1.75} />}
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
            icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={route === "personalize" ? 2.2 : 1.75} />}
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
            icon={<Settings className="h-4 w-4" strokeWidth={route === "settings" ? 2.2 : 1.75} />}
          />
        </div>

        {!expanded && (
          <button
            type="button"
            onClick={toggleRailExpandedMode}
            className="mt-0.5 flex h-5 w-full items-center justify-center rounded-md text-rail-muted hover:text-rail-foreground hover:bg-rail-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rail-gold transition-colors cursor-pointer"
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
          "border-t border-rail-border bg-rail shrink-0",
          expanded ? "h-[60px] flex items-stretch" : "h-[52px] flex items-stretch justify-center"
        )}
      >
        {expanded ? (
          <button
            type="button"
            onClick={() => setRoute("login")}
            aria-label={`${authTitle} — ${authStatusText}`}
            className={cn(
              "relative group flex h-full w-full items-center gap-2.5 rounded-none px-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80",
              route === "login"
                ? "bg-rail-active text-rail-active-fg hover:bg-[#F2612E]"
                : "hover:bg-rail-hover"
            )}
          >
            <div className="relative shrink-0">
              <PortalIcon
                name={anySignedIn ? "AccountVerified" : "AccountAvatar"}
                className="portal-icon-plate h-9 w-9 transition-transform duration-150 group-hover:scale-[1.04]"
              />
              {!anySignedIn && needsLogin && (
                <span
                  className={cn(
                    "absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-rail",
                    authDotColor
                  )}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p
                className={cn(
                  "text-[13px] font-semibold truncate",
                  route === "login" ? "text-rail-active-fg" : "text-rail-foreground"
                )}
              >
                {authTitle}
              </p>
              <p
                className={cn(
                  "text-[11px] font-medium truncate mt-0.5",
                  route === "login"
                    ? "text-white/95"
                    : anySignedIn
                      ? "text-rail-success"
                      : needsLogin
                        ? "text-rail-gold"
                        : "text-rail-muted"
                )}
              >
                {authStatusText}
              </p>
            </div>
            <ChevronRight
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-colors",
                route === "login" ? "text-rail-active-icon" : "text-rail-muted group-hover:text-rail-gold"
              )}
            />
          </button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setRoute("login")}
                aria-label={`${authTitle} — ${authStatusText}`}
                className={cn(
                  "relative flex h-full w-full items-center justify-center rounded-none p-0.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80",
                  route === "login"
                    ? "bg-rail-active hover:bg-[#F2612E]"
                    : "hover:bg-rail-hover"
                )}
              >
                <PortalIcon
                  name={anySignedIn ? "AccountVerified" : "AccountAvatar"}
                  className={cn("portal-icon-plate", compact ? "h-8 w-8" : "h-9 w-9")}
                />
                {!anySignedIn && needsLogin && (
                  <span
                    className={cn(
                      "absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-rail",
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
  const indicatorClass = dotColor ?? (openDot ? "bg-rail-success" : undefined);
  const button = expanded ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={fullLabel}
      className={cn(
        "relative flex w-full items-center rounded-none pr-3.5 text-left transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80",
        tier === 1 && "h-[36px] gap-2.5 pl-7 text-[13px]",
        tier === 2 && "h-[34px] gap-2 pl-[26px] text-[13px]",
        tier === 3 && "h-[32px] gap-2.5 pl-7 text-[12px]",
        active
          ? "bg-rail-active text-rail-active-fg font-semibold hover:bg-[#F2612E]"
          : tier === 1
            ? "text-rail-foreground font-medium hover:bg-rail-hover"
            : tier === 3
              ? "text-rail-muted font-medium hover:text-rail-foreground hover:bg-rail-hover"
              : "text-rail-foreground font-medium hover:bg-rail-hover"
      )}
    >
      <span
        className={cn(
          "shrink-0 flex items-center justify-center",
          tier === 2 ? "w-6 h-6" : "w-5 h-5",
          active && "text-rail-active-icon"
        )}
      >
        {icon}
      </span>
      <span className="truncate flex-1">{expandedLabel}</span>
      {indicatorClass && <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", indicatorClass)} />}
    </button>
  ) : (
    <button
      type="button"
      onClick={onClick}
      aria-label={fullLabel}
      className={cn(
        "relative flex flex-col items-center justify-center gap-0.5 w-full rounded-none px-0.5 py-2 transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80",
        active
          ? "bg-rail-active text-rail-active-fg font-semibold hover:bg-[#F2612E]"
          : tier === 3
            ? "text-rail-muted hover:text-rail-foreground hover:bg-rail-hover font-medium"
            : "text-rail-foreground hover:bg-rail-hover font-medium"
      )}
    >
      <span className={cn("relative flex items-center justify-center", active && "text-rail-active-icon")}>
        {icon}
        {indicatorClass && (
          <span className={cn("absolute -right-1.5 -top-0.5 h-1.5 w-1.5 rounded-full", indicatorClass)} />
        )}
      </span>
      <span
        className={cn(
          "leading-tight text-center truncate w-full text-[11px]",
          compact && "font-medium"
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
