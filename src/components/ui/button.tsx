import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium tracking-[-0.01em] select-none cursor-pointer transition-[transform,scale,background-color,color,box-shadow,filter,opacity] duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.97] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.08)] hover:brightness-[1.06] active:brightness-[0.97] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] dark:hover:brightness-[0.93] dark:active:brightness-[0.88]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-[0_1px_2px_oklch(0.2_0.015_250/0.05)] hover:bg-accent hover:text-foreground active:bg-muted dark:bg-[oklch(0.238_0.017_250)] dark:text-slate-100 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_2px_4px_rgba(0,0,0,0.34)] dark:hover:bg-[oklch(0.264_0.018_250)] dark:active:bg-[oklch(0.214_0.015_250)]",
        tonal:
          "bg-primary/12 text-primary hover:bg-primary/18 active:bg-primary/24 dark:bg-primary/14 dark:text-primary dark:hover:bg-primary/20 dark:active:bg-primary/26",
        outline:
          "bg-secondary/85 text-foreground shadow-[inset_0_1px_0_oklch(1_0_0/0.8),0_1px_2px_oklch(0.2_0.015_250/0.06)] hover:bg-accent hover:text-foreground active:bg-muted dark:bg-[oklch(0.238_0.017_250)] dark:text-slate-100 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_2px_4px_rgba(0,0,0,0.34)] dark:hover:bg-[oklch(0.264_0.018_250)] dark:hover:text-white dark:active:bg-[oklch(0.214_0.015_250)]",
        ghost:
          "text-muted-foreground hover:bg-secondary/75 hover:text-foreground active:bg-secondary dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:active:bg-white/[0.12]",
        destructive:
          "bg-[#d9383a] text-white shadow-[0_1px_2px_oklch(0.2_0.015_250/0.1)] hover:bg-[#c62e30] active:bg-[#b52729] dark:bg-[#c94a4a] dark:text-white dark:shadow-none dark:hover:bg-[#b83e3e] dark:active:bg-[#a63434]",
        tonalDestructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/16 active:bg-destructive/22 dark:bg-destructive/14 dark:text-[#f07171] dark:hover:bg-destructive/22 dark:active:bg-destructive/28",
        link: "text-primary underline-offset-4 hover:underline active:opacity-80 active:scale-100",
      },
      size: {
        default: "h-10 rounded-xl px-4 py-2 text-sm",
        sm: "h-9 rounded-[10px] px-3 text-[13px]",
        lg: "h-11 rounded-xl px-6 text-[15px]",
        icon: "h-10 w-10 rounded-xl",
        "icon-sm": "h-9 w-9 rounded-[10px]",
        "icon-circle": "h-10 w-10 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        data-slot="button"
        data-variant={variant ?? "default"}
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
