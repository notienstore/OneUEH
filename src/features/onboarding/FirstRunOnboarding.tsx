import React from "react";
import { ArrowLeft, ArrowRight, Minus, X } from "lucide-react";
import { PortalIcon } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { ShieldCheck, KeyRound, AlertTriangle } from "lucide-react";
import { ipcWindowClose, ipcWindowDrag, ipcWindowMinimize, isDesktopHost } from "@/lib/tauriApi";
import type { LoginMethod } from "@/catalog/types";

export const ONBOARDING_STORAGE_KEY = "oneueh_onboarding_done_v1";

export type OnboardingTarget = "home" | LoginMethod;

interface FirstRunOnboardingProps {
  onFinish: (target: OnboardingTarget) => void;
}

const LOGIN_CHOICES: Array<{ method: LoginMethod; title: string; desc: string }> = [
  { method: "default", title: "Tài khoản sinh viên UEH", desc: "Mã sinh viên và mật khẩu UEH thông thường" },
  { method: "sso", title: "Google (@st.ueh.edu.vn)", desc: "Email sinh viên do trường cấp" },
  { method: "microsoft", title: "Microsoft Teams (@ueh.edu.vn)", desc: "Tài khoản Microsoft 365 của UEH" },
];

const TOTAL_STEPS = 4;

const SAFETY_NOTES: Array<{
  title: string;
  desc: string;
  tone: "neutral" | "info" | "warning";
  icon: "shield" | "key" | "alert";
}> = [
  {
    title: "OneUEH không thu thập dữ liệu của em",
    desc: "Không máy chủ theo dõi, không quảng cáo, không can thiệp hệ thống UEH. Mã nguồn công khai tại github.com/notienstore/OneUEH.",
    tone: "neutral",
    icon: "shield",
  },
  {
    title: "Đăng nhập một lần, lưu ngay trên máy",
    desc: "Hãy tick “Duy trì đăng nhập”. Cookie và mật khẩu chỉ lưu cục bộ (mã hóa bởi Windows), vẫn giữ nguyên khi cập nhật app.",
    tone: "info",
    icon: "key",
  },
  {
    title: "Thi cuối kỳ & máy dùng chung",
    desc: "Bài thi cuối kỳ cần phần mềm SEB riêng. Ngồi máy phòng lab, nhớ bấm Đăng xuất & xóa phiên khi dùng xong.",
    tone: "warning",
    icon: "alert",
  },
];

const HIGHLIGHT_PORTALS = [
  { icon: "GraduationCap", name: "Student Portal", note: "ĐKHP, TKB, bảng điểm" },
  { icon: "Laptop", name: "LMS", note: "Bài giảng & deadline" },
  { icon: "Activity", name: "Điểm rèn luyện (DRS)", note: "Theo dõi mỗi kỳ" },
  { icon: "HelpCircle", name: "Quiz UEH", note: "youthquiz.ueh.edu.vn" },
  { icon: "FileBadge2", name: "e-Service", note: "Giấy tờ một cửa" },
  { icon: "Mail", name: "Gmail & Teams", note: "Liên lạc lớp học" },
];

const EYEBROW = "text-[11px] font-semibold uppercase tracking-wider text-ueh-orange-text";

