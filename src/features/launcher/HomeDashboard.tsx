import { ArrowRight, ChevronRight, ExternalLink, Plus, Search, X } from "lucide-react";
import { PortalContextMenu } from "@/components/PortalContextMenu";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  filterModules,
  getOrderedCategories,
  resolveAllModules,
} from "@/catalog/catalogUtils";
import type { ResolvedModule } from "@/catalog/types";
import { cn, getHostname } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

interface TipLinkDef {
  id: string; // catalog module id or "login-hub"
  label: string;
  desc: string;
  icon?: string;
}

interface TipCardDef {
  num: string;
  title: string;
  fact: string;
  zeen: string;
  links: TipLinkDef[];
}

const DID_YOU_KNOW_CARDS: TipCardDef[] = [
  {
    num: "01",
    title: "Đăng nhập 1 lần dùng chung",
    fact: "Giữ phiên và tự điền qua các bản cập nhật.",
    zeen: "/zeen-icons/zeen-wave.png",
    links: [
      { id: "login-hub", label: "Trung tâm Đăng nhập", desc: "UEH · SSO · Teams", icon: "ShieldCheck" },
      { id: "gmail", label: "Gmail Sinh viên", desc: "Email @st.ueh.edu.vn" },
      { id: "teams", label: "Microsoft Teams", desc: "Lớp học & họp nhóm" },
    ],
  },
  {
    num: "02",
    title: "Học tập hằng ngày gọn 1 chỗ",
    fact: "Mọi công cụ học kỳ nằm ngay bên cạnh.",
    zeen: "/zeen-icons/zeen-gpa4.png",
    links: [
      { id: "student", label: "UEH Student Portal", desc: "TKB, ĐKHP & điểm" },
      { id: "lms", label: "LMS – Học trực tuyến", desc: "Bài giảng & nộp bài" },
      { id: "advisor", label: "Cố vấn học tập", desc: "Trao đổi GV cố vấn" },
    ],
  },
  {
    num: "03",
    title: "Quiz, rèn luyện & thi online",
    fact: "Thi cuối kỳ mở Safe Exam Browser bên ngoài.",
    zeen: "/zeen-icons/zeen-shield.png",
    links: [
      { id: "quiz", label: "Quiz UEH", desc: "Thi trắc nghiệm online" },
      { id: "drs", label: "Điểm rèn luyện (DRS)", desc: "Hoạt động mỗi kỳ" },
      { id: "thitructuyen", label: "Hướng dẫn thi (SEB)", desc: "Quy định & tải SEB" },
    ],
  },
  {
    num: "04",
    title: "Thủ tục, học phí & hỗ trợ",
    fact: "Xử lý nhanh mà không cần tìm nhiều trang.",
    zeen: "/zeen-icons/zeen-wallet-cry.png",
    links: [
      { id: "es", label: "e-Service", desc: "Giấy xác nhận một cửa" },
      { id: "payment", label: "Thanh toán trực tuyến", desc: "Đóng học phí" },
      { id: "dsa", label: "Chăm sóc SV (DSA)", desc: "Học bổng & hỗ trợ" },
    ],
  },
];

