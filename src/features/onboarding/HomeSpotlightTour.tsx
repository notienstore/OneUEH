import React from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

export const HOME_TOUR_STORAGE_KEY = "oneueh_home_tour_done_v1";

interface TourStep {
  selector: string;
  title: string;
  description: string;
  placement: "right" | "bottom" | "left" | "top";
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="home-search"]',
    title: "Tìm nhanh mọi cổng UEH",
    description:
      "Gõ tên cổng (Student, LMS, DRS, học phí, Quiz…) để lọc ngay trên trang chủ, hoặc nhấn Ctrl + K ở bất cứ đâu để mở thanh tìm kiếm nhanh.",
    placement: "bottom",
  },
  {
    selector: '[data-tour="home-cards"]',
    title: "Các mục sinh viên hay dùng nhất",
    description:
      "Gom gọn 4 nhóm thiết yếu: Đăng nhập, Học tập hằng ngày, Quiz/Rèn luyện và Thủ tục & Hỗ trợ. Bấm vào từng dòng là mở thẳng trang, không cần nhớ đường link.",
    placement: "left",
  },
  {
    selector: '[data-tour="nav-drawer"]',
    title: "Ngăn danh mục đầy đủ",
    description:
      "Chứa toàn bộ cổng thông tin UEH chia theo từng nhóm (Học tập, Khảo thí, Dịch vụ một cửa, Đời sống…). Bạn có thể ghim cổng hay dùng ra thanh bên trái.",
    placement: "right",
  },
  {
    selector: '[data-tour="nav-contacts"]',
    title: "Danh bạ liên hệ phòng ban",
    description:
      "Tra nhanh email, số điện thoại và thông tin phụ trách của các phòng ban UEH (Đào tạo, Khảo thí, Tài chính, DSA, IT…) khi cần hỗ trợ thủ tục.",
    placement: "right",
  },
  {
    selector: '[data-tour="rail-pinned"]',
    title: "Lối tắt đã ghim",
    description:
      "Các cổng bạn thường mở mỗi ngày nằm sẵn ở đây. Dấu chấm xanh nhỏ báo hiệu tab đó đang mở sẵn trong nền — bấm vào để chuyển ngay.",
    placement: "right",
  },
  {
    selector: '[data-tour="rail-add"]',
    title: "Thêm liên kết riêng",
    description:
      "Muốn gắn thêm web học tập hoặc công cụ cá nhân (Notion, Drive, ChatGPT…)? Bấm vào đây để tự thêm lối tắt riêng ngay trong OneUEH.",
    placement: "right",
  },
  {
    selector: '[data-tour="nav-personalize"]',
    title: "Cá nhân hóa bố cục",
    description:
      "Tùy chỉnh cổng nào được ghim, ẩn/hiện danh mục hoặc sắp xếp lại thứ tự hiển thị cho gọn mắt theo đúng nhu cầu học kỳ của bạn.",
    placement: "right",
  },
  {
    selector: '[data-tour="nav-settings"]',
    title: "Cài đặt, khóa app & cập nhật",
    description:
      "Vào đây để đặt mật khẩu khóa ứng dụng khi mở app, chỉnh thư mục tải xuống, kiểm tra bản cập nhật mới hoặc bấm \"Xem lại\" hướng dẫn ban đầu.",
    placement: "right",
  },
  {
    selector: '[data-tour="rail-auth"]',
    title: "Trung tâm Đăng nhập & Phiên",
    description:
      "Bấm vào đây để chọn 1 trong 3 cách đăng nhập (UEH, Google SSO, Microsoft Teams). Khi em đăng nhập xong, app tự đóng tab đăng nhập, đưa về Trang chủ và dùng chung phiên cho toàn bộ cổng UEH (vẫn lưu kể cả khi cập nhật app). Nếu dùng máy phòng lab, nhớ vào đây xóa phiên trước khi rời máy.",
    placement: "right",
  },
  {
    selector: '[data-tour="titlebar-downloads"]',
    title: "Quản lý tải xuống",
    description:
      "Mỗi khi tải tài liệu từ LMS hay cổng trường, bấm vào đây để xem danh sách tệp vừa tải và mở nhanh hoặc mở thư mục giống trình duyệt Chrome.",
    placement: "bottom",
  },
  {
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
const CARD_W = 308;
const GAP = 16;
const EST_CARD_H = 158;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function HomeSpotlightTour({ onDone }: { onDone: () => void }) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [showWelcome, setShowWelcome] = React.useState(false);
  const [targetRect, setTargetRect] = React.useState<Rect | null>(null);
  const [cardHeight, setCardHeight] = React.useState(EST_CARD_H);
  const cardRef = React.useRef<HTMLDivElement | null>(null);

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
    const el = document.querySelector<HTMLElement>(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [step.selector]);

  React.useLayoutEffect(() => {
    if (showWelcome) return;
    if (cardRef.current) {
      const h = cardRef.current.offsetHeight;
      if (h > 0 && Math.abs(h - cardHeight) > 2) setCardHeight(h);
    }
  }, [stepIndex, showWelcome, cardHeight]);

  React.useEffect(() => {
    if (showWelcome) return;
    measure();
    const raf = window.requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure, showWelcome]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showWelcome) {
        if (e.key === "Escape" || e.key === "Enter") finish();
        return;
      }
      if (e.key === "Escape") {
        finish();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (isLast) setShowWelcome(true);
        else setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!isFirst) setStepIndex((i) => Math.max(0, i - 1));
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
      >
        <div className="w-full max-w-[440px] overflow-hidden rounded-md border border-border bg-card shadow-lg">
          <div className="flex items-center justify-center gap-2.5 border-b border-border-soft py-3.5">
            <img
              src="/oneueh-logo.png"
              alt="OneUEH"
              draggable={false}
              className="h-7 w-7 rounded-md object-contain"
            />
            <span className="font-sans text-[16px] font-bold tracking-tight text-foreground">
              OneUEH
            </span>
          </div>

          <div className="px-7 pb-7 pt-5 text-center">
            <img
              src="/zeen-welcome.png"
              alt="Linh vật củ cải Zeen chào mừng"
              draggable={false}
              className="mx-auto h-[176px] w-auto object-contain select-none pointer-events-none"
            />

            <h2 className="mt-3 font-sans text-[21px] font-bold tracking-tight text-foreground leading-snug">
              Chào mừng em đến với OneUEH!
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              Mọi cổng học tập, điểm rèn luyện và tiện ích UEH đã sẵn sàng ngay trên máy em.
              Chúc em một học kỳ thật nhiều năng lượng, học tốt và đạt điểm thật cao nhé!
            </p>

            <button
              type="button"
              onClick={finish}
              className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-5 text-[13.5px] font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 transition-colors cursor-pointer"
            >
              <span>Bắt đầu sử dụng OneUEH</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const ch = cardHeight;

  // Compute card position tightly aligned to the target without sagging downward
  let cardLeft = vw / 2 - CARD_W / 2;
  let cardTop = vh / 2 - ch / 2;
  let placement = step.placement;

  if (targetRect) {
    const cx = targetRect.left + targetRect.width / 2;
    const cy = targetRect.top + targetRect.height / 2;

    if (placement === "bottom") {
      cardLeft = clamp(cx - CARD_W / 2, 16, vw - CARD_W - 16);
      cardTop = targetRect.top + targetRect.height + PAD + GAP;
      if (cardTop + ch > vh - 16) {
        placement = "top";
        cardTop = Math.max(16, targetRect.top - PAD - GAP - ch);
      }
    } else if (placement === "top") {
      cardLeft = clamp(cx - CARD_W / 2, 16, vw - CARD_W - 16);
      cardTop = targetRect.top - PAD - GAP - ch;
      if (cardTop < 16) {
        placement = "bottom";
        cardTop = Math.min(vh - ch - 16, targetRect.top + targetRect.height + PAD + GAP);
      }
    } else if (placement === "right") {
      cardLeft = targetRect.left + targetRect.width + PAD + GAP;
      cardTop = clamp(cy - ch / 2, 16, vh - ch - 16);
      if (cardLeft + CARD_W > vw - 16) {
        placement = "left";
        cardLeft = Math.max(16, targetRect.left - PAD - GAP - CARD_W);
      }
    } else if (placement === "left") {
      cardLeft = Math.max(16, targetRect.left - PAD - GAP - CARD_W);
      cardTop = clamp(cy - ch / 2, 16, vh - ch - 16);
    }
  }

  // Arrow pointing from card edge directly to target center
  const arrowStyle: React.CSSProperties = { position: "absolute" };
  let arrowNode: React.ReactNode = null;
  if (targetRect) {
    const tx = targetRect.left + targetRect.width / 2;
    const ty = targetRect.top + targetRect.height / 2;
    if (placement === "bottom") {
      const left = clamp(tx - cardLeft, 24, CARD_W - 24);
      arrowNode = (
        <svg
          width="18"
          height="11"
          viewBox="0 0 18 11"
          style={{ ...arrowStyle, top: -10, left: left - 9 }}
          className="text-card drop-shadow-sm"
          aria-hidden="true"
        >
          <path d="M9 0L18 11H0L9 0Z" fill="currentColor" />
        </svg>
      );
    } else if (placement === "top") {
      const left = clamp(tx - cardLeft, 24, CARD_W - 24);
      arrowNode = (
        <svg
          width="18"
          height="11"
          viewBox="0 0 18 11"
          style={{ ...arrowStyle, bottom: -10, left: left - 9 }}
          className="text-card drop-shadow-sm"
          aria-hidden="true"
        >
          <path d="M9 11L0 0H18L9 11Z" fill="currentColor" />
        </svg>
      );
    } else if (placement === "right") {
      const top = clamp(ty - cardTop, 22, ch - 22);
      arrowNode = (
        <svg
          width="11"
          height="18"
          viewBox="0 0 11 18"
          style={{ ...arrowStyle, left: -10, top: top - 9 }}
          className="text-card drop-shadow-sm"
          aria-hidden="true"
        >
          <path d="M0 9L11 0V18L0 9Z" fill="currentColor" />
        </svg>
      );
    } else if (placement === "left") {
      const top = clamp(ty - cardTop, 22, ch - 22);
      arrowNode = (
        <svg
          width="11"
          height="18"
          viewBox="0 0 11 18"
          style={{ ...arrowStyle, right: -10, top: top - 9 }}
          className="text-card drop-shadow-sm"
          aria-hidden="true"
        >
          <path d="M11 9L0 18V0L11 9Z" fill="currentColor" />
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
      {/* Dimmed backdrop — uses spotlight cutout when target is found */}
      {targetRect ? (
        <>
          <div className="absolute inset-0 bg-transparent" onClick={finish} />
          <div
            className="pointer-events-none fixed rounded-md ring-2 ring-ring transition-all duration-300 ease-out"
            style={{
              top: targetRect.top - PAD,
              left: targetRect.left - PAD,
              width: targetRect.width + PAD * 2,
              height: targetRect.height + PAD * 2,
              boxShadow: "0 0 0 9999px var(--scrim)",
            }}
          />
        </>
      ) : (
        <div
          className="absolute inset-0 bg-[var(--scrim)]"
          onClick={finish}
        />
      )}

      {/* Tooltip card with pointer arrow */}
      <div
        ref={cardRef}
        className="fixed z-[121] w-[308px] rounded-md border border-border bg-card p-4 shadow-lg transition-all duration-300 ease-out"
        style={{ top: cardTop, left: cardLeft }}
      >
        {arrowNode}

        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-ueh-orange-text">
              Bước {stepIndex + 1} / {TOUR_STEPS.length}
            </p>
            <h3 className="font-sans text-[15px] font-bold text-foreground leading-snug">
              {step.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={finish}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-recessed hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
            aria-label="Đóng hướng dẫn"
            title="Bỏ qua (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
          {step.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="rounded-sm text-[11.5px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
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
