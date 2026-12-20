import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 select-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer active:scale-[0.99]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground font-semibold shadow-sm hover:bg-primary-hover active:bg-primary-active",
        destructive:
          "bg-destructive text-destructive-foreground font-semibold shadow-sm hover:opacity-92 active:opacity-85",
        outline:
          "border border-border bg-surface text-foreground hover:bg-surface-recessed active:bg-surface-hover",
        secondary:
          "bg-surface-recessed text-foreground hover:bg-surface-hover",
        tonal:
          "bg-primary-soft text-primary-text hover:bg-primary/15",
        gold:
          "bg-ueh-gold text-[#0E2F34] dark:text-[#0B1E22] font-semibold shadow-sm hover:opacity-92",
        orange:
          "bg-ueh-orange-text text-white font-semibold shadow-sm hover:opacity-92",
        dangerSoft:
          "bg-destructive-soft text-destructive-text hover:bg-destructive/15",
        ghost:
          "text-muted-foreground hover:text-foreground hover:bg-surface-recessed",
        link: "text-primary-text hover:underline underline-offset-4",
      },
      size: {
        default: "h-9 px-4",
        xs: "h-7 rounded-sm px-2.5 text-xs",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-5 text-sm",
        icon: "h-8 w-8 rounded-md",
        "icon-xs": "h-7 w-7 rounded-sm [&_svg]:size-3.5",
        "icon-sm": "h-8 w-8 rounded-md [&_svg]:size-4",
        "icon-lg": "h-9 w-9 rounded-md",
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
