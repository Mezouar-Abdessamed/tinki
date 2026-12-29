import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import {
  clearTranslationCache,
  collectMutationWork,
  COMPILED_PATTERN_COUNT,
  formatFromVisitorsTranslation,
  formatUniqueVisitorsTranslation,
  translateTrimmedCached,
  translateWithPatterns,
} from "../src/lib/i18n-engine";
import { FR } from "../src/lib/i18n-fr";

describe("2.2 i18n-engine hoisted patterns & cached lookups", () => {
  afterEach(() => {
    clearTranslationCache();
  });

  it("compiles pattern tables once at module scope for every non-English locale", () => {
    expect(COMPILED_PATTERN_COUNT.ar).toBeGreaterThanOrEqual(30);
    expect(COMPILED_PATTERN_COUNT.fr).toBeGreaterThanOrEqual(30);
    expect(COMPILED_PATTERN_COUNT.es).toBeGreaterThanOrEqual(30);
    expect(COMPILED_PATTERN_COUNT.de).toBeGreaterThanOrEqual(30);
  });

  it("preserves exact pattern outputs across AR, FR, ES, and DE including Arabic bidi isolation", () => {
    expect(translateWithPatterns("Your page lives at /ali", "ar", AR)).toBe(
      `${AR["Your page lives at"]} \u2066/ali\u2069`,
    );
    expect(translateWithPatterns("Notifications (4)", "fr", FR)).toBe("Notifications (4)");
    expect(translateWithPatterns("See all (12 countries)", "es", ES)).toBe("Ver todos (12 países)");
    expect(translateWithPatterns("Resend code in 25s", "de", DE)).toBe(
      "Code erneut senden in 25 s",
    );
    expect(translateWithPatterns("Unmatched string", "fr", FR)).toBeNull();
  });

  it("formats visitor plurals using cached Intl.PluralRules for Arabic and standard rules elsewhere", () => {
    expect(formatFromVisitorsTranslation(FR, "Not a visitor string", "fr")).toBeNull();
    expect(formatFromVisitorsTranslation(FR, "from 1 visitor", "fr")).toBe(
      FR["from {count} visitor"]?.replace("{count}", "1"),
    );
    expect(formatFromVisitorsTranslation(ES, "from 8 visitors", "es")).toBe(
      ES["from {count} visitors"]?.replace("{count}", "8"),
    );
    expect(formatFromVisitorsTranslation(AR, "from 2 visitors", "ar")).toBe(
      AR["from {count} visitors (two)"]?.replace("{count}", "2"),
    );
    expect(formatFromVisitorsTranslation(AR, "from 5 visitors", "ar")).toBe(
      AR["from {count} visitors (few)"]?.replace("{count}", "5"),
    );
  });

  it("caches both hits and misses per locale until cleared", () => {
    let getterReads = 0;
    const dict = {
      get Login() {
        getterReads += 1;
        return "Connexion";
      },
    };
    expect(translateTrimmedCached("Login", "fr", dict)).toBe("Connexion");
    expect(translateTrimmedCached("Login", "fr", dict)).toBe("Connexion");
    expect(translateTrimmedCached("Login", "fr", dict)).toBe("Connexion");
    expect(getterReads).toBe(1);

    clearTranslationCache("fr");
    expect(translateTrimmedCached("Login", "fr", dict)).toBe("Connexion");
    expect(getterReads).toBe(2);

    // Misses are also cached so unmatched nodes never rescan regex tables repeatedly.
    expect(translateTrimmedCached("plain-token-123", "fr", dict)).toBeNull();
    expect(translateTrimmedCached("plain-token-123", "fr", dict)).toBeNull();
  });
});

