import React from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Callout } from "@/components/ui/callout";
import { Kbd } from "@/components/ui/kbd";
import { PageHeroHeader } from "@/components/ui/PageHeroHeader";
import { UnderlineTabBar } from "@/components/ui/tabs";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ipcDisableAppLock,
  ipcGetAppInfo,
  ipcGetAppLockStatus,
  ipcOpenConfigFolder,
  ipcSetAppLockPassword,
  type AppInfo,
  type AppLockStatus,
} from "@/lib/tauriApi";
import { checkForAppUpdate, openUpdateDownload, type UpdateInfo } from "@/lib/updater";
import { useAppStore } from "@/store/useAppStore";

type SettingsPane = "general" | "security" | "about";
const SETTINGS_PANE_KEY = "oneueh_settings_pane_v1";

const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["Ctrl", "K"], label: "Tìm nhanh cổng & thao tác" },
  { keys: ["Ctrl", "F"], label: "Lọc nhanh trong trang hiện tại" },
  { keys: ["Ctrl", "T"], label: "Mở tab trình duyệt mới" },
  { keys: ["Ctrl", "W"], label: "Đóng tab đang xem" },
  { keys: ["Ctrl", "Tab"], label: "Chuyển vòng giữa các tab đang mở" },
  { keys: ["Ctrl", "1–9"], label: "Chuyển nhanh đến tab theo vị trí" },
  { keys: ["Ctrl", "R"], label: "Tải lại trang (hoặc F5)" },
  { keys: ["Alt", "S"], label: "Thu gọn / mở rộng thanh trái" },
  { keys: ["Alt", "T"], label: "Tự ẩn / hiện thanh tab trên" },
  { keys: ["F11"], label: "Bật / tắt Chế độ tập trung" },
  { keys: ["Ctrl", ","], label: "Mở Cài đặt" },
];

