import React from "react";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export interface PageHeroHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  onHomeClick?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeroHeader({
  title,
  subtitle,
  breadcrumbs,
  onHomeClick,
  children,
  className,
}: PageHeroHeaderProps) {
  return (
    <div className={cn("space-y-2 pb-1", className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav
          aria-label="Đường dẫn"
          className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground select-none"
        >
          <button
            type="button"
            onClick={onHomeClick}
            className="inline-flex items-center gap-1 hover:text-primary transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Home className="w-3 h-3 shrink-0" />
            <span>OneUEH</span>
          </button>

          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                <ChevronRight className="w-3 h-3 text-muted-foreground/50 shrink-0" />
                {crumb.onClick && !isLast ? (
                  <button
                    type="button"
                    onClick={crumb.onClick}
                    className="hover:text-primary transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {crumb.label}
                  </button>
                ) : (
                  <span
                    className={cn(isLast ? "text-foreground font-semibold" : "text-muted-foreground")}
                    aria-current={isLast ? "page" : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-sans text-[24px] font-bold tracking-tight text-foreground leading-tight">
            {title}
          </h1>
          <div className="ueh-underline" aria-hidden="true" />
          {subtitle && (
            <p className="text-xs text-muted-foreground leading-relaxed pt-0.5">{subtitle}</p>
          )}
        </div>

        {children && <div className="shrink-0 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}