describe("2.2 mutation batch deduplication", () => {
  type FakeNode = { id: string; connected: boolean; parent?: FakeNode };

  const isConnected = (n: FakeNode) => n.connected;
  const containsNode = (ancestor: FakeNode, descendant: FakeNode) => {
    let curr = descendant.parent;
    while (curr) {
      if (curr === ancestor) return true;
      curr = curr.parent;
    }
    return false;
  };

  it("prunes disconnected nodes, duplicate targets, and nested nodes covered by an added ancestor", () => {
    const parent: FakeNode = { id: "parent", connected: true };
    const child: FakeNode = { id: "child", connected: true, parent };
    const grandchildText: FakeNode = { id: "grandchildText", connected: true, parent: child };
    const detached: FakeNode = { id: "detached", connected: false };
    const outsideText: FakeNode = { id: "outsideText", connected: true };
    const outsideAttr: FakeNode = { id: "outsideAttr", connected: true };

    const batch = collectMutationWork(
      [
        { type: "childList", target: parent, addedNodes: [child, parent, detached] },
        { type: "characterData", target: grandchildText, addedNodes: [] },
        { type: "characterData", target: outsideText, addedNodes: [] },
        { type: "characterData", target: outsideText, addedNodes: [] },
        { type: "attributes", target: child, addedNodes: [] },
        { type: "attributes", target: outsideAttr, addedNodes: [] },
        { type: "attributes", target: outsideAttr, addedNodes: [] },
      ],
      isConnected,
      containsNode,
    );

    expect(batch.addedRoots).toEqual([parent]);
    expect(batch.textNodes).toEqual([outsideText]);
    expect(batch.attrElements).toEqual([outsideAttr]);
  });
});

describe("2.2 LanguageProvider static optimization boundaries", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  it("uses hoisted engine, TreeWalker subtree pruning, safe write guards, and mount skip", () => {
    const src = readFileSync(resolve(rootDir, "src/lib/i18n.tsx"), "utf8");
    expect(src).toContain("collectMutationWork");
    expect(src).toContain("translateTrimmedCached");
    expect(src).toContain("NodeFilter.FILTER_REJECT");
    expect(src).toContain("hasTranslatedAnyNode");
    expect(src).toContain("finally {");
    expect(src).not.toContain("new Intl.PluralRules");
  });

  it("protects user bio text from translation in ProfileCard and LinkPreviewCard", () => {
    const profileCard = readFileSync(resolve(rootDir, "src/components/ProfileCard.tsx"), "utf8");
    const bioSection = profileCard.slice(
      profileCard.indexOf("{profile.bio ?"),
      profileCard.indexOf("{profile.bio ?") + 260,
    );
    expect(bioSection).toContain('translate="no"');
    expect(bioSection).toContain('data-no-i18n=""');

    const linkPreview = readFileSync(
      resolve(rootDir, "src/components/dashboard/LinkPreviewCard.tsx"),
      "utf8",
    );
    expect(linkPreview).toContain('translate={trimmedBio ? "no" : undefined}');
    expect(linkPreview).toContain('data-no-i18n={trimmedBio ? "" : undefined}');
  });

  it("translates visitor counts, About labels, password feedback, and skeleton labels across all locales", () => {
    expect(formatUniqueVisitorsTranslation(FR, "1 unique visitor", "fr")).toBe("1 visiteur unique");
    expect(formatUniqueVisitorsTranslation(ES, "4 unique visitors", "es")).toBe(
      "4 visitantes únicos",
    );
    expect(formatUniqueVisitorsTranslation(DE, "3 unique visitors", "de")).toBe(
      "3 eindeutige Besucher",
    );
    expect(formatUniqueVisitorsTranslation(AR, "1 unique visitor", "ar")).toBe("زائر فريد واحد");
    expect(formatUniqueVisitorsTranslation(AR, "2 unique visitors", "ar")).toBe("زائران فريدان");
    expect(formatUniqueVisitorsTranslation(AR, "5 unique visitors", "ar")).toBe("5 زوار فريدين");

    expect(translateWithPatterns("About Unique Visitors", "ar", AR)).toBe(
      `حول ${AR["Unique Visitors"]}`,
    );
    expect(translateWithPatterns("About Social Clicks", "fr", FR)).toBe(
      `À propos de ${FR["Social Clicks"]}`,
    );
    expect(translateWithPatterns("About Custom Link Clicks", "es", ES)).toBe(
      `Acerca de ${ES["Custom Link Clicks"]}`,
    );
    expect(translateWithPatterns("About Unique Visitors", "de", DE)).toBe(
      `Über ${DE["Unique Visitors"]}`,
    );

    const requiredKeys = [
      "visitor",
      "visitors",
      "Password strength",
      "Same as current",
      "Weak",
      "Fair",
      "Strong",
      "Very strong",
      "At least one letter",
      "At least one number",
      "Choose a different password from your current one",
      "Passwords match",
      "Use 8+ characters with at least one letter and one number.",
      "Loading page",
      "Loading dashboard",
      "Loading profile",
      "Loading",
      "Loading links",
      "Edit",
      "Delete",
    ];
    for (const dict of [AR, FR, ES, DE]) {
      for (const key of requiredKeys) {
        expect(dict[key], `Missing key "${key}"`).toBeTruthy();
      }
    }
  });
});
