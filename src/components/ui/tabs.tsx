import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      "inline-flex items-center gap-5 border-b border-border w-full text-muted-foreground overflow-x-auto scrollbar-hide",
      className
    )}
    {...props}
  />
));
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap pb-2.5 pt-1 text-[13px] font-medium transition-colors duration-150 cursor-pointer border-b-2 border-transparent -mb-px",
      "data-[state=active]:border-primary data-[state=active]:text-foreground data-[state=active]:font-semibold",
      "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-t-sm disabled:pointer-events-none disabled:opacity-45",
      className
    )}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn("mt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md", className)}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export interface UnderlineTabOption<T extends string = string> {
  id: T;
  label: string;
}

/** Shared animated underline tab bar used across Catalog, Contacts, and Settings. */
function UnderlineTabBar<T extends string>({
  value,
  items,
  onChange,
  layoutId,
  ariaLabel,
  className,
}: {
  value: T;
  items: ReadonlyArray<UnderlineTabOption<T>>;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <nav
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex items-center gap-5 min-w-0 overflow-x-auto scrollbar-hide",
        className
      )}
    >
      {items.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative whitespace-nowrap pb-2.5 pt-1 text-[13px] font-medium rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors cursor-pointer",
              active
                ? "text-foreground font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ duration: 0.16, ease: "easeOut" }}
                className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, UnderlineTabBar };
