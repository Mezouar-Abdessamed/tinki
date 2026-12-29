import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  applyElasticResistance,
  clampElasticRawPull,
  ELASTIC_ACTIVE_CLASS,
  ELASTIC_MAX_PULL_PX,
  ELASTIC_MAX_RAW_PULL_PX,
  extractGradientEdgeColor,
  isAtScrollBoundary,
  stepElasticSpring,
} from "../src/lib/elastic-overscroll";

describe("elastic overscroll physics", () => {
  it("maps raw pulls symmetrically and stays strictly bounded below maxPull", () => {
    expect(applyElasticResistance(0)).toBe(0);
    expect(applyElasticResistance(Number.NaN)).toBe(0);

    const small = applyElasticResistance(20);
    const medium = applyElasticResistance(160);
    const huge = applyElasticResistance(100_000);

    expect(small).toBeGreaterThan(0);
    expect(medium).toBeGreaterThan(small);
    expect(huge).toBeGreaterThan(medium);
    expect(huge).toBeLessThan(ELASTIC_MAX_PULL_PX);

    // Exact odd symmetry for top vs bottom pulls
    expect(applyElasticResistance(-160)).toBeCloseTo(-medium, 6);
    expect(applyElasticResistance(-100_000)).toBeGreaterThan(-ELASTIC_MAX_PULL_PX);
  });

  it("clamps accumulated raw pull symmetrically", () => {
    expect(clampElasticRawPull(0)).toBe(0);
    expect(clampElasticRawPull(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampElasticRawPull(5000)).toBe(ELASTIC_MAX_RAW_PULL_PX);
    expect(clampElasticRawPull(-5000)).toBe(-ELASTIC_MAX_RAW_PULL_PX);
  });

  it("detects top, bottom, mid-page, and short-page scroll boundaries", () => {
    // At top of long page
    expect(isAtScrollBoundary(0, 800, 2400, "top")).toBe(true);
    expect(isAtScrollBoundary(0, 800, 2400, "bottom")).toBe(false);

    // Middle of long page
    expect(isAtScrollBoundary(500, 800, 2400, "top")).toBe(false);
    expect(isAtScrollBoundary(500, 800, 2400, "bottom")).toBe(false);

    // At bottom of long page
    expect(isAtScrollBoundary(1600, 800, 2400, "top")).toBe(false);
    expect(isAtScrollBoundary(1600, 800, 2400, "bottom")).toBe(true);

    // Short page fits viewport -> both boundaries active
    expect(isAtScrollBoundary(0, 900, 640, "top")).toBe(true);
    expect(isAtScrollBoundary(0, 900, 640, "bottom")).toBe(true);
  });

  it("converges smoothly back to zero and settles with zero velocity", () => {
    let state = { offset: 58, velocity: 0 };
    let settled = false;
    for (let i = 0; i < 180; i++) {
      const next = stepElasticSpring(state, 1 / 60);
      state = { offset: next.offset, velocity: next.velocity };
      if (next.settled) {
        settled = true;
        break;
      }
    }
    expect(settled).toBe(true);
    expect(state).toEqual({ offset: 0, velocity: 0 });
  });

  it("stays stable when given huge frame deltas after background tab sleep", () => {
    const next = stepElasticSpring({ offset: 48, velocity: 0 }, 5);
    expect(Number.isFinite(next.offset)).toBe(true);
    expect(Number.isFinite(next.velocity)).toBe(true);
    expect(Math.abs(next.offset)).toBeLessThan(60);
  });

  it("extracts top and bottom edge colors from CSS gradients", () => {
    const gradient = "linear-gradient(160deg, rgb(11, 16, 32), rgb(30, 41, 59))";
    expect(extractGradientEdgeColor(gradient, "top")).toBe("rgb(11, 16, 32)");
    expect(extractGradientEdgeColor(gradient, "bottom")).toBe("rgb(30, 41, 59)");
    expect(extractGradientEdgeColor("none", "top")).toBeNull();
    expect(extractGradientEdgeColor('url("/bg.jpg")', "bottom")).toBeNull();
  });

  it("mounts globally in root route with zero-DOM component and matching CSS rules", () => {
    const rootSrc = readFileSync(resolve("src/routes/__root.tsx"), "utf8");
    const cssSrc = readFileSync(resolve("src/styles.css"), "utf8");

    expect(rootSrc).toContain("ElasticOverscroll");
    expect(cssSrc).toContain(`html.${ELASTIC_ACTIVE_CLASS}`);
    expect(cssSrc).toContain("overscroll-behavior-y: none;");
  });
});
