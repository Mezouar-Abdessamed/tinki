import * as React from "react";

import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[60px] w-full rounded-md bg-[oklch(0.952_0.008_250)] px-3 py-2 text-base shadow-[inset_0_1px_2px_oklch(0.2_0.015_250/0.06)] transition-colors placeholder:text-muted-foreground focus-visible:bg-[oklch(0.992_0.003_250)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/45 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-[oklch(0.232_0.016_250)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.32)] dark:focus-visible:bg-[oklch(0.248_0.017_250)]",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