export function SettingsView() {
  const {
    config,
    setRoute,
    updatePreferences,
    clearBrowserSession,
    resetAllConfig,
  } = useAppStore();
  const [pane, setPane] = React.useState<SettingsPane>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_PANE_KEY);
      if (saved === "general" || saved === "security" || saved === "about") return saved;
    } catch {
      // ignore storage errors
    }
    return "general";
  });
  const [info, setInfo] = React.useState<AppInfo | null>(null);
  const [lockStatus, setLockStatus] = React.useState<AppLockStatus | null>(null);
  const [lockDialogMode, setLockDialogMode] = React.useState<"set" | "disable" | null>(null);
  const [currentPwd, setCurrentPwd] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [confirmPwd, setConfirmPwd] = React.useState("");
  const [showPwd, setShowPwd] = React.useState(false);
  const [lockError, setLockError] = React.useState<string | null>(null);
  const [lockBusy, setLockBusy] = React.useState(false);
  const [checkingUpdate, setCheckingUpdate] = React.useState(false);
  const [updateInfo, setUpdateInfo] = React.useState<UpdateInfo | null>(null);

  const selectPane = (next: SettingsPane) => {
    setPane(next);
    try {
      localStorage.setItem(SETTINGS_PANE_KEY, next);
    } catch {
      // ignore
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      setUpdateInfo(res);
      if (res.hasUpdate) {
        toast.info(`Đã có phiên bản mới OneUEH v${res.latestVersion}!`);
      } else {
        toast.success(`Bạn đang dùng bản mới nhất (v${res.currentVersion}).`);
      }
    } catch {
      toast.error("Không thể kiểm tra cập nhật lúc này.");
    } finally {
      setCheckingUpdate(false);
    }
  };

  React.useEffect(() => {
    void ipcGetAppInfo().then(setInfo);
    void ipcGetAppLockStatus().then(setLockStatus);
  }, []);

  const openLockDialog = (mode: "set" | "disable") => {
    setCurrentPwd("");
    setNewPwd("");
    setConfirmPwd("");
    setShowPwd(false);
    setLockError(null);
    setLockDialogMode(mode);
  };

  const handleSaveLock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    if (lockDialogMode === "set") {
      if (newPwd.length < 4) {
        setLockError("Mật khẩu cần ít nhất 4 ký tự.");
        return;
      }
      if (newPwd !== confirmPwd) {
        setLockError("Mật khẩu nhập lại không khớp.");
        return;
      }
      setLockBusy(true);
      try {
        const res = await ipcSetAppLockPassword(lockStatus?.enabled ? currentPwd : null, newPwd);
        setLockStatus(res);
        setLockDialogMode(null);
        toast.success(lockStatus?.enabled ? "Đã đổi mật khẩu khóa" : "Đã bật khóa ứng dụng");
      } catch (err) {
        setLockError(String(err));
      } finally {
        setLockBusy(false);
      }
    } else if (lockDialogMode === "disable") {
      if (!currentPwd) {
        setLockError("Nhập mật khẩu hiện tại để tắt khóa.");
        return;
      }
      setLockBusy(true);
      try {
        const res = await ipcDisableAppLock(currentPwd);
        setLockStatus(res);
        setLockDialogMode(null);
        toast.success("Đã tắt khóa ứng dụng");
      } catch (err) {
        setLockError(String(err));
      } finally {
        setLockBusy(false);
      }
    }
  };

  const prefs = config.preferences;

  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-[760px] px-6 pb-12 pt-5 space-y-6">
        <PageHeroHeader
          title="Cài đặt"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Cài đặt" },
          ]}
          onHomeClick={() => setRoute("home")}
        />

        {/* Unified underline tab bar */}
        <div className="border-b border-border">
          <UnderlineTabBar
            value={pane}
            layoutId="settings-tab-underline"
            ariaLabel="Nhóm cài đặt"
            onChange={selectPane}
            items={[
              { id: "general", label: "Giao diện & Hành vi" },
              { id: "security", label: "Bảo mật & Dữ liệu" },
              { id: "about", label: "Phím tắt & Giới thiệu" },
            ]}
          />
        </div>

        {pane === "general" && (
          <div className="space-y-6">
            <section className="space-y-2">
              <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
                Giao diện
              </h2>
              <Card className="divide-y divide-border-soft px-5">
                <Row title="Chủ đề" note="Áp dụng toàn bộ khung ứng dụng.">
                  <Segmented
                    value={prefs.theme}
                    options={[
                      { id: "light", label: "Sáng" },
                      { id: "dark", label: "Tối" },
                      { id: "system", label: "Hệ thống" },
                    ]}
                    onChange={(v) => updatePreferences({ theme: v })}
                  />
                </Row>

                <SwitchRow
                  title="Mở rộng thanh điều hướng"
                  note="Hiện tên đầy đủ cả khi mở web (Alt+S)."
                  checked={prefs.railExpanded}
                  onCheckedChange={(v) => updatePreferences({ railExpanded: v })}
                />

                <SwitchRow
                  title="Thanh gọn hẹp (62px)"
                  note="Dùng khi thu gọn thanh trái."
                  checked={prefs.compactRail}
                  onCheckedChange={(v) => updatePreferences({ compactRail: v })}
                />
              </Card>
            </section>

            <section className="space-y-2">
              <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
                Cửa sổ & Tab
              </h2>
              <Card className="divide-y divide-border-soft px-5">
                <SwitchRow
                  title="Chế độ tập trung (F11)"
                  note="Cho trang bản đồ và toàn khung."
                  checked={prefs.adaptiveLayout}
                  onCheckedChange={(v) => updatePreferences({ adaptiveLayout: v })}
                />

                <SwitchRow
                  title="Khôi phục tab gần nhất"
                  note="Chỉ tải khi bạn nhấn vào tab."
                  checked={prefs.restoreLastTabs}
                  onCheckedChange={(v) => updatePreferences({ restoreLastTabs: v })}
                />

                <SwitchRow
                  title="Thu xuống khay khi đóng"
                  note="Chạy nền; chuột phải để thoát hẳn."
                  checked={prefs.closeToTray}
                  onCheckedChange={(v) => updatePreferences({ closeToTray: v })}
                />

                <Row title="Tab sống tối đa" note="Tab cũ tự giải phóng RAM.">
                  <Segmented
                    value={String(prefs.maxLiveViews)}
                    options={[
                      { id: "4", label: "4" },
                      { id: "6", label: "6" },
                      { id: "8", label: "8" },
                    ]}
                    onChange={(v) => updatePreferences({ maxLiveViews: Number(v) })}
                  />
                </Row>
              </Card>
            </section>

            <section className="space-y-2">
              <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
                Ứng dụng & Cập nhật
              </h2>
              <Card className="divide-y divide-border-soft px-5">
                <Row title="Tải xuống" note="Lịch sử tải, thư mục lưu và thông báo.">
                  <Button variant="outline" size="sm" onClick={() => setRoute("downloads")}>
                    Mở quản lý tải
                  </Button>
                </Row>

                <Row title="Hướng dẫn ban đầu" note="Xem lại giới thiệu hoặc 11 bước hướng dẫn nhanh.">
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => window.dispatchEvent(new CustomEvent("oneueh:replay-tour"))}
                    >
                      Hướng dẫn nhanh
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        localStorage.removeItem("oneueh_onboarding_done_v1");
                        localStorage.removeItem("oneueh_home_tour_done_v1");
                        window.location.reload();
                      }}
                    >
                      Xem lại tất cả
                    </Button>
                  </div>
                </Row>

                <Row
                  title="Cập nhật ứng dụng"
                  note={
                    updateInfo?.hasUpdate
                      ? `Có bản mới v${updateInfo.latestVersion} (hiện tại v${updateInfo.currentVersion}).`
                      : `Hiện tại: v${info?.version ?? "2.0.10"} · kiểm tra qua Supabase / GitHub.`
                  }
                >
                  <div className="flex items-center gap-2 shrink-0">
                    {updateInfo?.hasUpdate && (
                      <Button size="sm" onClick={() => void openUpdateDownload(updateInfo)}>
                        Tải v{updateInfo.latestVersion}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={checkingUpdate}
                      onClick={() => void handleCheckUpdate()}
                    >
                      {checkingUpdate ? "Đang kiểm tra…" : "Kiểm tra"}
                    </Button>
                  </div>
                </Row>
              </Card>
            </section>
          </div>
        )}

        {pane === "security" && (
          <div className="space-y-4">
            <Card className="divide-y divide-border-soft px-5">
              <Row
                title="Khóa ứng dụng"
                note={
                  lockStatus?.enabled
                    ? "Đang bật · hỏi 1 lần mỗi lần mở app."
                    : "Đang tắt · đặt mật khẩu mở app cục bộ."
                }
              >
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => openLockDialog("set")}>
                    {lockStatus?.enabled ? "Đổi mật khẩu" : "Đặt mật khẩu"}
                  </Button>
                  {lockStatus?.enabled && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-destructive-soft/50"
                      onClick={() => openLockDialog("disable")}
                    >
                      Tắt
                    </Button>
                  )}
                </div>
              </Row>

              <Row title="Cấu hình cục bộ" note="Không can thiệp hệ thống UEH.">
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => void ipcOpenConfigFolder()}>
                    Mở thư mục
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-muted-foreground">
                        Đặt lại
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Khôi phục mặc định?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Đặt lại ghim, thứ tự danh mục, cài đặt và xóa liên kết riêng.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Hủy</AlertDialogCancel>
                        <AlertDialogAction
                          className="bg-destructive text-destructive-foreground hover:opacity-90"
                          onClick={() => void resetAllConfig()}
                        >
                          Đặt lại
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </Row>

              <Row title="Phiên đăng nhập WebView2" note="Cookie và mật khẩu lưu cục bộ trên máy.">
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
                      <AlertDialogTitle>Đăng xuất toàn bộ cổng UEH?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Đóng mọi tab và xóa cookie/cache WebView2 trên máy này. Ghim, hướng dẫn và liên kết riêng vẫn giữ nguyên.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Hủy</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:opacity-90"
                        onClick={() => void clearBrowserSession()}
                      >
                        Xóa ngay
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </Row>
            </Card>

            <Callout
              tone="neutral"
              icon={<ShieldCheck className="h-4 w-4 text-primary" />}
              title="Cam kết quyền riêng tư"
            >
              OneUEH không có máy chủ theo dõi, không gửi/bán dữ liệu, không gắn quảng cáo hay can thiệp hệ thống gốc của UEH. Cấu hình và phiên đăng nhập chỉ lưu cục bộ tại{" "}
              <code className="font-mono text-[11px]" data-selectable="true">
                {info?.configPath ?? "%APPDATA%\\OneUEH\\config.json"}
              </code>
              .
            </Callout>
          </div>
        )}

        {pane === "about" && (
          <div className="space-y-6">
            <section className="space-y-2">
              <h2 className="text-[12px] font-semibold text-muted-foreground px-1">
                Phím tắt nhanh
              </h2>
              <Card className="divide-y divide-border-soft px-5">
                {SHORTCUTS.map((s) => (
                  <div key={s.label} className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-[13px] text-foreground">{s.label}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {s.keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </Card>
            </section>

            <Callout
              tone="neutral"
              title={`OneUEH v${info?.version ?? "2.0.10"} · .NET 10 WPF · WebView2`}
            >
              <p>
                Gom các cổng web chính thức của UEH (học tập, thi cử, thủ tục, email, Teams) vào một cửa sổ gọn nhẹ, dùng chung phiên đăng nhập để sinh viên truy cập nhanh.
              </p>
              <p className="mt-1.5 font-mono text-[11px]" data-selectable="true">
                {info?.configPath ?? "%APPDATA%\\OneUEH\\config.json"}
              </p>
              <p className="mt-1.5 text-[11px]">
                Phase 2 (chưa kích hoạt): Cộng đồng, nhắn tin nhóm và đồng bộ qua Supabase.
              </p>
            </Callout>
          </div>
        )}

        <Dialog open={lockDialogMode !== null} onOpenChange={(o) => !o && setLockDialogMode(null)}>
          <DialogContent className="max-w-md">
            <form onSubmit={(e) => void handleSaveLock(e)} className="space-y-4">
              <DialogHeader>
                <DialogTitle>
                  {lockDialogMode === "disable"
                    ? "Tắt khóa ứng dụng"
                    : lockStatus?.enabled
                      ? "Đổi mật khẩu"
                      : "Đặt mật khẩu khóa app"}
                </DialogTitle>
                <DialogDescription>
                  {lockDialogMode === "disable"
                    ? "Nhập mật khẩu hiện tại để tắt khóa."
                    : "Tối thiểu 4 ký tự, hỏi 1 lần mỗi lần mở app."}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                {(lockStatus?.enabled || lockDialogMode === "disable") && (
                  <div className="space-y-1.5">
                    <Label htmlFor="lock-current">Mật khẩu hiện tại</Label>
                    <Input
                      id="lock-current"
                      type={showPwd ? "text" : "password"}
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      autoFocus
                    />
                  </div>
                )}

                {lockDialogMode === "set" && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="lock-new">Mật khẩu mới</Label>
                      <Input
                        id="lock-new"
                        type={showPwd ? "text" : "password"}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        autoFocus={!lockStatus?.enabled}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="lock-confirm">Nhập lại mật khẩu</Label>
                      <Input
                        id="lock-confirm"
                        type={showPwd ? "text" : "password"}
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showPwd ? "Ẩn" : "Hiện"} mật khẩu
                </button>

                {lockError && <p className="text-xs font-medium text-destructive-text">{lockError}</p>}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setLockDialogMode(null)}>
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant={lockDialogMode === "disable" ? "destructive" : "default"}
                  disabled={lockBusy}
                >
                  {lockBusy ? "Đang lưu..." : lockDialogMode === "disable" ? "Tắt khóa" : "Lưu"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function Row({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-foreground">{title}</p>
        {note && <p className="text-[11.5px] text-muted-foreground leading-snug mt-0.5">{note}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SwitchRow({
  title,
  note,
  checked,
  onCheckedChange,
}: {
  title: string;
  note?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <Row title={title} note={note}>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label={title} />
    </Row>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <div className="inline-flex h-8 items-center gap-0.5 rounded-md bg-surface-recessed p-0.5">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`h-7 rounded-sm px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer ${
            value === opt.id
              ? "bg-surface-elevated text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
