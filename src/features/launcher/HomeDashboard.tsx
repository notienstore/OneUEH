import { ArrowRight, ChevronRight, ExternalLink, Plus, Search, X } from "lucide-react";
import { PortalContextMenu } from "@/components/PortalContextMenu";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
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
  links: TipLinkDef[];
}

const DID_YOU_KNOW_CARDS: TipCardDef[] = [
  {
    num: "01",
    title: "Đăng nhập 1 lần dùng chung",
    fact: "Giữ phiên và tự điền qua các bản cập nhật.",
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
          "mx-auto w-full max-w-[1040px] px-5 lg:px-7 py-4 lg:py-5 space-y-4 lg:space-y-5",
          !isFiltered && "my-auto"
        )}
      >
        {/* Top bar — single calm line */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="font-sans text-[22px] font-bold tracking-tight text-foreground leading-tight">
              Bạn có biết?
            </h1>
            <p className="text-[12.5px] text-muted-foreground">
              Bấm vào từng mục bên dưới để mở thẳng trang — cùng{" "}
              <span className="font-semibold text-foreground/85">Zeen</span> làm quen OneUEH.
            </p>
          </div>

          <div data-tour="home-search" className="relative w-full sm:w-64 shrink-0">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Tìm nhanh ${catalogVisibleModules.length} cổng...`}
              className="flex h-9 w-full rounded-[8px] border border-input bg-surface pl-9 pr-8 text-[12.5px] text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] placeholder:text-muted-foreground/75 transition-all duration-150 hover:border-muted-foreground/45 focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
            />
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
                className="rounded-sm text-foreground/80 hover:text-primary font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
              >
                ← Quay lại trang chính
              </button>
            </div>

            {filteredList.length === 0 ? (
              <div className="py-16 text-center space-y-1.5">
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
                        <p className="text-[13.5px] font-semibold text-foreground group-hover:text-primary truncate">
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
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-primary shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* Single-screen hero: Official Zeen mascot + nested OneUEH emblem pointing to 2x2 tiered cards */
          <div className="flex flex-col lg:flex-row items-center gap-5 lg:gap-8">
            {/* Zeen mascot framed cleanly in a calm circular halo with crisp "Chào UEHers!" speech bubble */}
            <div className="flex flex-col items-center shrink-0 lg:w-[232px]">
              <div className="relative mb-2.5 max-w-[222px] rounded-md border border-border bg-surface px-4 py-2.5 text-center shadow-md animate-[bubble-float_3.4s_ease-in-out_infinite]">
                <p className="font-sans text-[13.5px] font-bold text-ueh-orange-text leading-snug">
                  Chào UEHers!
                </p>
                <p className="text-[11.5px] text-muted-foreground leading-snug mt-0.5">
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
                  <p className="text-[12px] font-semibold text-foreground">
                    Em đã đăng nhập rồi
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Phiên được lưu cục bộ trên máy và dùng chung cho các cổng UEH (giữ nguyên khi cập nhật app). Bấm bất kỳ mục bên cạnh để mở thẳng.
                  </p>
                </div>
              )}
            </div>

            {/* Single unified "Bạn có biết?" container divided by hairline borders */}
            <div data-tour="home-cards" className="grid grid-cols-1 xl:grid-cols-2 lg:grid-cols-2 flex-1 w-full rounded-[12px] border border-border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.07),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.05)] overflow-hidden">
              {DID_YOU_KNOW_CARDS.map((card, idx) => (
                <article
                  key={card.num}
                  className={cn(
                    "flex flex-col px-5 pt-4 pb-2.5 border-border-soft",
                    idx < 2 && "border-b",
                    idx === 2 && "border-b lg:border-b-0",
                    idx % 2 === 0 && "lg:border-r"
                  )}
                >
                  {/* Tier 1 — Parent heading using UEH Orange brand token */}
                  <div className="pb-2.5 border-b border-border-soft space-y-0.5">
                    <h2 className="flex items-baseline gap-2 font-sans text-[14.5px] font-bold tracking-tight leading-snug text-ueh-orange-text">
                      <span className="font-mono text-[12px] font-bold shrink-0 text-ueh-orange-text">
                        {card.num}
                      </span>
                      <span>{card.title}</span>
                    </h2>
                    <p className="pl-[23px] text-[11px] text-muted-foreground leading-snug">
                      {card.fact}
                    </p>
                  </div>

                  {/* Tier 2 — Indented clickable child rows (slate ink, bare icons, zero nested boxes!) */}
                  <div className="divide-y divide-border-soft/70 pl-5 pt-0.5">
                    {card.links.map((lk) => {
                      const mod = lk.id === "login-hub" ? undefined : modMap.get(lk.id);
                      const openTab = mod ? runningByModule.get(mod.id) : undefined;
                      const isExt = !!mod?.requiresExternalBrowser;
                      const isLoginDone = lk.id === "login-hub" && anySignedIn;
                      const rowBtn = (
                        <button
                          key={lk.id}
                          type="button"
                          onClick={() => handleOpenLink(lk)}
                          title={mod?.url ? `Mở ${mod.title} (${getHostname(mod.url)})` : `Mở ${lk.label}`}
                          className="group w-[calc(100%+12px)] -ml-2 px-2.5 py-2 flex items-center gap-2.5 text-left rounded-[8px] border border-transparent hover:border-border-soft hover:bg-surface-recessed hover:shadow-[0_1px_2px_rgba(0,0,0,0.05)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all duration-150 cursor-pointer active:scale-[0.99]"
                        >
                          <PortalIcon
                            name={mod?.icon ?? lk.icon ?? "Globe"}
                            className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-110"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-foreground group-hover:text-primary transition-colors truncate">
                              <span className="truncate">{lk.label}</span>
                              {openTab && (
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-success shrink-0"
                                  title="Đang mở"
                                />
                              )}
                            </span>
                            <span className="block text-[10.5px] text-muted-foreground leading-tight truncate">
                              {openTab
                                ? "Đang mở · bấm để chuyển"
                                : isLoginDone
                                  ? "Đã nhận diện phiên"
                                  : lk.desc}
                            </span>
                          </div>
                          {isExt ? (
                            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground/55 group-hover:text-primary transition-colors" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/45 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                          )}
                        </button>
                      );
                      return mod ? (
                        <PortalContextMenu key={lk.id} mod={mod}>
                          {rowBtn}
                        </PortalContextMenu>
                      ) : (
                        rowBtn
                      );
                    })}
                  </div>
                </article>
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
                className="inline-flex items-center gap-1.5 font-medium text-foreground/85 hover:text-primary transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 rounded-sm font-medium text-foreground/80 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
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
