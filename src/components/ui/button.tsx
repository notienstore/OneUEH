import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-[0.985]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active shadow-card",
        destructive: "bg-destructive text-destructive-foreground hover:opacity-90",
        outline: "border border-input bg-surface text-foreground hover:bg-surface-recessed hover:border-card-border-hover",
        secondary: "bg-surface-recessed text-foreground hover:bg-surface-hover",
        ghost: "text-muted-foreground hover:text-foreground hover:bg-surface-recessed",
        tonal: "bg-primary-soft text-primary hover:bg-primary/15",
        orange: "bg-ueh-orange-text text-white hover:opacity-90",
        dangerSoft: "bg-destructive-soft text-destructive hover:opacity-85",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-1.5",
        xs: "h-7 rounded-[8px] px-2.5 text-xs",
        sm: "h-8 rounded-[9px] px-3 text-xs",
        lg: "h-10 rounded-[10px] px-5 text-sm",
        icon: "h-8 w-8 rounded-[9px]",
        "icon-xs": "h-7 w-7 rounded-[8px] [&_svg]:size-3.5",
        "icon-sm": "h-8 w-8 rounded-[8px] [&_svg]:size-4",
        "icon-lg": "h-9 w-9 rounded-[10px]",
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
