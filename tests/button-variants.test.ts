import { describe, expect, it } from "vitest";

import { buttonVariants } from "@/components/ui/button";

describe("buttonVariants", () => {
  it("supports all Telegram-inspired variants with smooth feedback and accessible focus", () => {
    const variants = [
      "default",
      "secondary",
      "tonal",
      "outline",
      "ghost",
      "destructive",
      "tonalDestructive",
      "link",
    ] as const;

    for (const variant of variants) {
      const cls = buttonVariants({ variant });
      expect(cls).toContain("focus-visible:ring-2");
      expect(cls).toContain("disabled:opacity-45");
      expect(cls).not.toMatch(/dark:shadow-\[.*rgba\(34,211,238/);
    }

    expect(buttonVariants({ variant: "default" })).toContain("active:scale-[0.97]");
    expect(buttonVariants({ variant: "secondary" })).toContain("text-secondary-foreground");
    expect(buttonVariants({ variant: "secondary" })).not.toContain("text-primary");
    expect(buttonVariants({ variant: "secondary" })).toContain("dark:bg-[oklch(0.238_0.017_250)]");
    expect(buttonVariants({ variant: "outline" })).not.toContain("text-primary");
    expect(buttonVariants({ variant: "ghost" })).not.toContain("text-primary");
    expect(buttonVariants({ variant: "tonal" })).toContain("bg-primary/12");
    expect(buttonVariants({ variant: "tonalDestructive" })).toContain("bg-destructive/10");
  });

  it("supports consistent standard and icon sizes", () => {
    expect(buttonVariants({ size: "default" })).toContain("h-10");
    expect(buttonVariants({ size: "default" })).toContain("rounded-xl");
    expect(buttonVariants({ size: "sm" })).toContain("h-9");
    expect(buttonVariants({ size: "lg" })).toContain("h-11");
    expect(buttonVariants({ size: "icon" })).toContain("h-10 w-10 rounded-xl");
    expect(buttonVariants({ size: "icon-sm" })).toContain("h-9 w-9");
    expect(buttonVariants({ size: "icon-circle" })).toContain("h-10 w-10 rounded-full");
  });
});
