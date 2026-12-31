import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const HALF_UNIT_SPACING_RE =
  /\b(?:(?:sm|md|lg|xl|2xl|rtl|ltr|hover|focus|focus-visible|focus-within|dark):)*-?(?:p|px|py|pt|pb|ps|pe|m|mx|my|mt|mb|ms|me|gap|gap-x|gap-y|space-x|space-y)-[0-9]+\.5\b/g;

describe("dashboard loading skeletons", () => {
  it("keeps detailed structural placeholders matching each dashboard route layout", () => {
    const src = readFileSync(resolve("src/components/PageSkeletons.tsx"), "utf8");

    // Preserve translated aria-labels and status roles
    for (const label of [
      'aria-label="Loading page"',
      'aria-label="Loading dashboard"',
      'aria-label="Loading profile"',
      'aria-label="Loading"',
      'aria-label="Loading links"',
    ]) {
      expect(src).toContain(label);
    }

    // Overview mirrors 3 separated KPI cards, time-range tabs, chart axes & donut ring cutout
    expect(src).toContain("withRangeTabs");
    expect(src).toContain("grid gap-4 sm:grid-cols-3 lg:gap-6");
    expect(src).toContain("grid gap-6 xl:grid-cols-2 xl:items-start");
    expect(src).toContain("bg-[var(--dash-layer-2)]");

    // Dedicated skeleton component per dashboard/account route
    for (const component of [
      "OverviewSkeleton",
      "LinksSkeleton",
      "AppearanceSkeleton",
      "QrCodeEditorSkeleton",
      "EditProfileSkeleton",
      "SettingsSkeleton",
      "AccountSecuritySkeleton",
      "ProfileOverviewSkeleton",
      "FeedbackSubmitSkeleton",
      "FeedbackAdminSkeleton",
    ]) {
      expect(src).toContain(`function ${component}(`);
    }

    // Route mapping checks more-specific prefixes before shorter ones
    expect(src.indexOf('"/dashboard/customize-qr-code"')).toBeLessThan(
      src.indexOf('"/dashboard/customize"'),
    );
    expect(src.indexOf('"/dashboard/feedbacks"')).toBeLessThan(
      src.indexOf('"/dashboard/feedback"'),
    );

    // QR studio mirrors sticky 340px right preview with 220px square QR
    expect(src).toContain("size-[220px]");

    // Settings mirrors 2-col 170px row cards & 5 language buttons
    expect(src).toContain("sm:grid-cols-[170px_minmax(0,1fr)]");
    expect(src).toContain("lg:grid-cols-5");

    // Account & Security mirrors sticky 2-col Live Preview + destructive Delete Account card
    expect(src).toContain("AccountSecuritySkeleton");
    expect(src).toContain("bg-[color-mix(in_oklab,var(--destructive)_6%,var(--dash-layer-2))]");

    // Shell mirrors the floating frosted-glass w-64 sidebar & floating help launcher
    expect(src).toContain("sidebar-glass hidden w-64 shrink-0 rounded-[24px]");
    expect(src).toContain("fixed bottom-4 end-4 z-40");

    // Editor and profile overview skeletons mirror sticky 2-col preview grids & action bar
    expect(src).toContain("EditActionBarSkeleton");
    expect(src).toContain("LivePreviewPanelSkeleton");
    expect(src).toContain("aspect-[1200/630]");

    // Zero half-unit spacing classes
    expect(src.match(HALF_UNIT_SPACING_RE)).toBeNull();
  });
});
