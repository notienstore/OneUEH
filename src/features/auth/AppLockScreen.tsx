import React from "react";
import { Eye, EyeOff, Lock, Minus, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ipcUnlockApp,
  ipcWindowClose,
  ipcWindowDrag,
  ipcWindowMinimize,
  ipcWindowToggleMaximize,
  type AppLockStatus,
} from "@/lib/tauriApi";

export function AppLockScreen({
  initialCooldownSecs = 0,
  onUnlocked,
}: {
  initialCooldownSecs?: number;
  onUnlocked: (status: AppLockStatus) => void;
}) {
  const [password, setPassword] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(
    initialCooldownSecs > 0
      ? `Vui lòng đợi ${initialCooldownSecs} giây trước khi thử lại.`
      : null
  );
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const status = await ipcUnlockApp(password);
      if (status.unlocked) {
        setPassword("");
        onUnlocked(status);
      } else {
        setError("Mật khẩu không đúng. Vui lòng thử lại.");
        inputRef.current?.select();
      }
    } catch (err) {
      setError(String(err));
      inputRef.current?.select();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-background text-foreground select-none">
      {/* Minimal frameless titlebar with native WPF drag + window controls */}
      <div
        onMouseDown={(e) => {
          if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
            void ipcWindowDrag();
          }
        }}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest("button")) {
            void ipcWindowToggleMaximize();
          }
        }}
        className="flex h-[40px] items-center justify-end shrink-0"
      >
        <div className="flex items-center h-full">
          <button
            type="button"
            onClick={() => void ipcWindowMinimize()}
            className="flex h-full w-11 items-center justify-center text-muted-foreground hover:bg-surface-recessed hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors cursor-pointer"
            aria-label="Thu nhỏ"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void ipcWindowToggleMaximize()}
            className="flex h-full w-11 items-center justify-center text-muted-foreground hover:bg-surface-recessed hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors cursor-pointer"
            aria-label="Phóng to / Khôi phục"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => void ipcWindowClose(true)}
            className="flex h-full w-11 items-center justify-center text-muted-foreground hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring transition-colors cursor-pointer"
            aria-label="Thoát OneUEH"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Centered calm unlock card */}
      <div className="flex flex-1 items-center justify-center p-6">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="w-full max-w-[360px] rounded-xl border border-border bg-card p-7 shadow-modal space-y-5 animate-scale-in"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <img
              src="/oneueh-logo.png"
              alt="OneUEH"
              className="h-14 w-14 rounded-md object-cover ring-1 ring-border shadow-sm"
            />
            <div className="space-y-1">
              <h1 className="font-sans text-xl font-bold tracking-tight text-foreground">
                OneUEH đang khóa
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Nhập mật khẩu 1 lần để mở phiên làm việc. Chỉ yêu cầu lại sau khi bạn đóng hẳn và mở lại ứng dụng.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="relative">
              <Lock className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                ref={inputRef}
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu ứng dụng..."
                className="h-10 pl-9 pr-10 text-sm"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-recessed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>

            {error && (
              <p className="text-xs font-medium text-destructive-text">{error}</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full h-10"
            disabled={!password || submitting}
          >
            {submitting ? "Đang kiểm tra..." : "Mở khóa"}
          </Button>

          <p className="text-[11px] text-center text-muted-foreground/80 leading-relaxed">
            Quên mật khẩu? Xóa mục <code className="font-mono">appLock</code> trong{" "}
            <code className="font-mono">%APPDATA%\OneUEH\config.json</code>.
          </p>
        </form>
      </div>
    </div>
  );
}
