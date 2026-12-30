import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function parseOklchLightness(block: string, token: string): number {
  const match = block.match(new RegExp(`${token}:\\s*oklch\\(([0-9.]+)\\s`));
  if (!match) {
    throw new Error(`Missing OKLCH token ${token}`);
  }
  return Number.parseFloat(match[1]!);
}

describe("non-dashboard concentric radii, dark surface elevation, and 60:30:10 palette", () => {
  it("enforces stepped dark surface elevation including hover steps and Level 3 popover", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    const darkBlock = css.slice(css.indexOf(".dark {"), css.indexOf('html[data-accent="teal"]'));

    const popoverLightness = parseOklchLightness(darkBlock, "--popover");
    const cardLightness = parseOklchLightness(darkBlock, "--card");
    const backgroundLightness = parseOklchLightness(darkBlock, "--background");

    expect(backgroundLightness).toBeLessThan(cardLightness);
    expect(cardLightness).toBeLessThan(popoverLightness);

    for (const prefix of ["--dash", "--auth", "--landing", "--public"]) {
      const l1 = parseOklchLightness(darkBlock, `${prefix}-layer-1`);
      const l2 = parseOklchLightness(darkBlock, `${prefix}-layer-2`);
      const l2Hover = parseOklchLightness(darkBlock, `${prefix}-layer-2-hover`);
      const l3 = parseOklchLightness(darkBlock, `${prefix}-layer-3`);
      const l3Hover = parseOklchLightness(darkBlock, `${prefix}-layer-3-hover`);

      expect(l1).toBeLessThan(l2);
      expect(l2).toBeLessThan(l2Hover);
      expect(l2Hover).toBeLessThan(l3);
      expect(l3).toBeLessThan(l3Hover);
      expect(popoverLightness).toBeGreaterThanOrEqual(l3);
    }

    expect(css).toContain(".dark .auth-layer-3:hover");
    expect(css).toContain(".dark .landing-card.tactile-card:hover");
    expect(css).toContain(".dark .public-card.tactile-card:hover");
  });

  it("wires concentric border radius math across auth, landing, public, and UI overlay primitives", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    for (const needle of [
      ".auth-card-inner",
      "calc(var(--auth-card-r, 2rem) - var(--auth-card-p, 1.25rem))",
      ".landing-card-inner",
      "calc(var(--landing-card-r, 1.75rem) - var(--landing-card-p, 1.25rem))",
      ".public-card",
      "--public-card-r: 2.5rem;",
    ]) {
      expect(css).toContain(needle);
    }

    const authShell = readFileSync(resolve("src/components/AuthShell.tsx"), "utf8");
    expect(authShell).toContain("auth-card");
    expect(authShell).toContain("p-5 sm:p-6");

    const googleBtn = readFileSync(resolve("src/components/GoogleSignInButton.tsx"), "utf8");
    expect(googleBtn).toContain("rounded-lg");
    expect(googleBtn).not.toContain("rounded-xl");

    const profileCard = readFileSync(resolve("src/components/ProfileCard.tsx"), "utf8");
    expect(profileCard).toContain("rounded-lg");
    expect(profileCard).not.toContain("rounded-xl border");

    const customLinks = readFileSync(resolve("src/components/CustomLinksList.tsx"), "utf8");
    expect(customLinks).toContain("rounded-lg");
    expect(customLinks).toContain("rounded-sm");

    const publicRoute = readFileSync(resolve("src/routes/$username.tsx"), "utf8");
    expect(publicRoute).toContain("public-card");

    const rootRoute = readFileSync(resolve("src/routes/__root.tsx"), "utf8");
    expect(rootRoute).toContain("public-card");

    const skeletons = readFileSync(resolve("src/components/PageSkeletons.tsx"), "utf8");
    expect(skeletons).toContain("public-card");
    expect(skeletons).toContain("rounded-[2rem]");
    expect(skeletons).toContain('h-11 w-full rounded-lg"');

    const landingRoute = readFileSync(resolve("src/routes/index.tsx"), "utf8");
    expect(landingRoute).toContain("landing-card");
    expect(landingRoute).toContain("landing-card-inner");

    const landingMockups = readFileSync(
      resolve("src/components/landing/LandingShowcaseMockups.tsx"),
      "utf8",
    );
    expect(landingMockups).toContain("landing-card");
    expect(landingMockups).toContain("landing-card-inner");

    const selectUi = readFileSync(resolve("src/components/ui/select.tsx"), "utf8");
    expect(selectUi).toContain("dark:bg-[oklch(0.232_0.016_250)]");
    expect(selectUi).toContain("rounded-lg bg-popover");

    const dropdownUi = readFileSync(resolve("src/components/ui/dropdown-menu.tsx"), "utf8");
    expect(dropdownUi).toContain("rounded-lg bg-popover");
    expect(dropdownUi).toContain("rounded-sm");

    const dialogUi = readFileSync(resolve("src/components/ui/dialog.tsx"), "utf8");
    expect(dialogUi).toContain("rounded-[24px] bg-surface");
    expect(dialogUi).toContain("dark:bg-[oklch(0.215_0.015_250)]");
  });

  it("enforces 60:30:10 neutral restraint on passive chrome and dashboard corner icons", () => {
    const metricCard = readFileSync(
      resolve("src/components/dashboard/AnalyticsMetricCard.tsx"),
      "utf8",
    );
    expect(metricCard).toContain("text-muted-foreground");
    expect(metricCard).not.toContain("bg-primary/10 text-primary");

    const settingsPage = readFileSync(resolve("src/routes/dashboard.settings.tsx"), "utf8");
    expect(settingsPage).toContain("text-muted-foreground");

    const landingMockups = readFileSync(
      resolve("src/components/landing/LandingShowcaseMockups.tsx"),
      "utf8",
    );
    expect(landingMockups).toContain('Globe2 className="h-3.5 w-3.5 text-muted-foreground"');
  });

  it("places a desktop ThemeToggle beside NotificationCenter and enforces unified hue-250 borderless surfaces", () => {
    const dashboardLayout = readFileSync(resolve("src/routes/dashboard.tsx"), "utf8");
    expect(dashboardLayout).toMatch(/<NotificationCenter[\s\S]*?\/>\s*<ThemeToggle/);

    const skeletons = readFileSync(resolve("src/components/PageSkeletons.tsx"), "utf8");
    expect(skeletons).toContain("hidden items-center justify-end gap-2 pb-3 lg:flex");

    const css = readFileSync(resolve("src/styles.css"), "utf8");
    expect(css).not.toContain("_255");
    for (const prefix of ["--dash", "--auth", "--landing", "--public"]) {
      expect(css).toContain(`${prefix}-border-2: transparent;`);
      expect(css).toContain(`${prefix}-border-3: transparent;`);
    }
  });
});
