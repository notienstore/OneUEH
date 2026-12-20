import * as React from "react";
import { cn } from "@/lib/utils";

interface CalloutProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title?: string;
  tone?: "neutral" | "info" | "warning";
}

export function Callout({
  icon,
  title,
  tone = "neutral",
  className,
  children,
  ...props
}: CalloutProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-[10px] border px-4 py-3 text-[12.5px] leading-relaxed shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
        tone === "neutral" && "border-border bg-surface-recessed text-foreground/90",
        tone === "info" && "border-primary/25 bg-primary-soft text-foreground",
        tone === "warning" && "border-warning/35 bg-warning-soft text-foreground",
        className
      )}
      {...props}
    >
      {icon && <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>}
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold text-foreground leading-snug">{title}</p>}
        <div className={cn(title ? "text-[12px] text-muted-foreground" : "")}>{children}</div>
      </div>
    </div>
  );
}
