import React from "react";
import { PortalIcon, ICON_CHOICES } from "@/components/PortalIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getOrderedCategories } from "@/catalog/catalogUtils";
import type { LayoutHint } from "@/catalog/types";
import { cn, isValidHttpUrl, normalizeUrl } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

const QUICK_ICONS = [
  "Globe",
  "Link2",
  "GraduationCap",
  "BookOpen",
  "Laptop",
  "Briefcase",
  "HeartHandshake",
  "Flame",
  "Mail",
  "MessageSquare",
  "CalendarPlus",
  "Lightbulb",
  "FlaskConical",
  "Map",
  "Building2",
  "FileText",
];

export function CustomLinkDialog() {
  const {
    config,
    customLinkModal,
    closeCustomLinkModal,
    addCustomLink,
    updateCustomLink,
  } = useAppStore();

  const editing = customLinkModal.editing;
  const categories = getOrderedCategories(config);

  const [title, setTitle] = React.useState("");
  const [url, setUrl] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("study");
  const [icon, setIcon] = React.useState("Globe");
  const [layoutHint, setLayoutHint] = React.useState<LayoutHint>("top-nav");
  const [openExternal, setOpenExternal] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (!customLinkModal.open) return;
    if (editing) {
      setTitle(editing.title);
      setUrl(editing.url);
      setDescription(editing.description ?? "");
      setCategoryId(editing.categoryId);
      setIcon(editing.icon || "Globe");
      setLayoutHint(editing.layoutHint || "top-nav");
      setOpenExternal(!!editing.openExternal);
    } else {
      setTitle("");
      setUrl("https://");
      setDescription("");
      setCategoryId("study");
      setIcon("Link2");
      setLayoutHint("top-nav");
      setOpenExternal(false);
    }
    setError("");
  }, [customLinkModal.open, editing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeUrl(url);
    if (!title.trim()) {
      setError("Vui lòng nhập tên hiển thị.");
      return;
    }
    if (!isValidHttpUrl(normalized)) {
      setError("Địa chỉ web không hợp lệ (chỉ chấp nhận https:// hoặc http://).");
      return;
    }
    const ok = editing
      ? updateCustomLink(editing.id, {
          title: title.trim(),
          url: normalized,
          description: description.trim() || undefined,
          categoryId,
          icon,
          layoutHint,
          openExternal,
        })
      : addCustomLink({
          title: title.trim(),
          url: normalized,
          description: description.trim() || undefined,
          categoryId,
          icon,
          layoutHint,
          openExternal,
        });
    if (ok) closeCustomLinkModal();
  };

  return (
    <Dialog
      open={customLinkModal.open}
      onOpenChange={(open) => {
        if (!open) closeCustomLinkModal();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Chỉnh sửa liên kết riêng" : "Thêm liên kết cá nhân"}
          </DialogTitle>
          <DialogDescription>
            Thêm trang web của khoa, CLB, nhóm lớp hoặc tài nguyên học tập để mở trực tiếp trong OneUEH.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cl-title">Tên hiển thị</Label>
            <Input
              id="cl-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Website Khoa BIT"
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cl-url">Địa chỉ URL</Label>
            <Input
              id="cl-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.ueh.edu.vn"
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cl-desc">Mô tả ngắn (tùy chọn)</Label>
            <Input
              id="cl-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú nhanh về trang này"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Danh mục</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.shortTitle}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Kiểu thanh điều hướng trang</Label>
              <Select value={layoutHint} onValueChange={(v) => setLayoutHint(v as LayoutHint)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="top-nav">Header trên</SelectItem>
                  <SelectItem value="left-nav">Menu trái</SelectItem>
                  <SelectItem value="minimal">Tối giản</SelectItem>
                  <SelectItem value="canvas">Toàn khung</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Biểu tượng</Label>
            <div className="grid grid-cols-8 gap-1.5">
              {QUICK_ICONS.filter((n) => ICON_CHOICES.includes(n)).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setIcon(name)}
                  className={cn(
                    "flex h-10 w-full items-center justify-center rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
                    icon === name
                      ? "bg-primary-soft border-ring"
                      : "bg-surface-recessed border-transparent hover:border-border hover:bg-surface-hover"
                  )}
                  aria-label={name}
                >
                  <PortalIcon name={name} className="h-[22px] w-[22px]" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md bg-surface-recessed px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-foreground">Luôn mở bằng trình duyệt ngoài</p>
              <p className="text-[11px] text-muted-foreground">
                Phù hợp cho trang cần tiện ích mở rộng hoặc bảo mật riêng.
              </p>
            </div>
            <Switch
              checked={openExternal}
              onCheckedChange={setOpenExternal}
              aria-label="Luôn mở bằng trình duyệt ngoài"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-destructive-text rounded-sm bg-destructive-soft px-3 py-2">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeCustomLinkModal}>
              Hủy
            </Button>
            <Button type="submit">{editing ? "Lưu thay đổi" : "Thêm liên kết"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