/** Mascot column: vertically centered with the copy (full-body poses only). */
function MascotColumn({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  return (
    <div className="flex items-center justify-center self-center pb-6">
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={`w-auto object-contain select-none pointer-events-none ${className}`}
      />
    </div>
  );
}

export function FirstRunOnboarding({ onFinish }: FirstRunOnboardingProps) {
  const [step, setStep] = React.useState(0);
  const isLast = step === TOTAL_STEPS - 1;

  const complete = (target: OnboardingTarget) => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    onFinish(target);
  };

  return (
    <div className="fixed inset-0 z-[950] flex flex-col items-center justify-center bg-background p-6 select-none">
      {isDesktopHost() && (
        <div
          onMouseDown={(e) => {
            if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
              void ipcWindowDrag();
            }
          }}
          className="fixed top-0 left-0 right-0 flex h-[38px] items-center justify-end z-10"
        >
          <button
            type="button"
            onClick={() => void ipcWindowMinimize()}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-surface-recessed hover:text-foreground transition-colors cursor-pointer"
            aria-label="Thu nhỏ"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void ipcWindowClose(true)}
            className="flex h-full w-10 items-center justify-center text-muted-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="w-full max-w-[680px] overflow-hidden rounded-md border border-border bg-card shadow-lg flex flex-col">
        {/* Centered brand mark — no skip, no step dots */}
        <div className="flex items-center justify-center gap-2.5 border-b border-border-soft px-6 py-3.5">
          <img
            src="/oneueh-logo.png"
            alt="OneUEH"
            data-logo-target
            draggable={false}
            className="h-8 w-8 rounded-md object-contain"
          />
          <span className="font-sans text-[16px] font-bold tracking-tight text-foreground">
            OneUEH
          </span>
        </div>

        {/* Step body: mascot column + content, every page has a mascot */}
        <div
          key={step}
          className="grid grid-cols-1 sm:grid-cols-[220px_1fr] items-center gap-x-6 px-7 pt-6 min-h-[320px] animate-fade-in"
        >
          {step === 0 && (
            <>
              <MascotColumn src="/zeen-welcome.png" alt="Zeen chào mừng" className="h-[210px]" />
              <div className="space-y-3 pb-6">
                <p className={EYEBROW}>Bước 01 · Chào mừng UEHers</p>
                <h1 className="font-sans text-[21px] font-bold tracking-tight text-foreground leading-snug text-balance">
                  Mọi cổng UEH, gọn trong một cửa sổ.
                </h1>
                <p className="text-[13px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">OneUEH</strong> là ứng dụng Windows gom sẵn Student Portal, LMS, DRS, Quiz UEH, học bổng, email và Teams vào một nơi — đỡ quên deadline, đỡ phải đăng nhập nhiều lần.
                </p>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <MascotColumn src="/zeen-eco.png" alt="Zeen nhắc lưu ý" className="h-[210px]" />
              <div className="space-y-3.5 pb-6">
                <div className="space-y-1">
                  <p className={EYEBROW}>Bước 02 · Cần lưu ý</p>
                  <h2 className="font-sans text-[20px] font-bold tracking-tight text-foreground leading-snug">
                    Vài điều em nên biết trước khi dùng
                  </h2>
                </div>
                <div className="space-y-2">
                  {SAFETY_NOTES.map((n) => (
                    <Callout
                      key={n.title}
                      tone={n.tone}
                      title={n.title}
                      className="px-3.5 py-2.5"
                      icon={
                        n.icon === "shield" ? (
                          <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                        ) : n.icon === "key" ? (
                          <KeyRound className="h-4 w-4 text-primary" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-ueh-orange-text" />
                        )
                      }
                    >
                      {n.desc}
                    </Callout>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <MascotColumn src="/zeen-plant.png" alt="Zeen trồng cây" className="h-[210px]" />
              <div className="space-y-3.5 pb-6">
                <div className="space-y-1">
                  <p className={EYEBROW}>Bước 03 · Tiện ích sẵn có</p>
                  <h2 className="font-sans text-[20px] font-bold tracking-tight text-foreground leading-snug">
                    Những cổng em sẽ dùng nhiều nhất
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                  {HIGHLIGHT_PORTALS.map((p) => (
                    <div
                      key={p.name}
                      className="flex items-center gap-2.5 py-2 border-b border-border-soft"
                    >
                      <PortalIcon name={p.icon} className="h-6 w-6 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-foreground truncate">{p.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{p.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                  Còn có <strong className="text-foreground">Liên hệ 16 phòng ban</strong>, nút <strong className="text-foreground">Tải xuống</strong>, tab trình duyệt tự do (<strong className="text-foreground">+</strong>) và tìm nhanh <strong className="text-foreground">Ctrl+K</strong>.
                </p>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <MascotColumn src="/zeen-mascot.png" alt="Zeen sẵn sàng" className="h-[210px]" />
              <div className="space-y-3.5 pb-6">
                <div className="space-y-1">
                  <p className={EYEBROW}>Bước 04 · Sẵn sàng khám phá</p>
                  <h2 className="font-sans text-[21px] font-bold tracking-tight text-foreground leading-snug text-balance">
                    Mọi thứ đã sẵn sàng cho em
                  </h2>
                </div>
                <p className="text-[13px] text-muted-foreground leading-relaxed">
                  Em có thể vào thẳng Trang chủ để làm quen từng chức năng trong OneUEH trước. App không bắt buộc đăng nhập ngay — lúc nào cần mở cổng trường, em chỉ cần bấm vào mục <span className="font-semibold text-foreground">Đăng nhập UEH</span> ở góc trái dưới.
                </p>
                <div className="divide-y divide-border-soft border-t border-b border-border-soft">
                  {LOGIN_CHOICES.map((c) => (
                    <div key={c.method} className="py-2">
                      <p className="text-[12.5px] font-semibold text-foreground">{c.title}</p>
                      <p className="text-[11.5px] text-muted-foreground">{c.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer controls: back / next only (no skip) */}
        <div className="flex items-center justify-between border-t border-border-soft px-6 py-3.5 bg-surface-recessed">
          <Button
            variant="ghost"
            size="sm"
            className={step === 0 ? "invisible" : ""}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại
          </Button>

          {!isLast ? (
            <Button size="sm" onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}>
              Tiếp theo
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button size="sm" onClick={() => complete("home")}>
              Vào Trang chủ & xem hướng dẫn
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
