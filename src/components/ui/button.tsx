import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] text-[13px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:translate-y-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "border border-primary-hover/35 bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(9,127,232,0.26),inset_0_1px_0_rgba(255,255,255,0.24)] hover:bg-primary-hover hover:-translate-y-[0.5px] hover:shadow-[0_4px_12px_rgba(9,127,232,0.28),inset_0_1px_0_rgba(255,255,255,0.26)] active:bg-primary-active active:shadow-sm",
        destructive:
          "border border-destructive/40 bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(246,73,50,0.24),inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-95 hover:-translate-y-[0.5px] hover:shadow-[0_4px_10px_rgba(246,73,50,0.28)] active:shadow-sm",
        outline:
          "border border-border bg-surface text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.05)] hover:bg-surface-recessed hover:border-card-border-hover/60 hover:-translate-y-[0.5px] hover:shadow-sm active:shadow-none",
        secondary:
          "border border-border-soft bg-surface-recessed text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.24)] hover:bg-surface-hover hover:border-border hover:-translate-y-[0.5px] hover:shadow-sm active:shadow-none",
        tonal:
          "border border-primary/20 bg-primary-soft text-primary shadow-[0_1px_2px_rgba(9,127,232,0.08)] hover:bg-primary/15 hover:border-primary/35 hover:-translate-y-[0.5px]",
        orange:
          "border border-ueh-orange/35 bg-ueh-orange-text text-white shadow-[0_1px_2px_rgba(184,68,16,0.25),inset_0_1px_0_rgba(255,255,255,0.2)] hover:opacity-95 hover:-translate-y-[0.5px] hover:shadow-md",
        dangerSoft:
          "border border-destructive/20 bg-destructive-soft text-destructive hover:bg-destructive/15 hover:border-destructive/35",
        ghost:
          "border border-transparent text-muted-foreground hover:text-foreground hover:bg-surface-recessed hover:border-border-soft/80",
        link: "text-primary hover:text-primary-hover underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-1.5",
        xs: "h-7 rounded-[7px] px-2.5 text-xs",
        sm: "h-8 rounded-[8px] px-3 text-xs",
        lg: "h-10 rounded-[10px] px-5 text-sm",
        icon: "h-8 w-8 rounded-[8px]",
        "icon-xs": "h-7 w-7 rounded-[7px] [&_svg]:size-3.5",
        "icon-sm": "h-8 w-8 rounded-[8px] [&_svg]:size-4",
        "icon-lg": "h-9 w-9 rounded-[9px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
