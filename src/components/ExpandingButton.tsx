import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface ExpandingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: ReactNode;
  /** Keep the text label expanded regardless of hover/focus (e.g., active confirmation state) */
  expanded?: boolean;
  /** Collapse threshold: always expand on touch/coarse pointers or mobile screens if desired */
  alwaysExpandedOnMobile?: boolean;
  variant?: "ghost" | "outline" | "surface" | "primary" | "destructive" | "pill";
  size?: "sm" | "md";
}

const VARIANT_CLASSES: Record<NonNullable<ExpandingButtonProps["variant"]>, string> = {
  ghost:
    "border border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
  outline:
    "border border-border bg-surface text-foreground hover:bg-accent/60 hover:border-foreground/20 shadow-2xs",
  surface: "dash-layer-3 border text-foreground hover:border-primary/40 hover:bg-accent/50",
  primary:
    "border border-primary/80 bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs",
  destructive:
    "border border-transparent bg-transparent text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive",
  pill: "border border-border/80 bg-background/85 text-foreground backdrop-blur-md hover:border-primary/40 hover:bg-background shadow-sm",
};

/**
 * Tactile horizontal expanding button: starts as a compact anchored trigger and
 * smoothly unfurls its single-line label on hover, focus-visible, or controlled `expanded` state.
 * Interruptible mid-hover because transitions run directly on GPU grid-template-columns & opacity.
 */
export function ExpandingButton({
  icon,
  label,
  expanded = false,
  alwaysExpandedOnMobile = false,
  variant = "outline",
  size = "sm",
  className,
  children,
  ...props
}: ExpandingButtonProps) {
  const heightCls = size === "sm" ? "h-8 px-2" : "h-9 px-3";
  const textCls = size === "sm" ? "text-xs" : "text-sm";

  return (
    <button
      type="button"
      data-expanding-button="true"
      data-expanded={expanded ? "true" : "false"}
      className={cn(
        "group/expand inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg font-medium select-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "disabled:pointer-events-none disabled:opacity-50",
        "transition-[background-color,border-color,color,box-shadow,padding] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        heightCls,
        textCls,
        VARIANT_CLASSES[variant],
        expanded && (size === "sm" ? "px-3" : "px-4"),
        "hover:px-3 focus-visible:px-3",
        className,
      )}
      {...props}
    >
      <span className="inline-flex shrink-0 items-center justify-center">{icon}</span>
      <span
        className={cn(
          "grid min-w-0 overflow-hidden transition-[grid-template-columns,opacity,margin] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          expanded
            ? "ms-2 grid-cols-[1fr] opacity-100"
            : alwaysExpandedOnMobile
              ? "ms-2 grid-cols-[1fr] opacity-100 sm:ms-0 sm:grid-cols-[0fr] sm:opacity-0 sm:group-hover/expand:ms-2 sm:group-hover/expand:grid-cols-[1fr] sm:group-hover/expand:opacity-100 sm:group-focus-visible/expand:ms-2 sm:group-focus-visible/expand:grid-cols-[1fr] sm:group-focus-visible/expand:opacity-100"
              : "ms-0 grid-cols-[0fr] opacity-0 group-hover/expand:ms-2 group-hover/expand:grid-cols-[1fr] group-hover/expand:opacity-100 group-focus-visible/expand:ms-2 group-focus-visible/expand:grid-cols-[1fr] group-focus-visible/expand:opacity-100",
        )}
      >
        <span className="overflow-hidden whitespace-nowrap leading-none">
          {label}
          {children}
        </span>
      </span>
    </button>
  );
}

/**
 * Drop-in animated label wing for existing <Button> / <Link> triggers that want
 * to reveal extra copy (e.g., "Copied!" or hover hint) horizontally without wrapping.
 */
export function ExpandingLabel({
  children,
  expanded = false,
  className,
}: {
  children: ReactNode;
  expanded?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid overflow-hidden transition-[grid-template-columns,opacity,margin] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        expanded
          ? "ms-2 grid-cols-[1fr] opacity-100"
          : "ms-0 grid-cols-[0fr] opacity-0 group-hover/expand:ms-2 group-hover/expand:grid-cols-[1fr] group-hover/expand:opacity-100 group-focus-visible/expand:ms-2 group-focus-visible/expand:grid-cols-[1fr] group-focus-visible/expand:opacity-100",
        className,
      )}
    >
      <span className="overflow-hidden whitespace-nowrap">{children}</span>
    </span>
  );
}
