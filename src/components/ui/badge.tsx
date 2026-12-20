import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold leading-tight transition-colors select-none",
  {
    variants: {
      variant: {
        default: "border-primary/20 bg-primary text-primary-foreground",
        secondary: "border-border-soft bg-surface-recessed text-foreground",
        destructive: "border-destructive/20 bg-destructive-soft text-destructive",
        success: "border-success/20 bg-success-soft text-success",
        warning: "border-warning/25 bg-warning-soft text-foreground",
        gold: "border-ueh-gold/30 bg-ueh-gold-soft text-ueh-gold-text",
        orange: "border-ueh-orange/25 bg-ueh-orange-soft text-ueh-orange-text",
        outline: "border-border bg-surface text-muted-foreground",
        tonal: "border-primary/20 bg-primary-soft text-primary-text",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {
  asChild?: boolean;
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "div";
    return <Comp ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />;
  }
);
Badge.displayName = "Badge";

export { Badge, badgeVariants };
