import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  buildCountryChartEntries,
  buildSocialChartData,
  computeIntegerAxisTicks,
  computePieSlicePaths,
  formatCountryName,
  formatSharePercentage,
} from "../src/lib/analytics-charts";

describe("formatCountryName", () => {
  it("formats valid ISO region codes and falls back on invalid codes", () => {
    expect(formatCountryName("US", "en")).toBe("United States");
    expect(formatCountryName("FR", "en")).toBe("France");
    expect(formatCountryName("INVALID_CODE", "en")).toBe("INVALID_CODE");
  });

  it("caches Intl.DisplayNames instances per locale", () => {
    const OriginalDisplayNames = Intl.DisplayNames;
    let constructorCalls = 0;

    class CountingDisplayNames extends OriginalDisplayNames {
      constructor(locales?: string | string[], options?: Intl.DisplayNamesOptions) {
        constructorCalls += 1;
        super(locales, options);
      }
    }

    Object.defineProperty(Intl, "DisplayNames", {
      value: CountingDisplayNames,
      configurable: true,
      writable: true,
    });

    try {
      const first = formatCountryName("DE", "de-x-test-cache");
      const second = formatCountryName("JP", "de-x-test-cache");
      expect(first).toBeTruthy();
      expect(second).toBeTruthy();
      expect(constructorCalls).toBe(1);
    } finally {
      Object.defineProperty(Intl, "DisplayNames", {
        value: OriginalDisplayNames,
        configurable: true,
        writable: true,
      });
    }
  });
});

describe("formatSharePercentage", () => {
  it("handles zero totals, tiny non-zero shares, and normal percentages", () => {
    expect(formatSharePercentage(0, 0)).toBe("0%");
    expect(formatSharePercentage(10, 0)).toBe("0%");
    expect(formatSharePercentage(1, 5000)).toBe("<0.1%");
    expect(formatSharePercentage(421, 1000)).toBe("42.1%");
    expect(formatSharePercentage(50, 50)).toBe("100.0%");
  });
});

describe("buildSocialChartData", () => {
  it("includes hidden or removed platforms with clicks and unattributed clicks so chart total matches Social Clicks card", () => {
    const rows = buildSocialChartData(
      ["instagram", "x"],
      { instagram: 3, youtube: 5, legacy_network: 2 },
      12,
      "Other",
    );

    expect(rows.find((r) => r.key === "instagram")).toMatchObject({
      clicks: 3,
      isActive: true,
    });
    expect(rows.find((r) => r.key === "x")).toMatchObject({
      clicks: 0,
      isActive: true,
    });
    expect(rows.find((r) => r.key === "youtube")).toMatchObject({
      clicks: 5,
      isActive: false,
    });
    expect(rows.find((r) => r.key === "other")).toMatchObject({
      clicks: 4,
      isActive: false,
      isOther: true,
    });

    const total = rows.reduce((sum, r) => sum + r.clicks, 0);
    expect(total).toBe(12);
  });

  it("shows inactive platforms with recorded clicks even when active platforms have zero clicks", () => {
    const rows = buildSocialChartData(["instagram"], { github: 7 }, 7);
    expect(rows.reduce((sum, r) => sum + r.clicks, 0)).toBe(7);
    expect(rows.find((r) => r.key === "github")).toMatchObject({
      clicks: 7,
      isActive: false,
    });
  });
});

