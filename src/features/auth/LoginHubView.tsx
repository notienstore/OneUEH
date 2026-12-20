import React from "react";
import { Check, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PortalIcon } from "@/components/PortalIcon";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Callout } from "@/components/ui/callout";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { resolveAllModules } from "@/catalog/catalogUtils";
import type { AuthProvider, LoginMethod } from "@/catalog/types";
import { ipcOpenExternal } from "@/lib/tauriApi";
import { cn } from "@/lib/utils";
import { useAppStore, type AuthProviderState } from "@/store/useAppStore";

interface LoginOption {
  method: LoginMethod;
  provider: AuthProvider;
  title: string;
  endpoint: string;
  icon: string;
}

const LOGIN_OPTIONS: LoginOption[] = [
  {
    method: "default",
    provider: "ueh",
    title: "Tài khoản UEH (mặc định)",
    endpoint: "loginst.ueh.edu.vn/signin",
    icon: "ShieldCheck",
  },
  {
    method: "sso",
    provider: "google",
    title: "UEH SSO / Google (@st.ueh.edu.vn)",
    endpoint: "loginst.ueh.edu.vn/signin-with-google",
    icon: "Mail",
  },
  {
    method: "microsoft",
    provider: "microsoft",
    title: "Microsoft Teams / 365 (@ueh.edu.vn)",
    endpoint: "loginst.ueh.edu.vn/signin-with-microsoft",
    icon: "Users",
  },
];

function formatTime(iso?: string): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

function StatusText({ state, lastAt }: { state: AuthProviderState; lastAt: string | null }) {
  if (state === "signed-in") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-success-text font-medium">
        <span className="h-1.5 w-1.5 rounded-full bg-success shrink-0" />
        Đã nhận diện{lastAt ? ` · ${lastAt}` : ""}
      </span>
    );
  }
  if (state === "needs-login") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
        <span className="h-1.5 w-1.5 rounded-full bg-ueh-gold shrink-0" />
        Cần đăng nhập lại
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35 shrink-0" />
      {lastAt ? lastAt : "Chưa kiểm tra"}
    </span>
  );
}

