import React from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import {
  ipcCloseHomeTour,
  ipcStartHomeTour,
  ipcUpdateTourDomRects,
  onTourFinished,
  type TourDomRectMap,
} from "@/lib/tauriApi";

export const HOME_TOUR_STORAGE_KEY = "oneueh_home_tour_done_v1";

type Placement = "right" | "bottom" | "left" | "top";

interface TourStep {
  key: string;
  selector: string;
  title: string;
  description: string;
  placement: Placement;
}

const TOUR_STEPS: TourStep[] = [
  {
    key: "home-search",
    selector: '[data-tour="home-search"]',
    title: "Tìm nhanh mọi cổng UEH",
    description:
      "Gõ tên cổng (Student, LMS, DRS, học phí, Quiz…) để lọc ngay trên trang chủ, hoặc nhấn Ctrl + K ở bất cứ đâu để mở thanh tìm nhanh.",
    placement: "bottom",
  },
  {
    key: "home-cards",
    selector: '[data-tour="home-cards"]',
    title: "Các mục sinh viên hay dùng nhất",
    description:
      "Gom gọn 4 nhóm thiết yếu: Đăng nhập, Học tập hằng ngày, Quiz/Rèn luyện và Thủ tục & Hỗ trợ. Bấm vào từng dòng để mở thẳng trang.",
    placement: "top",
  },
  {
    key: "nav-drawer",
    selector: '[data-tour="nav-drawer"]',
    title: "Ngăn danh mục đầy đủ",
    description:
      "Chứa toàn bộ cổng thông tin UEH chia theo từng nhóm. Bạn có thể ghim cổng hay dùng lên thanh bên trái.",
    placement: "right",
  },
  {
    key: "nav-contacts",
    selector: '[data-tour="nav-contacts"]',
    title: "Danh bạ liên hệ phòng ban",
    description:
      "Tra nhanh email, số điện thoại và đầu mối phụ trách của các phòng ban UEH khi cần hỗ trợ thủ tục.",
    placement: "right",
  },
  {
    key: "rail-pinned",
    selector: '[data-tour="rail-pinned"]',
    title: "Lối tắt đã ghim",
    description:
      "Các cổng bạn mở hằng ngày nằm sẵn tại đây. Dấu chấm xanh báo hiệu tab đang chạy nền — bấm để chuyển ngay.",
    placement: "right",
  },
  {
    key: "rail-add",
    selector: '[data-tour="rail-add"]',
    title: "Thêm liên kết riêng",
    description:
      "Bấm vào đây để gắn thêm công cụ cá nhân như Notion, Google Drive hay ChatGPT ngay trong OneUEH.",
    placement: "right",
  },
  {
    key: "nav-personalize",
    selector: '[data-tour="nav-personalize"]',
    title: "Cá nhân hóa bố cục",
    description:
      "Tùy chỉnh cổng được ghim, ẩn/hiện danh mục hoặc sắp xếp lại thứ tự hiển thị theo đúng nhu cầu học kỳ.",
    placement: "right",
  },
  {
    key: "nav-settings",
    selector: '[data-tour="nav-settings"]',
    title: "Cài đặt, khóa app & cập nhật",
    description:
      "Đặt mật khẩu khóa ứng dụng, đổi thư mục tải xuống, kiểm tra cập nhật mới hoặc xem lại hướng dẫn ban đầu.",
    placement: "right",
  },
  {
    key: "rail-auth",
    selector: '[data-tour="rail-auth"]',
    title: "Trung tâm Đăng nhập & Phiên",
    description:
      "Chọn 1 trong 3 cách đăng nhập (UEH, Google SSO, Teams) để dùng chung phiên cho toàn bộ cổng và giữ nguyên sau cập nhật. Nhớ xóa phiên khi dùng máy phòng lab.",
    placement: "right",
  },
  {
    key: "titlebar-downloads",
    selector: '[data-tour="titlebar-downloads"]',
    title: "Quản lý tải xuống",
    description:
      "Bấm vào đây để xem danh sách tệp vừa tải từ LMS hoặc cổng trường và mở nhanh tệp hoặc thư mục lưu.",
    placement: "bottom",
  },
  {
    key: "titlebar-newtab",
    selector: '[data-tour="titlebar-newtab"]',
    title: "Mở tab trình duyệt tự do",
    description:
      "Bấm dấu + để mở tab trống duyệt web bình thường ngay trong OneUEH, vẫn dùng chung phiên đăng nhập với các cổng UEH.",
    placement: "bottom",
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;
const CARD_W = 320;
const GAP = 14;
const EDGE = 16;

function clamp(n: number, min: number, max: number) {
  return max < min ? min : Math.max(min, Math.min(max, n));
}

function collectDomTargetRects(): TourDomRectMap {
  const result: TourDomRectMap = {};
  for (const key of ["home-search", "home-cards"] as const) {
    const el = document.querySelector<HTMLElement>(`[data-tour="${key}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 1 && r.height > 1) {
      result[key] = { x: r.left, y: r.top, width: r.width, height: r.height };
    }
  }
  return result;
}

function chooseBestPlacement(
  preferred: Placement,
  target: Rect,
  cw: number,
  ch: number,
  vw: number,
  vh: number
): Placement {
  const right = target.left + target.width;
  const bottom = target.top + target.height;
  const fits: Record<Placement, boolean> = {
    right: vw - right - GAP - EDGE >= cw,
    left: target.left - GAP - EDGE >= cw,
    bottom: vh - bottom - GAP - EDGE >= ch,
    top: target.top - GAP - EDGE >= ch,
  };
  if (fits[preferred]) return preferred;

  const fallbackOrder: Record<Placement, Placement[]> = {
    left: ["top", "bottom", "right"],
    right: ["bottom", "top", "left"],
    top: ["bottom", "right", "left"],
    bottom: ["top", "right", "left"],
  };
  for (const cand of fallbackOrder[preferred]) {
    if (fits[cand]) return cand;
  }

  const spaces: Array<[Placement, number]> = [
    ["right", vw - right],
    ["left", target.left],
    ["bottom", vh - bottom],
    ["top", target.top],
  ];
  spaces.sort((a, b) => b[1] - a[1]);
  return spaces[0][0];
}

function EmbeddedNativeTourBridge({ onDone }: { onDone: () => void }) {
  const onDoneRef = React.useRef(onDone);
  onDoneRef.current = onDone;

  React.useEffect(() => {
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let ro: ResizeObserver | null = null;
    let unlistenFinished: (() => void) | undefined;

    const persistAndFinish = () => {
      try {
        localStorage.setItem(HOME_TOUR_STORAGE_KEY, "1");
      } catch {
        // ignore storage errors
      }
      onDoneRef.current();
    };

    const pushRects = () => {
      if (cancelled) return;
      void ipcUpdateTourDomRects(collectDomTargetRects());
    };

    void onTourFinished(() => {
      if (!cancelled) persistAndFinish();
    }).then((fn) => {
      if (cancelled) fn();
      else unlistenFinished = fn;
    });

    // Wait 2 paint frames so HomeDashboard layout settles after fullscreenShell turns false
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        void ipcStartHomeTour(collectDomTargetRects());

        if (typeof ResizeObserver !== "undefined") {
          ro = new ResizeObserver(pushRects);
          ro.observe(document.documentElement);
          const homeSearch = document.querySelector('[data-tour="home-search"]');
          const homeCards = document.querySelector('[data-tour="home-cards"]');
          if (homeSearch) ro.observe(homeSearch);
          if (homeCards) ro.observe(homeCards);
        }
      });
    });

    window.addEventListener("resize", pushRects);
    window.addEventListener("scroll", pushRects, true);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      ro?.disconnect();
      window.removeEventListener("resize", pushRects);
      window.removeEventListener("scroll", pushRects, true);
      unlistenFinished?.();
      void ipcCloseHomeTour();
    };
  }, []);

  return null;
}

function WebPreviewSpotlightTour({ onDone }: { onDone: () => void }) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [showWelcome, setShowWelcome] = React.useState(false);
  const [targetRect, setTargetRect] = React.useState<Rect | null>(null);
  const [cardSize, setCardSize] = React.useState({ width: CARD_W, height: 176 });
  const [viewport, setViewport] = React.useState(() => ({
    vw: typeof window !== "undefined" ? window.innerWidth : 1280,
    vh: typeof window !== "undefined" ? window.innerHeight : 720,
  }));
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const nextBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const finishBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const maskId = React.useId().replace(/:/g, "");

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const finish = React.useCallback(() => {
    try {
      localStorage.setItem(HOME_TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    onDone();
  }, [onDone]);

  const measure = React.useCallback(() => {
    setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    const el = document.querySelector<HTMLElement>(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) {
      setTargetRect(null);
      return;
    }
    setTargetRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step.selector]);

  React.useLayoutEffect(() => {
    if (showWelcome) {
      finishBtnRef.current?.focus();
      return;
    }
    if (cardRef.current) {
      const r = cardRef.current.getBoundingClientRect();
      setCardSize((prev) =>
        Math.abs(prev.height - r.height) > 1 || Math.abs(prev.width - r.width) > 1
          ? { width: r.width || CARD_W, height: r.height || 176 }
          : prev
      );
    }
  }, [stepIndex, showWelcome]);

  React.useEffect(() => {
    if (showWelcome) return;
    measure();
    const raf = window.requestAnimationFrame(measure);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(document.documentElement);
      const el = document.querySelector(step.selector);
      if (el) ro.observe(el);
    }
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure, showWelcome, step.selector]);

  React.useEffect(() => {
    if (!showWelcome) nextBtnRef.current?.focus();
  }, [showWelcome]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
        return;
      }
      if (showWelcome) {
        if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          finish();
        }
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (isLast) setShowWelcome(true);
        else setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!isFirst) setStepIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        // Respect focused buttons (Skip / Prev / Close) instead of hijacking Enter!
        e.preventDefault();
        if (isLast) setShowWelcome(true);
        else setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finish, isFirst, isLast, showWelcome]);

  if (showWelcome) {
    return (
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center bg-[var(--scrim)] p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Chào mừng đến với OneUEH"
        onClick={finish}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[430px] overflow-hidden rounded-xl border border-border bg-popover shadow-lg"
        >
          <div className="flex items-center justify-center gap-2.5 border-b border-border-soft py-3.5">
            <img
              src="/oneueh-logo.png"
              alt="OneUEH"
              draggable={false}
              className="h-7 w-7 rounded-md object-contain"
            />
            <span className="font-sans text-[15.5px] font-bold tracking-tight text-foreground">
              OneUEH
            </span>
          </div>

          <div className="px-7 pb-6 pt-5 text-center">
            <img
              src="/zeen-welcome.png"
              alt="Linh vật củ cải Zeen chào mừng"
              draggable={false}
              className="mx-auto h-[164px] w-auto object-contain select-none pointer-events-none"
            />
            <h2 className="mt-3 font-sans text-[19px] font-bold tracking-tight text-foreground leading-snug">
              Chào mừng bạn đến với OneUEH!
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              Mọi cổng học tập, điểm rèn luyện và tiện ích UEH đã sẵn sàng ngay trên máy bạn.
              Chúc bạn một học kỳ thật nhiều năng lượng và kết quả tốt!
            </p>
            <button
              ref={finishBtnRef}
              type="button"
              onClick={finish}
              className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-[13px] font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors cursor-pointer"
            >
              <span>Bắt đầu sử dụng OneUEH</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { vw, vh } = viewport;
  const isHomeCardsStep = step.key === "home-cards";
  const cw = isHomeCardsStep ? Math.min(500, vw - EDGE * 2) : CARD_W;
  const ch = cardSize.height;

  const spotlight: Rect | null = targetRect
    ? {
        left: Math.max(2, targetRect.left - PAD),
        top: Math.max(2, targetRect.top - PAD),
        width: Math.min(vw - 4, targetRect.left + targetRect.width + PAD) - Math.max(2, targetRect.left - PAD),
        height: Math.min(vh - 4, targetRect.top + targetRect.height + PAD) - Math.max(2, targetRect.top - PAD),
      }
    : null;

  let cardLeft = Math.max(EDGE, (vw - cw) / 2);
  let cardTop = Math.max(EDGE, (vh - ch) / 2);
  let placement = step.placement;

  if (spotlight && spotlight.width > 4 && spotlight.height > 4) {
    // Keep Step 2 card cleanly above the 2x2 grid so it never covers the Zeen mascot on the left
    if (isHomeCardsStep && spotlight.top >= 112) {
      placement = "top";
      cardLeft = clamp(spotlight.left + spotlight.width / 2 - cw / 2, EDGE, vw - cw - EDGE);
      cardTop = Math.max(10, spotlight.top - 10 - ch);
    } else {
      placement = chooseBestPlacement(step.placement, spotlight, cw, ch, vw, vh);
      if (placement === "bottom") {
        cardLeft = clamp(spotlight.left + spotlight.width / 2 - cw / 2, EDGE, vw - cw - EDGE);
        cardTop = clamp(spotlight.top + spotlight.height + GAP, EDGE, vh - ch - EDGE);
      } else if (placement === "top") {
        cardLeft = clamp(spotlight.left + spotlight.width / 2 - cw / 2, EDGE, vw - cw - EDGE);
        cardTop = clamp(spotlight.top - GAP - ch, EDGE, vh - ch - EDGE);
      } else if (placement === "right") {
        cardLeft = clamp(spotlight.left + spotlight.width + GAP, EDGE, vw - cw - EDGE);
        cardTop = clamp(spotlight.top + spotlight.height / 2 - ch / 2, EDGE, vh - ch - EDGE);
      } else {
        cardLeft = clamp(spotlight.left - GAP - cw, EDGE, vw - cw - EDGE);
        cardTop = clamp(spotlight.top + spotlight.height / 2 - ch / 2, EDGE, vh - ch - EDGE);
      }
    }
  }

  let arrowNode: React.ReactNode = null;
  if (spotlight && spotlight.width > 4 && spotlight.height > 4) {
    const tx = spotlight.left + spotlight.width / 2;
    const ty = spotlight.top + spotlight.height / 2;
    if (placement === "bottom") {
      const left = clamp(tx - cardLeft, 20, cw - 20);
      arrowNode = (
        <svg width="16" height="10" viewBox="0 0 16 10" style={{ position: "absolute", top: -9, left: left - 8 }} className="text-popover" aria-hidden="true">
          <path d="M8 0L16 10H0L8 0Z" fill="currentColor" />
        </svg>
      );
    } else if (placement === "top") {
      const left = clamp(tx - cardLeft, 20, cw - 20);
      arrowNode = (
        <svg width="16" height="10" viewBox="0 0 16 10" style={{ position: "absolute", bottom: -9, left: left - 8 }} className="text-popover" aria-hidden="true">
          <path d="M8 10L0 0H16L8 10Z" fill="currentColor" />
        </svg>
      );
    } else if (placement === "right") {
      const top = clamp(ty - cardTop, 20, ch - 20);
      arrowNode = (
        <svg width="10" height="16" viewBox="0 0 10 16" style={{ position: "absolute", left: -9, top: top - 8 }} className="text-popover" aria-hidden="true">
          <path d="M0 8L10 0V16L0 8Z" fill="currentColor" />
        </svg>
      );
    } else {
      const top = clamp(ty - cardTop, 20, ch - 20);
      arrowNode = (
        <svg width="10" height="16" viewBox="0 0 10 16" style={{ position: "absolute", right: -9, top: top - 8 }} className="text-popover" aria-hidden="true">
          <path d="M10 8L0 16V0L10 8Z" fill="currentColor" />
        </svg>
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-[120]"
      role="dialog"
      aria-modal="true"
      aria-label={`Hướng dẫn nhanh bước ${stepIndex + 1} trên ${TOUR_STEPS.length}`}
    >
      {/* Crisp SVG mask cutout instead of blurry 9999px box-shadow */}
      <svg
        className="fixed inset-0 h-full w-full cursor-pointer"
        onClick={finish}
        aria-hidden="true"
      >
        <defs>
          <mask id={`tour-mask-${maskId}`}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotlight && spotlight.width > 4 && spotlight.height > 4 && (
              <rect
                x={spotlight.left}
                y={spotlight.top}
                width={spotlight.width}
                height={spotlight.height}
                rx="8"
                ry="8"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="var(--scrim)"
          mask={`url(#tour-mask-${maskId})`}
        />
      </svg>

      {spotlight && spotlight.width > 4 && spotlight.height > 4 && (
        <div
          className="pointer-events-none fixed rounded-md ring-2 ring-ring"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      )}

      <div
        ref={cardRef}
        className={`fixed z-[121] rounded-lg border border-border bg-popover shadow-modal dark:ring-1 dark:ring-inset dark:ring-white/[0.06] ${
          isHomeCardsStep ? "px-4 py-3" : "p-4"
        }`}
        style={{ top: cardTop, left: cardLeft, width: cw }}
      >
        {arrowNode}

        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-ueh-gold-text">
              Bước {stepIndex + 1} / {TOUR_STEPS.length}
            </p>
            <h3 className="font-sans text-[15px] font-semibold text-foreground leading-snug">
              {step.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={finish}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-recessed hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
            aria-label="Đóng hướng dẫn"
            title="Bỏ qua (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
          {step.description}
        </p>

        <div className="mt-3.5 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((s, i) => (
            <span
              key={s.key}
              className={`h-1.5 rounded-full transition-all ${
                i === stepIndex
                  ? "w-[18px] bg-primary"
                  : i < stepIndex
                    ? "w-1.5 bg-primary-text/45"
                    : "w-1.5 bg-border"
              }`}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="h-7 rounded-md px-2 text-[12px] font-medium text-muted-foreground hover:bg-surface-recessed hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
          >
            Bỏ qua
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface px-2.5 text-[12px] font-medium text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Lùi
              </button>
            )}
            <button
              ref={nextBtnRef}
              type="button"
              onClick={() => {
                if (isLast) setShowWelcome(true);
                else setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-[12px] font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors cursor-pointer"
            >
              <span>{isLast ? "Xong" : "Tiếp"}</span>
              {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomeSpotlightTour({
  isEmbedded = false,
  onDone,
}: {
  isEmbedded?: boolean;
  onDone: () => void;
}) {
  return isEmbedded ? (
    <EmbeddedNativeTourBridge onDone={onDone} />
  ) : (
    <WebPreviewSpotlightTour onDone={onDone} />
  );
}
