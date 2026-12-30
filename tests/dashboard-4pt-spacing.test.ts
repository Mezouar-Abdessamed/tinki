import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const HALF_UNIT_SPACING_RE =
  /\b(?:(?:sm|md|lg|xl|2xl|rtl|ltr|hover|focus|focus-visible|focus-within|dark):)*-?(?:p|px|py|pt|pb|ps|pe|m|mx|my|mt|mb|ms|me|gap|gap-x|gap-y|space-x|space-y)-[0-9]+\.5\b/g;

function collectTsxFiles(dirRel: string): string[] {
  const entries = readdirSync(resolve(dirRel), { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const rel = join(dirRel, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsxFiles(rel));
    } else if (entry.isFile() && entry.name.endsWith(".tsx")) {
      files.push(rel);
    }
  }
  return files;
}

function getDashboardFiles(): string[] {
  const routes = readdirSync(resolve("src/routes"))
    .filter((f) => f.startsWith("dashboard") && f.endsWith(".tsx"))
    .map((f) => join("src/routes", f));
  const components = readdirSync(resolve("src/components/dashboard"))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => join("src/components/dashboard", f));
  return [...routes, ...components];
}

function findHalfUnitViolations(paths: string[]): string[] {
  const violations: string[] = [];

  for (const relPath of paths) {
    const content = readFileSync(resolve(relPath), "utf8");
    const matches = content.match(HALF_UNIT_SPACING_RE);
    if (matches && matches.length > 0) {
      violations.push(`${relPath}: ${[...new Set(matches)].join(", ")}`);
    }
  }

  return violations;
}

describe("dashboard 4-point spacing system", () => {
  it("contains zero half-unit (2px/6px/10px/14px) padding, margin, gap, or space classes across all dashboard files", () => {
    expect(findHalfUnitViolations(getDashboardFiles())).toEqual([]);
  });

  it("enforces the strict 4-point spacing system across all routes and components (auth, account, public profile, landing, and UI primitives)", () => {
    const allFiles = [...collectTsxFiles("src/routes"), ...collectTsxFiles("src/components")];
    expect(findHalfUnitViolations(allFiles)).toEqual([]);
  });
});
