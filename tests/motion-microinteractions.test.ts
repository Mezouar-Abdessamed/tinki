import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  easeOutQuart,
  formatAnimatedValue,
  interpolateCounterValue,
  parseNumericDisplay,
} from "@/lib/number-counter";
import {
  computeOffsetIndicatorRect,
  resolveActiveSectionId,
  type OffsetNode,
} from "@/lib/sliding-indicator";

function readSource(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

describe("Sliding indicator geometry and scroll-spy helpers", () => {
  it("computes relative offset rect for direct and nested targets", () => {
    const container = { id: "nav" };
    const directChild: OffsetNode = {
      offsetLeft: 120,
      offsetTop: 4,
      offsetWidth: 88,
      offsetHeight: 36,
      offsetParent: container,
    };

    expect(computeOffsetIndicatorRect(container, directChild)).toEqual({
      x: 120,
      y: 4,
      width: 88,
      height: 36,
    });

    const middleGroup: OffsetNode = {
      offsetLeft: 16,
      offsetTop: 24,
      offsetWidth: 200,
      offsetHeight: 120,
      offsetParent: container,
    };
    const nestedTarget: OffsetNode = {
      offsetLeft: 8,
      offsetTop: 40,
      offsetWidth: 180,
      offsetHeight: 40,
      offsetParent: middleGroup,
    };

    expect(computeOffsetIndicatorRect(container, nestedTarget)).toEqual({
      x: 24,
      y: 64,
      width: 180,
      height: 40,
    });
  });

  it("returns null for hidden or detached targets", () => {
    const container = { id: "tabs" };
    expect(
      computeOffsetIndicatorRect(container, {
        offsetLeft: 0,
        offsetTop: 0,
        offsetWidth: 0,
        offsetHeight: 32,
        offsetParent: container,
      }),
    ).toBeNull();

    expect(
      computeOffsetIndicatorRect(container, {
        offsetLeft: 10,
        offsetTop: 10,
        offsetWidth: 80,
        offsetHeight: 32,
        offsetParent: { id: "unrelated" },
      }),
    ).toBeNull();
  });

  it("resolves landing navbar scroll-spy sections cleanly", () => {
    const sections = [
      { id: "#features", top: 900, height: 700 },
      { id: "#customization", top: 1600, height: 700 },
      { id: "#qr-studio", top: 2300, height: 600 },
      { id: "#analytics", top: 2900, height: 700 },
      { id: "#faq", top: 3600, height: 500 },
    ];

    expect(resolveActiveSectionId(sections, 0, 900)).toBeNull();
    expect(resolveActiveSectionId(sections, 200, 900)).toBeNull();
    expect(resolveActiveSectionId(sections, 850, 900)).toBe("#features");
    expect(resolveActiveSectionId(sections, 1500, 900)).toBe("#customization");
    expect(resolveActiveSectionId(sections, 3500, 900)).toBe("#faq");
  });
});

describe("Number counter parsing, easing, and formatting helpers", () => {
  it("eases and interpolates smoothly forward and backward", () => {
    expect(easeOutQuart(0)).toBe(0);
    expect(easeOutQuart(1)).toBe(1);
    expect(easeOutQuart(0.5)).toBeGreaterThan(0.8);

    expect(interpolateCounterValue(0, 1000, 0)).toBe(0);
    expect(interpolateCounterValue(0, 1000, 1)).toBe(1000);
    expect(interpolateCounterValue(1284, 167, 1)).toBe(167);
    const midpoint = interpolateCounterValue(1284, 167, 0.5);
    expect(midpoint).toBeLessThan(1284);
    expect(midpoint).toBeGreaterThan(167);
  });

  it("parses and formats integers, decimals, grouped numbers, and suffixes", () => {
    expect(parseNumericDisplay("16")).toEqual({
      prefix: "",
      target: 16,
      decimals: 0,
      suffix: "",
      useGrouping: false,
    });
    expect(parseNumericDisplay("1,284")).toEqual({
      prefix: "",
      target: 1284,
      decimals: 0,
      suffix: "",
      useGrouping: true,
    });
    expect(parseNumericDisplay("1024px")).toEqual({
      prefix: "",
      target: 1024,
      decimals: 0,
      suffix: "px",
      useGrouping: false,
    });
    expect(parseNumericDisplay("4.8")).toEqual({
      prefix: "",
      target: 4.8,
      decimals: 1,
      suffix: "",
      useGrouping: false,
    });

    expect(formatAnimatedValue(1284, { useGrouping: true })).toBe("1,284");
    expect(formatAnimatedValue(1024, { useGrouping: false, suffix: "px" })).toBe("1024px");
    expect(formatAnimatedValue(4.8, { decimals: 1, useGrouping: false })).toBe("4.8");
  });
});

describe("Micro-interaction integration across app", () => {
  it("applies global button press styling with reduced-motion and drag-handle safeguards", () => {
    const css = readSource("src/styles.css");
    const buttonTsx = readSource("src/components/ui/button.tsx");
    const profileCard = readSource("src/components/ProfileCard.tsx");
    const customLinks = readSource("src/components/CustomLinksList.tsx");
    const linksManager = readSource("src/components/dashboard/MyLinksManager.tsx");

    expect(css).toContain("not([data-no-press]):active");
    expect(css).toContain("scale: 0.968;");
    expect(css).toContain("scale: 1 !important;");
    expect(buttonTsx).toContain('data-slot="button"');
    expect(profileCard).toContain('data-tactile-press="true"');
    expect(customLinks).toContain('data-tactile-press="true"');
    expect(linksManager).toContain('data-no-press="true"');
  });

  it("wires sliding tab indicators across dashboard, shared tabs, and landing navbar", () => {
    const filesWithIndicator = [
      "src/components/dashboard/DashboardSidebar.tsx",
      "src/routes/dashboard.index.tsx",
      "src/components/ui/tabs.tsx",
      "src/components/dashboard/ProfileAppearanceEditor.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/FeedbackSettingsSection.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/MyLinksManager.tsx",
      "src/routes/index.tsx",
    ];

    for (const file of filesWithIndicator) {
      expect(readSource(file)).toContain("SlidingIndicator");
    }

    expect(readSource("src/routes/index.tsx")).toContain("resolveActiveSectionId");
  });

  it("wires animated number counters across dashboard analytics, feedbacks, notifications, and landing page", () => {
    const filesWithCounter = [
      "src/components/dashboard/AnalyticsMetricCard.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/NotificationCenter.tsx",
      "src/routes/index.tsx",
      "src/components/landing/LandingShowcaseMockups.tsx",
    ];

    for (const file of filesWithCounter) {
      expect(readSource(file)).toContain("AnimatedNumber");
    }
  });

  it("wires expanding buttons across interactive controls without line wrapping", () => {
    const filesWithExpanding = [
      "src/components/ExpandingButton.tsx",
      "src/components/landing/LandingShowcaseMockups.tsx",
      "src/routes/index.tsx",
      "src/routes/dashboard.settings.tsx",
      "src/components/QrCode.tsx",
      "src/components/dashboard/AccountHelpChat.tsx",
      "src/components/dashboard/NotificationCenter.tsx",
      "src/components/dashboard/MyLinksManager.tsx",
      "src/components/dashboard/ProfileDetailsForm.tsx",
      "src/components/dashboard/ProfileAppearanceEditor.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/ShareProfileCard.tsx",
    ];

    for (const file of filesWithExpanding) {
      const src = readSource(file);
      expect(src).toMatch(/ExpandingButton|ExpandingLabel|expanding/i);
    }
  });

  it("wires interruptible FLIP sorting and damped-spring trackers across sortable lists and indicators", () => {
    const filesWithFlip = [
      "src/components/landing/LandingShowcaseMockups.tsx",
      "src/components/dashboard/CountriesAnalytics.tsx",
      "src/components/dashboard/SocialAnalyticsChart.tsx",
      "src/components/dashboard/ProfileIconPackPicker.tsx",
      "src/components/dashboard/NotificationCenter.tsx",
      "src/components/dashboard/MyLinksManager.tsx",
      "src/routes/dashboard.feedbacks.tsx",
    ];

    for (const file of filesWithFlip) {
      expect(readSource(file)).toContain("FlipList");
    }

    expect(readSource("src/components/SlidingIndicator.tsx")).toContain("stepRectSpring");
    expect(readSource("src/components/AnimatedNumber.tsx")).toContain("stepSpring");
    expect(readSource("src/components/FlipList.tsx")).toContain("getBoundingClientRect");
    expect(readSource("src/components/ui/accordion.tsx")).toContain("forceMount");
  });

  it("wires global UndoProvider and animated Undo scheduling across all delete flows", () => {
    expect(readSource("src/routes/__root.tsx")).toContain("UndoProvider");
    expect(readSource("src/routes/__root.tsx")).toContain("MotionConfig");

    const filesWithUndo = [
      "src/components/dashboard/NotificationCenter.tsx",
      "src/components/dashboard/MyLinksManager.tsx",
      "src/components/dashboard/AppRatingCard.tsx",
      "src/routes/dashboard.feedbacks.tsx",
      "src/components/dashboard/ProfileDetailsForm.tsx",
      "src/components/dashboard/ProfileAppearanceEditor.tsx",
    ];

    for (const file of filesWithUndo) {
      expect(readSource(file)).toContain("scheduleUndo");
    }
  });
});