export function LoginHubView() {
  const {
    config,
    authState,
    authLastCheckedAt,
    setRoute,
    updateAuthSettings,
    startLoginFlow,
    refreshAuthSessions,
    openModule,
    clearBrowserSession,
  } = useAppStore();

  const [checking, setChecking] = React.useState(false);
  const [labelDraft, setLabelDraft] = React.useState(config.auth.accountLabel ?? "");

  React.useEffect(() => {
    setLabelDraft(config.auth.accountLabel ?? "");
  }, [config.auth.accountLabel]);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const checked = await refreshAuthSessions();
      toast.info(
        checked
          ? "Đã cập nhật trạng thái phiên."
          : "Mở 1 cổng UEH để kiểm tra cookie phiên."
      );
    } finally {
      setChecking(false);
    }
  };

  const quickPortals = React.useMemo(() => {
    const all = resolveAllModules(config);
    return ["student", "lms", "drs", "gmail", "teams"]
      .map((id) => all.find((m) => m.id === id))
      .filter((m): m is NonNullable<typeof m> => !!m);
  }, [config]);

  const preferred = config.auth.preferredMethod ?? "default";
  const signedInCount = (["ueh", "google", "microsoft"] as const).filter(
    (p) => authState[p] === "signed-in"
  ).length;
  const needsLoginCount = (["ueh", "google", "microsoft"] as const).filter(
    (p) => authState[p] === "needs-login"
  ).length;

  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-[760px] px-6 pb-12 pt-5 space-y-6">
        <PageHeroHeader
          title="Đăng nhập UEH"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Đăng nhập" },
          ]}
          onHomeClick={() => setRoute("home")}
        >
          <Button variant="outline" size="sm" onClick={() => void handleCheck()} disabled={checking}>
            <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
            Kiểm tra
          </Button>
          <Button size="sm" onClick={() => void startLoginFlow(preferred)}>
            Đăng nhập
          </Button>
        </PageHeroHeader>

        {/* At-a-glance session status summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-soft bg-surface-recessed px-4 py-2.5 text-[12.5px]">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <span
              className={cn(
                "h-2 w-2 rounded-full shrink-0",
                signedInCount > 0 ? "bg-success" : needsLoginCount > 0 ? "bg-ueh-gold" : "bg-muted-foreground/45"
              )}
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {signedInCount > 0
                ? `Đã nhận diện ${signedInCount}/3 phương thức đăng nhập`
                : needsLoginCount > 0
                  ? "Phiên đăng nhập cần xác nhận lại"
                  : "Chưa nhận diện phiên đăng nhập nào"}
            </span>
          </div>
          {authLastCheckedAt && (
            <span className="text-[11.5px] text-muted-foreground tabular-nums">
              Kiểm tra: {formatTime(authLastCheckedAt)}
            </span>
          )}
        </div>

        {/* Group 1: 3 login methods + quick portal links inside one clean card */}
        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
            Phương thức xác thực
          </h2>
          <Card className="divide-y divide-border-soft px-5">
            {LOGIN_OPTIONS.map((opt) => {
              const isPreferred = preferred === opt.method;
              const state = authState[opt.provider];
              const lastAt = formatTime(config.auth.lastSignedInAt?.[opt.provider]);

              return (
                <div key={opt.method} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <PortalIcon name={opt.icon} className="h-[22px] w-[22px] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium text-foreground truncate">
                        {opt.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span className="text-[11px] font-mono text-muted-foreground truncate">
                          {opt.endpoint}
                        </span>
                        <span className="text-muted-foreground/40 text-[11px]">·</span>
                        <StatusText state={state} lastAt={lastAt} />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPreferred) {
                          updateAuthSettings({ preferredMethod: opt.method });
                          toast.success(`Đã đặt "${opt.title}" làm mặc định`);
                        }
                      }}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-sm text-[11.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer px-1.5",
                        isPreferred
                          ? "text-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {isPreferred && <Check className="h-3 w-3" />}
                      {isPreferred ? "Mặc định" : "Chọn"}
                    </button>
                    <Button
                      size="sm"
                      variant={isPreferred ? "default" : "outline"}
                      onClick={() => void startLoginFlow(opt.method)}
                    >
                      Mở
                    </Button>
                  </div>
                </div>
              );
            })}

            {/* Inline bare quick-verify links — zero nested boxes */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="text-[11.5px] text-muted-foreground">Mở nhanh kiểm chứng:</span>
              <div className="flex flex-wrap items-center gap-3">
                {quickPortals.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => void openModule(mod)}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-foreground/85 hover:bg-surface-recessed hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer"
                  >
                    <PortalIcon name={mod.icon} className="h-4 w-4 shrink-0" />
                    <span>{mod.shortTitle}</span>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </section>

        {/* Group 2: Preferences & session control merged */}
        <section className="space-y-2">
          <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
            Phiên cục bộ
          </h2>
          <Card className="divide-y divide-border-soft px-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Nhãn gợi nhớ</p>
                <p className="text-[11.5px] text-muted-foreground">Tùy chọn, không phải mật khẩu.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Input
                  id="oneueh-account-label"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  placeholder="MSSV hoặc tên..."
                  className="h-8 w-44 text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    updateAuthSettings({ accountLabel: labelDraft.trim() });
                    toast.success("Đã lưu nhãn gợi nhớ");
                  }}
                >
                  Lưu
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Nhắc khi cần đăng nhập</p>
                <p className="text-[11.5px] text-muted-foreground">
                  Hiện gợi ý nhỏ khi tab quay về trang signin.
                </p>
              </div>
              <Switch
                checked={config.auth.autoDetectBanner}
                onCheckedChange={(v) => updateAuthSettings({ autoDetectBanner: v })}
                aria-label="Nhắc khi cần đăng nhập"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-foreground">Quản lý mật khẩu & đăng xuất</p>
                <p className="text-[11.5px] text-muted-foreground">
                  Phiên và mật khẩu DPAPI giữ qua mọi bản cập nhật.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => void ipcOpenExternal("https://matkhau.ueh.edu.vn")}
                >
                  Đổi MK UEH
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive border-border hover:border-destructive/40 hover:bg-destructive-soft/40"
                    >
                      Đăng xuất & xóa
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Đăng xuất khỏi mọi cổng UEH?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Đóng mọi tab và xóa cookie/cache WebView2 trên máy này. Ghim và liên kết riêng vẫn giữ nguyên.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Hủy</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:opacity-90"
                        onClick={() => void clearBrowserSession()}
                      >
                        Đăng xuất & xóa
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </Card>
        </section>

        <Callout
          tone="info"
          icon={<ShieldCheck className="h-4 w-4 text-primary" />}
          title={config.auth.accountLabel?.trim() || "Phiên đăng nhập lưu cục bộ an toàn (DPAPI)"}
        >
          <div className="flex items-center gap-3 pt-0.5">
            <Avatar className="h-7 w-7 rounded-sm border-border">
              <AvatarFallback className="text-[10.5px] bg-surface">
                {(config.auth.accountLabel?.trim() || "UEH").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <span>
              Tick “Duy trì đăng nhập” và đồng ý lưu mật khẩu trong WebView2. Phiên hết hạn phía server vẫn cần xác nhận lại.
              {authLastCheckedAt ? ` · Kiểm tra gần nhất: ${formatTime(authLastCheckedAt)}` : ""}
            </span>
          </div>
        </Callout>
      </div>
    </div>
  );
}
