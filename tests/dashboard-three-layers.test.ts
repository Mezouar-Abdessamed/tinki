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

describe("dashboard three-layer depth system", () => {
  it("defines ascending light and dark OKLCH depth tokens (Layer 1 < Layer 2 < Layer 3)", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));
    const darkBlock = css.slice(css.indexOf(".dark {"), css.indexOf('html[data-accent="teal"]'));

    const lightL1 = parseOklchLightness(rootBlock, "--dash-layer-1");
    const lightL2 = parseOklchLightness(rootBlock, "--dash-layer-2");
    const lightL3 = parseOklchLightness(rootBlock, "--dash-layer-3");
    expect(lightL1).toBeLessThan(lightL2);
    expect(lightL2).toBeLessThan(lightL3);

    const darkL1 = parseOklchLightness(darkBlock, "--dash-layer-1");
    const darkL2 = parseOklchLightness(darkBlock, "--dash-layer-2");
    const darkL3 = parseOklchLightness(darkBlock, "--dash-layer-3");
    expect(darkL1).toBeLessThan(darkL2);
    expect(darkL2).toBeLessThan(darkL3);

    for (const token of [
      "--dash-border-2",
      "--dash-border-3",
      "--dash-shadow-2",
      "--dash-shadow-3",
    ]) {
      expect(rootBlock).toContain(token);
      expect(darkBlock).toContain(token);
    }
  });

  it("wires Layer 1 shell, Layer 2 cards, Layer 3 nested controls, and recessed wells", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    for (const selector of [
      ".dash-shell",
      ".dash-card",
      ".dash-card-flush",
      ".dash-layer-2",
      ".dash-card-inner",
      ".dash-layer-3",
      ".dash-well",
    ]) {
      expect(css).toContain(selector);
    }

    const dashboardShell = readFileSync(resolve("src/routes/dashboard.tsx"), "utf8");
    expect(dashboardShell).toContain("dash-shell");
    expect(dashboardShell).not.toContain("overflow-x-clip bg-background lg:flex-row");

    const home = readFileSync(resolve("src/routes/dashboard.index.tsx"), "utf8");
    expect(home).toContain("dash-layer-2");
    expect(home).toContain("dash-layer-3");
    expect(home).toContain("grid gap-4 sm:grid-cols-3");
    expect(home).not.toContain("dash-card-flush");

    const metricCard = readFileSync(
      resolve("src/components/dashboard/AnalyticsMetricCard.tsx"),
      "utf8",
    );
    expect(metricCard).toContain("dash-card");

    const links = readFileSync(resolve("src/components/dashboard/MyLinksManager.tsx"), "utf8");
    expect(links).toContain("dash-layer-2");
    expect(links).toContain("dash-layer-3");
    expect(links).toContain("dash-well");

    const security = readFileSync(resolve("src/components/dashboard/AccountSecurity.tsx"), "utf8");
    expect(security).not.toContain("bg-background");
    expect(security).not.toContain("bg-surface");

    const qrPage = readFileSync(resolve("src/routes/dashboard.customize-qr-code.tsx"), "utf8");
    expect(qrPage).not.toContain("bg-surface");
    expect(qrPage).not.toContain("bg-background");

    const shareCard = readFileSync(
      resolve("src/components/dashboard/ShareProfileCard.tsx"),
      "utf8",
    );
    expect(shareCard).not.toContain("bg-surface");
    expect(shareCard).not.toContain("bg-background");
  });
});
