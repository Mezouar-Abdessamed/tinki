import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("dashboard concentric border radius system", () => {
  it("defines CSS tokens enforcing R_inner = max(8px, R_outer - padding)", () => {
    const css = readFileSync(resolve("src/styles.css"), "utf8");
    expect(css).toContain(".dash-card");
    expect(css).toContain("--dash-card-r: 1.75rem;");
    expect(css).toContain("--dash-card-p: 1.25rem;");
    expect(css).toContain("--dash-card-r: 2rem;");
    expect(css).toContain("--dash-card-p: 1.5rem;");
    expect(css).toContain(".dash-card-flush");
    expect(css).toContain("calc(var(--dash-card-r, 1.75rem) - var(--dash-card-p, 1.25rem))");
  });

  it("matches sidebar inner button radii concentrically to the floating glass container", () => {
    const sidebar = readFileSync(resolve("src/components/dashboard/DashboardSidebar.tsx"), "utf8");
    // Desktop: rounded-[24px] with lg:px-4 (16px) -> 8px inner (rounded-lg)
    expect(sidebar).toContain("rounded-[24px]");
    expect(sidebar).toContain("lg:px-4");
    // Mobile: rounded-[20px] with px-3 (12px) -> 8px inner (rounded-lg)
    expect(sidebar).toContain("rounded-[20px] px-3");
    expect(sidebar).toContain(
      'glassIconButtonClass = "sidebar-glass-icon-btn h-11 w-11 rounded-lg"',
    );
    expect(sidebar).toContain(
      "sidebar-glass-item group/nav flex min-h-11 min-w-0 items-center gap-3 rounded-lg",
    );
    expect(sidebar).toContain("sidebar-glass-action h-11 w-full justify-start gap-3 rounded-lg");
  });

  it("applies dash-card and dash-card-inner classes across dashboard cards", () => {
    const cardFiles = [
      "src/components/dashboard/AnalyticsMetricCard.tsx",
      "src/routes/dashboard.customize-qr-code.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/components/dashboard/ShareProfileCard.tsx",
      "src/components/dashboard/LinkPreviewCard.tsx",
      "src/components/dashboard/SocialLinksReadonly.tsx",
      "src/components/dashboard/QrCodeCard.tsx",
      "src/components/dashboard/AccountSecurity.tsx",
      "src/components/dashboard/ChangePasswordForm.tsx",
      "src/components/dashboard/DeleteAccountSection.tsx",
      "src/components/dashboard/ProfileDetailsForm.tsx",
      "src/components/dashboard/ProfileAppearanceEditor.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/FeedbackSettingsSection.tsx",
      "src/components/dashboard/AppRatingCard.tsx",
      "src/components/dashboard/ClaimUsernameForm.tsx",
    ];
    for (const file of cardFiles) {
      const src = readFileSync(resolve(file), "utf8");
      expect(src, `${file} should use dash-card or dash-card-flush`).toMatch(
        /dash-card(-flush)?\b/,
      );
    }

    const nestedFiles = [
      "src/routes/dashboard.customize-qr-code.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/components/dashboard/ShareProfileCard.tsx",
      "src/components/dashboard/LinkPreviewCard.tsx",
      "src/components/dashboard/SocialLinksReadonly.tsx",
      "src/components/dashboard/AccountSecurity.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/FeedbackSettingsSection.tsx",
    ];
    for (const file of nestedFiles) {
      const src = readFileSync(resolve(file), "utf8");
      expect(src, `${file} should use dash-card-inner for nested surfaces`).toContain(
        "dash-card-inner",
      );
    }
  });
});
