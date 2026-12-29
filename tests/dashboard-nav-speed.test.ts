import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const rootDir = resolve(import.meta.dirname, "..");
const read = (relPath: string) => readFileSync(resolve(rootDir, relPath), "utf8");

describe("dashboard navigation speed fixes (1, 2, 4)", () => {
  it("keeps 5-minute freshness defaults and preserves long-polling fallback", () => {
    const routerSrc = read("src/router.tsx");
    const myProfileSrc = read("src/hooks/use-my-profile.ts");
    const decorationsSrc = read("src/lib/profile-decorations.ts");
    const badgeSrc = read("src/lib/verified-badge.ts");
    const firebaseSrc = read("src/lib/firebase.ts");

    expect(routerSrc).toContain("staleTime: 5 * 60_000");
    expect(routerSrc).toContain("defaultPreloadStaleTime: 5 * 60_000");
    expect(myProfileSrc.match(/staleTime: 5 \* 60_000/g)?.length).toBeGreaterThanOrEqual(2);
    expect(decorationsSrc).toContain("staleTime: 5 * 60_000");
    expect(badgeSrc).toContain("staleTime: 5 * 60_000");
    expect(firebaseSrc).toContain("experimentalForceLongPolling: true");
  });

  it("short-circuits dashboard beforeLoad when auth is cached and guards prefetches with freshness", () => {
    const dashboardSrc = read("src/routes/dashboard.tsx");
    const sidebarSrc = read("src/components/dashboard/DashboardSidebar.tsx");

    expect(dashboardSrc).toContain("isQueryFresh(");
    expect(dashboardSrc).toContain("if (cachedAuth) {");
    expect(dashboardSrc).not.toContain("beforeLoad: async");
    expect(sidebarSrc).toContain("preloadedDashboardRoutes");
    expect(sidebarSrc).toContain("await router.preloadRoute({ to })");
  });

  it("shares the full custom-links cache and cover query cache without collisions", () => {
    const previewSrc = read("src/components/dashboard/ProfilePreview.tsx");
    const detailsSrc = read("src/components/dashboard/ProfileDetailsForm.tsx");

    expect(previewSrc).toContain("fetchCustomLinks(profile.id, false)");
    expect(previewSrc).toContain("select: selectEnabledCustomLinks");
    expect(previewSrc).not.toContain("fetchCustomLinks(profile.id, true)");
    expect(detailsSrc).toContain('queryKey: ["cover", profile.cover_photo_path]');
    expect(detailsSrc).not.toContain("setSavedCoverUrl");
  });
});