export function HomeDashboard() {
  const {
    config,
    tabs,
    searchQuery,
    scopeFilter,
    categoryFilter,
    authState,
    setSearchQuery,
    resetHomeFilters,
    setRoute,
    openModule,
    activateTab,
    openNewBrowserTab,
    openCustomLinkModal,
  } = useAppStore();

  const categories = getOrderedCategories(config);
  const visibleCategoryIds = new Set(categories.filter((c) => !c.hidden).map((c) => c.id));
  const allModules = resolveAllModules(config);
  const modMap = new Map(allModules.map((m) => [m.id, m]));
  const runningByModule = new Map(tabs.map((t) => [t.moduleId, t]));
  const catalogVisibleModules = allModules.filter(
    (m) => !m.hidden && visibleCategoryIds.has(m.categoryId)
  );
  const customModules = allModules.filter((m) => m.isCustom);

  const isFiltered =
    searchQuery.trim().length > 0 || scopeFilter !== "all" || categoryFilter !== "all";

  const getFilteredList = (): ResolvedModule[] => {
    let list = catalogVisibleModules;
    if (scopeFilter === "pinned") {
      list = catalogVisibleModules.filter((m) => m.pinned);
    } else if (scopeFilter === "running") {
      const openIds = new Set(tabs.map((t) => t.moduleId));
      list = allModules.filter((m) => openIds.has(m.id));
    } else if (scopeFilter === "recent") {
      const idx = new Map(config.recentIds.map((id, i) => [id, i]));
      list = catalogVisibleModules
        .filter((m) => idx.has(m.id))
        .sort((a, b) => (idx.get(a.id) ?? 999) - (idx.get(b.id) ?? 999));
    }
    if (categoryFilter !== "all" && scopeFilter !== "running") {
      list = list.filter((m) => m.categoryId === categoryFilter);
    }
    return filterModules(list, searchQuery);
  };

  const anySignedIn =
    authState.ueh === "signed-in" ||
    authState.google === "signed-in" ||
    authState.microsoft === "signed-in";

  const handleOpenLink = (link: TipLinkDef) => {
    if (link.id === "login-hub") {
      setRoute("login");
      return;
    }
    const mod = modMap.get(link.id);
    if (!mod) return;
    const openTab = runningByModule.get(mod.id);
    if (openTab) void activateTab(openTab.id);
    else void openModule(mod);
  };

  const filteredList = isFiltered ? getFilteredList() : [];

  return (
    <div
      className={cn(
        "h-full w-full overflow-y-auto custom-scrollbar flex flex-col",
        isFiltered && "block"
      )}
    >
      <div
        className={cn(
          "mx-auto w-full max-w-[1060px] px-6 lg:px-8 py-5 lg:py-6 space-y-5",
          !isFiltered && "my-auto"
        )}
      >
        {/* Top bar — single calm line */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-sans text-[22px] font-bold tracking-tight text-primary-text leading-tight">
              Bạn có biết?
            </h1>
            <p className="text-[13px] text-muted-foreground">
              Bấm vào từng mục bên dưới để mở thẳng trang — cùng{" "}
              <span className="font-semibold text-ueh-gold-text">Zeen</span> làm quen OneUEH.
            </p>
          </div>

          <div data-tour="home-search" className="relative w-full sm:w-64 shrink-0">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Tìm nhanh ${catalogVisibleModules.length} cổng...`}
              className="flex h-9 w-full rounded-md border border-input bg-surface pl-9 pr-16 text-[12.5px] text-foreground placeholder:text-muted-foreground/75 transition-colors duration-150 hover:border-muted-foreground/45 focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
              data-search-input="true"
            />
            {!searchQuery && (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center font-mono text-[10.5px] font-medium text-muted-foreground">
                Ctrl F
              </kbd>
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </header>

        {isFiltered ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {filteredList.length} kết quả
                {searchQuery.trim() ? ` cho “${searchQuery.trim()}”` : ""}
              </span>
              <button
                type="button"
                onClick={resetHomeFilters}
                className="rounded-sm text-foreground/80 hover:text-primary-text font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
              >
                ← Quay lại trang chính
              </button>
            </div>

            {filteredList.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-2">
                <img
                  src="/zeen-icons/zeen-glasses.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="h-[88px] w-[88px] object-contain select-none pointer-events-none"
                />
                <p className="text-sm font-medium text-foreground">Không tìm thấy cổng phù hợp</p>
                <p className="text-xs text-muted-foreground">
                  Thử từ khóa khác hoặc mở Ngăn danh mục.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border-soft border-t border-b border-border-soft">
                {filteredList.map((mod) => {
                  const openTab = runningByModule.get(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() =>
                        openTab ? void activateTab(openTab.id) : void openModule(mod)
                      }
                      className="group w-full flex items-center gap-3.5 py-3 px-2 text-left hover:bg-surface/70 transition-colors cursor-pointer"
                    >
                      <PortalIcon name={mod.icon} className="h-6 w-6 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-semibold text-foreground group-hover:text-primary-text truncate">
                          {mod.title}
                        </p>
                        <p className="text-[11.5px] text-muted-foreground truncate">
                          {mod.description}
                        </p>
                      </div>
                      <span className="hidden sm:inline text-[11px] font-mono text-muted-foreground shrink-0">
                        {openTab
                          ? "Đang mở"
                          : mod.requiresExternalBrowser
                            ? "SEB"
                            : mod.url
                              ? getHostname(mod.url)
                              : ""}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-primary-text shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* Single-screen hero: Official Zeen mascot + nested OneUEH emblem pointing to 2x2 tiered cards */
          <div className="flex flex-col lg:flex-row items-center gap-5 lg:gap-8">
            {/* Zeen mascot framed calmly with static "Chào UEHers!" speech bubble */}
            <div className="flex flex-col items-center shrink-0 lg:w-[232px]">
              <div className="relative mb-2.5 max-w-[222px] rounded-lg border border-border bg-surface px-4 py-2.5 text-center shadow-sm">
                <p className="font-sans text-[13.5px] font-bold text-ueh-gold-text leading-snug">
                  Chào UEHers!
                </p>
                <p className="text-[12px] text-muted-foreground leading-snug mt-0.5">
                  <span className="hidden lg:inline">
                    {anySignedIn
                      ? "Chọn mục bên cạnh để mở nhanh nhé →"
                      : "Bấm từng mục bên cạnh để bắt đầu nhé →"}
                  </span>
                  <span className="lg:hidden">
                    {anySignedIn
                      ? "Chọn mục bên dưới để mở nhanh nhé ↓"
                      : "Bấm từng mục bên dưới để bắt đầu nhé ↓"}
                  </span>
                </p>
                <span
                  className="hidden lg:block absolute -bottom-[6px] left-1/2 -translate-x-1/2 h-3 w-3 rotate-45 border-r border-b border-border bg-surface"
                  aria-hidden="true"
                />
              </div>

              <div className="relative flex items-end justify-center w-[150px] h-[156px] lg:w-[210px] lg:h-[222px]">
                <img
                  src="/zeen-mascot.png"
                  alt="Linh vật củ cải Zeen của UEH"
                  draggable={false}
                  className="relative z-10 w-[144px] lg:w-[214px] h-auto object-contain select-none pointer-events-none"
                />
              </div>

              {!anySignedIn ? (
                <Button size="sm" onClick={() => setRoute("login")} className="mt-4">
                  <span>Đăng nhập ngay</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <div className="mt-4 max-w-[224px] text-center space-y-1">
                  <p className="text-[12.5px] font-semibold text-foreground">
                    Bạn đã đăng nhập rồi
                  </p>
                  <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                    Phiên lưu cục bộ trên máy, dùng chung cho mọi cổng UEH và giữ nguyên khi cập nhật app.
                  </p>
                </div>
              )}
            </div>

            {/* Single unified UEH card box — 2×2 hairline grid, bare uppercase gold headings & clearly indented child rows */}
            <div
              data-tour="home-cards"
              className="grid grid-cols-1 lg:grid-cols-2 flex-1 w-full rounded-xl border border-border bg-card shadow-card dark:shadow-card-dark overflow-hidden"
            >
              {DID_YOU_KNOW_CARDS.map((card, idx) => (
                <section
                  key={card.num}
                  className={cn(
                    "flex flex-col",
                    idx < 3 && "border-b border-border-soft",
                    idx >= 2 && "lg:border-b-0",
                    idx % 2 === 0 && "lg:border-r lg:border-border-soft"
                  )}
                >
                  {/* Tier 1 — Clean borderless heading with a distinct Zeen mascot icon replacing 01–04 */}
                  <div className="flex items-center gap-2.5 pl-4 pr-4 pt-3.5 pb-1.5">
                    <img
                      src={card.zeen}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      decoding="async"
                      className="h-9 w-9 shrink-0 object-contain select-none pointer-events-none"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-sans text-[12.5px] font-bold uppercase tracking-[0.03em] leading-snug text-ueh-gold-text truncate">
                        {card.title}
                      </h2>
                      <p className="text-[11.5px] text-muted-foreground leading-snug truncate mt-0.5">
                        {card.fact}
                      </p>
                    </div>
                  </div>

                  {/* Tier 2 — Clearly indented child rows (icons aligned directly beneath the uppercase heading) */}
                  <div className="flex flex-col gap-0.5 pl-[52px] pr-3 pb-3">
                    {card.links.map((lk) => {
                      const mod = lk.id === "login-hub" ? undefined : modMap.get(lk.id);
                      const isExt = !!mod?.requiresExternalBrowser;
                      const isLoginDone = lk.id === "login-hub" && anySignedIn;
                      const tooltipText = mod?.url
                        ? `Mở ${mod.title} · ${getHostname(mod.url)}`
                        : `Mở ${lk.label}`;
                      const rowContent = (
                        <button
                          type="button"
                          onClick={() => handleOpenLink(lk)}
                          className="group w-full px-2.5 py-2 flex items-center gap-3 text-left rounded-md hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
                        >
                          <PortalIcon
                            name={mod?.icon ?? lk.icon ?? "Globe"}
                            className="h-5 w-5 shrink-0"
                          />
                          <span className="block min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-foreground group-hover:text-primary-text transition-colors truncate">
                              {lk.label}
                            </span>
                            <span className="block text-[11.5px] text-muted-foreground leading-tight mt-0.5 truncate">
                              {lk.desc}
                            </span>
                          </span>
                          {isLoginDone ? (
                            <span className="text-[11px] font-medium text-success-text shrink-0">
                              Đã vào
                            </span>
                          ) : isExt ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-primary-text transition-colors shrink-0">
                              <span>SEB</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                            </span>
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 group-hover:text-primary-text group-hover:translate-x-0.5 transition-all" strokeWidth={1.75} />
                          )}
                        </button>
                      );
                      return (
                        <Tooltip key={lk.id} delayDuration={380}>
                          {mod ? (
                            <PortalContextMenu mod={mod}>
                              <TooltipTrigger asChild>{rowContent}</TooltipTrigger>
                            </PortalContextMenu>
                          ) : (
                            <TooltipTrigger asChild>{rowContent}</TooltipTrigger>
                          )}
                          <TooltipContent side="bottom" variant="white">
                            {tooltipText}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}

        {/* Custom links strip (only if student added any) */}
        {!isFiltered && customModules.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-3 border-t border-border-soft text-[12px]">
            <span className="text-muted-foreground">Liên kết riêng:</span>
            {customModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => void openModule(mod)}
                className="inline-flex items-center gap-1.5 font-medium text-foreground/85 hover:text-primary-text transition-colors cursor-pointer"
              >
                <PortalIcon name={mod.icon} className="h-4 w-4 shrink-0" />
                <span>{mod.title}</span>
              </button>
            ))}
          </div>
        )}

        {/* Quiet bottom line */}
        {!isFiltered && (
          <footer className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-border-soft text-[12px] text-muted-foreground">
            <button
              type="button"
              onClick={() => setRoute("catalog")}
              className="inline-flex items-center gap-1.5 rounded-sm font-medium text-foreground/80 hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
            >
              <span>Xem đủ {catalogVisibleModules.length} cổng trong Ngăn danh mục</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center gap-5">
              <span className="hidden sm:inline text-[11.5px]">Mẹo: nhấn Ctrl+K để tìm nhanh</span>
              <button
                type="button"
                onClick={() => void openNewBrowserTab()}
                className="inline-flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tab mới</span>
              </button>
              <button
                type="button"
                onClick={() => openCustomLinkModal(null)}
                className="inline-flex items-center gap-1 hover:text-foreground transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm link</span>
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
