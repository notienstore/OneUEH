import React from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Pencil, Pin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PortalIcon } from "@/components/PortalIcon";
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
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, UnderlineTabBar } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  getOrderedCategories,
  getPinnedIds,
  resolveAllModules,
} from "@/catalog/catalogUtils";
import {
  ipcPickJsonFile,
  ipcReadImportJson,
  ipcSaveJsonFile,
  ipcWriteExportJson,
  isDesktopHost,
} from "@/lib/tauriApi";
import { getHostname } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

function SortableRow({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 py-3 bg-card ${
        isDragging ? "rounded-md bg-surface-elevated shadow-md ring-1 ring-border px-2 -mx-2 opacity-95" : ""
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-muted-foreground/60 hover:text-foreground p-0.5 touch-none"
        aria-label="Kéo để sắp xếp"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      {children}
    </div>
  );
}

export function PersonalizeView() {
  const {
    config,
    setRoute,
    setPinnedOrder,
    togglePin,
    setCategoryOrder,
    toggleCategoryHidden,
    toggleModuleHidden,
    openCustomLinkModal,
    deleteCustomLink,
    exportConfigJson,
    importConfigJson,
    resetAllConfig,
  } = useAppStore();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const allModules = resolveAllModules(config);
  const categories = getOrderedCategories(config);
  const pinnedIds = getPinnedIds(config).filter((id) => allModules.some((m) => m.id === id));
  const [importText, setImportText] = React.useState("");
  const [activeTab, setActiveTab] = React.useState("pins");

  const handlePinnedDragEnd = (ev: DragEndEvent) => {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const oldIndex = pinnedIds.indexOf(String(active.id));
    const newIndex = pinnedIds.indexOf(String(over.id));
    if (oldIndex !== -1 && newIndex !== -1) {
      setPinnedOrder(arrayMove(pinnedIds, oldIndex, newIndex));
    }
  };

  const handleCatDragEnd = (ev: DragEndEvent) => {
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const ids = categories.map((c) => c.id);
    const oldIndex = ids.indexOf(String(active.id));
    const newIndex = ids.indexOf(String(over.id));
    if (oldIndex !== -1 && newIndex !== -1) {
      setCategoryOrder(arrayMove(ids, oldIndex, newIndex));
    }
  };

  const handleExport = async () => {
    const json = exportConfigJson();
    if (!isDesktopHost()) {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "oneueh-config.json";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Đã xuất oneueh-config.json");
      return;
    }
    try {
      const path = await ipcSaveJsonFile("oneueh-config.json");
      if (!path) return;
      await ipcWriteExportJson(path, json);
      toast.success("Đã xuất JSON cấu hình");
    } catch (err) {
      toast.error(`Không thể xuất tệp: ${String(err)}`);
    }
  };

  const handlePickJson = async () => {
    if (!isDesktopHost()) return;
    try {
      const selected = await ipcPickJsonFile();
      if (!selected) return;
      const content = await ipcReadImportJson(selected);
      if (importConfigJson(content)) {
        setImportText("");
      } else {
        setImportText(content);
      }
    } catch (err) {
      toast.error(`Không thể nhập tệp: ${String(err)}`);
    }
  };

  return (
    <div className="h-full overflow-y-auto custom-scrollbar">
      <div className="mx-auto max-w-[760px] px-6 pb-12 pt-5 space-y-5">
        <PageHeroHeader
          title="Cá nhân hóa"
          breadcrumbs={[
            { label: "Trang chủ", onClick: () => setRoute("home") },
            { label: "Cá nhân hóa" },
          ]}
          onHomeClick={() => setRoute("home")}
        >
          <Button size="sm" onClick={() => openCustomLinkModal(null)}>
            <Plus className="h-4 w-4" />
            Thêm liên kết
          </Button>
        </PageHeroHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="border-b border-border">
            <UnderlineTabBar
              value={activeTab}
              onChange={setActiveTab}
              layoutId="personalize-tab-underline"
              ariaLabel="Nhóm cá nhân hóa"
              items={[
                { id: "pins", label: `Đã ghim (${pinnedIds.length})` },
                { id: "categories", label: `Danh mục (${categories.length})` },
                { id: "portals", label: `Tất cả cổng (${allModules.length})` },
                { id: "custom", label: `Liên kết (${config.customLinks.length})` },
                { id: "backup", label: "Sao lưu" },
              ]}
            />
          </div>

          {/* Pinned Drag & Drop — flat hairline rows inside 1 card */}
          <TabsContent value="pins">
            <Card className="px-5 py-1">
              {pinnedIds.length === 0 ? (
                <EmptyState
                  icon={<Pin className="h-8 w-8" />}
                  title="Chưa có trang nào được ghim"
                  description="Chuyển sang thẻ Tất cả cổng hoặc chuột phải vào một cổng trên Trang chủ để ghim nhanh lên thanh điều hướng."
                  className="py-10"
                />
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handlePinnedDragEnd}
                >
                  <SortableContext items={pinnedIds} strategy={verticalListSortingStrategy}>
                    <div className="divide-y divide-border-soft">
                      {pinnedIds.map((id) => {
                        const mod = allModules.find((m) => m.id === id);
                        if (!mod) return null;
                        return (
                          <SortableRow key={id} id={id}>
                            <PortalIcon name={mod.icon} className="h-5 w-5 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-medium text-foreground truncate">
                                {mod.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground font-mono truncate">
                                {mod.url ? getHostname(mod.url) : "Nội bộ"}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-foreground"
                              onClick={() => togglePin(id)}
                            >
                              Bỏ ghim
                            </Button>
                          </SortableRow>
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </Card>
          </TabsContent>

          {/* Categories Drag & Drop + Toggle — no nested card boxes or gray chips */}
          <TabsContent value="categories">
            <Card className="px-5 py-1">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleCatDragEnd}
              >
                <SortableContext
                  items={categories.map((c) => c.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="divide-y divide-border-soft">
                    {categories.map((cat) => (
                      <SortableRow key={cat.id} id={cat.id}>
                        <span
                          className="h-2 w-2 rounded-full shrink-0 opacity-75"
                          style={{ backgroundColor: cat.accentHex }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-medium text-foreground truncate">
                            {cat.title}
                            {cat.defaultHidden && (
                              <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                                ẩn sẵn
                              </span>
                            )}
                          </p>
                          <p className="text-[11.5px] text-muted-foreground truncate">
                            {cat.description}
                          </p>
                        </div>
                        <Switch
                          checked={!cat.hidden}
                          onCheckedChange={() => toggleCategoryHidden(cat.id)}
                          aria-label={`Hiển thị nhóm ${cat.title}`}
                        />
                      </SortableRow>
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            </Card>
          </TabsContent>

          {/* All portals — flat hairline list, calm ghost icon buttons */}
          <TabsContent value="portals">
            <Card className="px-5 divide-y divide-border-soft">
              {allModules.map((mod) => (
                <div key={mod.id} className="flex items-center gap-3 py-2.5">
                  <PortalIcon name={mod.icon} className="h-5 w-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium text-foreground truncate">{mod.title}</p>
                    <p className="text-[11px] font-mono text-muted-foreground truncate">
                      {mod.url ? getHostname(mod.url) : "Nội bộ"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePin(mod.id)}
                    aria-label={mod.pinned ? `Bỏ ghim ${mod.title}` : `Ghim ${mod.title}`}
                    title={mod.pinned ? "Bỏ ghim khỏi thanh điều hướng" : "Ghim lên thanh điều hướng"}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer ${
                      mod.pinned
                        ? "text-foreground font-semibold hover:bg-surface-recessed"
                        : "text-muted-foreground hover:text-foreground hover:bg-surface-recessed"
                    }`}
                  >
                    <Pin className={`h-3 w-3 ${mod.pinned ? "fill-current text-ueh-gold-text" : ""}`} />
                    {mod.pinned ? "Đã ghim" : "Ghim"}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleModuleHidden(mod.id)}
                    className={`flex h-7 w-7 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer ${
                      mod.homeHidden
                        ? "text-muted-foreground/50 hover:text-foreground hover:bg-surface-recessed"
                        : "text-foreground/75 hover:bg-surface-recessed"
                    }`}
                    title={mod.homeHidden ? "Hiện trên Trang chủ" : "Ẩn khỏi Trang chủ"}
                    aria-label={mod.homeHidden ? `Hiện ${mod.title}` : `Ẩn ${mod.title}`}
                  >
                    {mod.homeHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              ))}
            </Card>
          </TabsContent>

          {/* Custom links CRUD — flat hairline list */}
          <TabsContent value="custom">
            <Card className="px-5 py-1">
              {config.customLinks.length === 0 ? (
                <EmptyState
                  icon={
                    <img
                      src="/zeen-icons/zeen-point.png"
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="h-[88px] w-[88px] object-contain select-none pointer-events-none"
                    />
                  }
                  title="Chưa có liên kết riêng"
                  description="Thêm các trang web học tập, Drive nhóm, hoặc cổng cá nhân để mở nhanh ngay trong OneUEH."
                  className="py-10"
                  action={
                    <Button variant="outline" size="sm" onClick={() => openCustomLinkModal(null)}>
                      <Plus className="h-3.5 w-3.5" />
                      Thêm liên kết
                    </Button>
                  }
                />
              ) : (
                <div className="divide-y divide-border-soft">
                  {config.customLinks.map((link) => {
                    const isPinned = pinnedIds.includes(link.id);
                    return (
                      <div key={link.id} className="flex items-center gap-3 py-3">
                        <PortalIcon name={link.icon} className="h-5 w-5 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-medium text-foreground truncate">
                            {link.title}
                          </p>
                          <p className="text-[11px] font-mono text-muted-foreground truncate">
                            {link.openExternal ? `${link.url} · Mở ngoài` : link.url}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePin(link.id)}
                          aria-label={isPinned ? `Bỏ ghim ${link.title}` : `Ghim ${link.title}`}
                          title={isPinned ? "Bỏ ghim khỏi thanh điều hướng" : "Ghim lên thanh điều hướng"}
                          className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer ${
                            isPinned
                              ? "text-foreground font-semibold hover:bg-surface-recessed"
                              : "text-muted-foreground hover:text-foreground hover:bg-surface-recessed"
                          }`}
                        >
                          <Pin className={`h-3 w-3 ${isPinned ? "fill-current text-ueh-gold-text" : ""}`} />
                          {isPinned ? "Đã ghim" : "Ghim"}
                        </button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openCustomLinkModal(link)}
                          aria-label="Sửa"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => deleteCustomLink(link.id)}
                          aria-label="Xóa"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </TabsContent>

          {/* Backup JSON Export / Import */}
          <TabsContent value="backup">
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] text-muted-foreground">
                  Xuất/nhập ghim, danh mục và liên kết riêng dạng JSON.
                </p>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => void handleExport()}>
                    Xuất JSON
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setImportText(exportConfigJson());
                      toast.success("Đã nạp JSON hiện tại");
                    }}
                  >
                    Xem JSON
                  </Button>
                  {isDesktopHost() && (
                    <Button variant="ghost" size="sm" onClick={() => void handlePickJson()}>
                      Chọn tệp…
                    </Button>
                  )}
                </div>
              </div>

              <Textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                placeholder="Dán JSON cấu hình tại đây..."
                className="font-mono text-xs"
              />

              <div className="flex items-center justify-between gap-2">
                <Button
                  size="sm"
                  disabled={!importText.trim()}
                  onClick={() => {
                    if (importConfigJson(importText)) setImportText("");
                  }}
                >
                  Áp dụng JSON
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-destructive-soft/50"
                    >
                      Khôi phục mặc định
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Khôi phục mặc định?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Đặt lại ghim, thứ tự danh mục, trang ẩn và xóa liên kết riêng.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Hủy</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:opacity-90"
                        onClick={() => void resetAllConfig()}
                      >
                        Khôi phục
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
