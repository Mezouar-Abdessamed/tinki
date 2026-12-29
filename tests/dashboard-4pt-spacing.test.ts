import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const HALF_UNIT_SPACING_RE =
  /\b(?:(?:sm|md|lg|xl|2xl|rtl|ltr|hover|focus|focus-visible|focus-within|dark):)*-?(?:p|px|py|pt|pb|ps|pe|m|mx|my|mt|mb|ms|me|gap|gap-x|gap-y|space-x|space-y)-[0-9]+\.5\b/g;

function getDashboardFiles(): string[] {
  const routes = readdirSync(resolve("src/routes"))
    .filter((f) => f.startsWith("dashboard") && f.endsWith(".tsx"))
    .map((f) => join("src/routes", f));
  const components = readdirSync(resolve("src/components/dashboard"))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => join("src/components/dashboard", f));
  return [...routes, ...components];
}

describe("dashboard 4-point spacing system", () => {
  it("contains zero half-unit (2px/6px/10px/14px) padding, margin, gap, or space classes across all dashboard files", () => {
    const violations: string[] = [];

    for (const relPath of getDashboardFiles()) {
      const content = readFileSync(resolve(relPath), "utf8");
      const matches = content.match(HALF_UNIT_SPACING_RE);
      if (matches && matches.length > 0) {
        violations.push(`${relPath}: ${[...new Set(matches)].join(", ")}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
