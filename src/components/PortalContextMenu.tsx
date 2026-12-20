import React from "react";
import { Copy, ExternalLink, Eye, EyeOff, Pencil, Pin, Play } from "lucide-react";
import { toast } from "sonner";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import type { ResolvedModule } from "@/catalog/types";
import { ipcOpenExternal } from "@/lib/tauriApi";
import { useAppStore } from "@/store/useAppStore";

interface PortalContextMenuProps {
  mod: ResolvedModule;
  children: React.ReactNode;
}

export function PortalContextMenu({ mod, children }: PortalContextMenuProps) {
  const { config, openModule, togglePin, toggleModuleHidden, openCustomLinkModal } = useAppStore();

  const customItem = mod.isCustom
    ? config.customLinks.find((c) => c.id === mod.id)
    : undefined;

  const handleCopyUrl = () => {
    if (!mod.url) return;
    void navigator.clipboard?.writeText(mod.url).then(
      () => toast.success(`Đã sao chép URL: ${mod.shortTitle}`),
      () => toast.error("Không thể sao chép URL")
    );
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel className="truncate max-w-[210px]">{mod.shortTitle}</ContextMenuLabel>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => void openModule(mod)}>
          <Play className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Mở trong OneUEH</span>
        </ContextMenuItem>
        {mod.url && (
          <ContextMenuItem onSelect={() => void ipcOpenExternal(mod.url!)}>
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Mở bằng trình duyệt ngoài</span>
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={() => togglePin(mod.id)}>
          <Pin className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{mod.pinned ? "Bỏ ghim khỏi thanh trái" : "Ghim lên thanh trái"}</span>
        </ContextMenuItem>
        {mod.url && (
          <ContextMenuItem onSelect={handleCopyUrl}>
            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Sao chép liên kết</span>
          </ContextMenuItem>
        )}
        <ContextMenuSeparator />
        {customItem && (
          <ContextMenuItem onSelect={() => openCustomLinkModal(customItem)}>
            <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Sửa liên kết riêng</span>
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={() => toggleModuleHidden(mod.id)}>
          {mod.homeHidden ? (
            <Eye className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
          )}
          <span>{mod.homeHidden ? "Hiện lại trong danh mục" : "Ẩn khỏi danh mục chính"}</span>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