describe("buildCountryChartEntries", () => {
  it("adds an Unknown entry when totalViews exceeds resolved country views so donut Total views matches Unique Visitors", () => {
    const entries = buildCountryChartEntries({ US: 6, FR: 2 }, "en", "Unknown", 11);
    expect(entries).toEqual([
      { code: "US", name: "United States", views: 6 },
      { code: "--", name: "Unknown", views: 3, isUnknown: true },
      { code: "FR", name: "France", views: 2 },
    ]);
    expect(entries.reduce((sum, row) => sum + row.views, 0)).toBe(11);
  });

  it("surfaces Unknown views even when no visitor had a resolved country", () => {
    const entries = buildCountryChartEntries({}, "en", "Unknown", 4);
    expect(entries).toEqual([{ code: "--", name: "Unknown", views: 4, isUnknown: true }]);
  });

  it("omits Unknown when all views already have resolved countries", () => {
    const entries = buildCountryChartEntries({ DZ: 5, DE: 2 }, "en", "Unknown", 7);
    expect(entries.every((e) => !e.isUnknown)).toBe(true);
    expect(entries.reduce((sum, row) => sum + row.views, 0)).toBe(7);
  });
});

describe("computeIntegerAxisTicks", () => {
  it("returns clean ascending integer ticks starting at 0 and covering maxValue", () => {
    expect(computeIntegerAxisTicks(0)).toEqual([0]);
    expect(computeIntegerAxisTicks(-5)).toEqual([0]);
    expect(computeIntegerAxisTicks(1)).toEqual([0, 1]);
    expect(computeIntegerAxisTicks(3)).toEqual([0, 1, 2, 3]);
    expect(computeIntegerAxisTicks(4)).toEqual([0, 1, 2, 3, 4]);

    for (const max of [7, 23, 55, 140, 1234]) {
      const ticks = computeIntegerAxisTicks(max);
      expect(ticks[0]).toBe(0);
      expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(max);
      for (let i = 0; i < ticks.length; i += 1) {
        expect(Number.isInteger(ticks[i])).toBe(true);
        if (i > 0) {
          expect(ticks[i]).toBeGreaterThan(ticks[i - 1]!);
        }
      }
    }
  });
});

describe("computePieSlicePaths", () => {
  it("returns empty paths when total is zero", () => {
    expect(computePieSlicePaths([{ views: 0 }, { views: 0 }], 100, 100, 80)).toEqual(["", ""]);
  });

  it("uses two 180-degree arcs for a single non-zero 100% slice", () => {
    const paths = computePieSlicePaths([{ views: 10 }, { views: 0 }], 100, 100, 80);
    expect(paths[1]).toBe("");
    const arcCount = (paths[0]?.match(/\bA\b/g) ?? []).length;
    expect(arcCount).toBe(2);
    expect(paths[0]?.endsWith(" Z")).toBe(true);
  });

  it("produces closed wedge paths for multiple non-zero slices", () => {
    const paths = computePieSlicePaths([{ views: 75 }, { views: 25 }], 100, 100, 80);
    expect(paths).toHaveLength(2);
    expect(paths[0]).toMatch(/^M 100 100 L .+ A 80 80 0 1 1 .+ Z$/);
    expect(paths[1]).toMatch(/^M 100 100 L .+ A 80 80 0 0 1 .+ Z$/);
  });
});

describe("dashboard chart import boundaries", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  it("does not import recharts in dashboard analytics chart components", () => {
    const files = [
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
    ];
    const rechartsImportRe = /from\s+["']recharts["']|import\(["']recharts["']\)/;

    for (const relPath of files) {
      const source = readFileSync(resolve(rootDir, relPath), "utf8");
      expect(source, `${relPath} must not import recharts`).not.toMatch(rechartsImportRe);
      expect(source, `${relPath} must enforce tabular numerals`).toContain("tabular-nums");
      expect(source, `${relPath} should not use clipping -top-9 tooltips`).not.toContain("-top-9");
    }

    const socialChart = readFileSync(
      resolve(rootDir, "src/components/dashboard/SocialAnalyticsChart.tsx"),
      "utf8",
    );
    expect(socialChart).toContain("Top platform");
    expect(socialChart).toContain("Total clicks");

    const countriesChart = readFileSync(
      resolve(rootDir, "src/components/dashboard/CountriesAnalytics.tsx"),
      "utf8",
    );
    expect(countriesChart).toContain("Total views");
    expect(countriesChart).toContain("toggleSelected");
  });
});
