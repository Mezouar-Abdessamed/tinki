import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  AUTH_PRECONNECT_LINKS,
  buildProfileFontStylesheetUrl,
  CORE_UI_FONT_STYLESHEET,
  ensureLanguageFontsLoaded,
  ensureProfileFontsLoaded,
  ensureStylesheetLink,
  LANGUAGE_FONT_STYLESHEETS,
  PROFILE_ALL_FONTS_STYLESHEET,
} from "../src/lib/font-loading";

function createFakeDocument(initialHrefs: string[] = []): {
  doc: Document;
  links: Array<{ rel: string; href: string; attrs: Record<string, string> }>;
} {
  const links = initialHrefs.map((href) => ({
    rel: "stylesheet",
    href,
    attrs: {} as Record<string, string>,
  }));

  const head = {
    querySelectorAll: () =>
      links.map((entry) => ({
        getAttribute: (name: string) =>
          name === "href" ? entry.href : (entry.attrs[name] ?? null),
      })),
    appendChild: (node: { rel: string; href: string; attrs: Record<string, string> }) => {
      links.push(node);
      return node;
    },
  };

  const doc = {
    head,
    createElement: () => {
      const attrs: Record<string, string> = {};
      return {
        rel: "",
        href: "",
        attrs,
        setAttribute(name: string, value: string) {
          attrs[name] = value;
        },
      };
    },
  } as unknown as Document;

  return { doc, links };
}

describe("font-loading", () => {
  it("keeps the root UI stylesheet scoped to core Latin UI fonts", () => {
    expect(CORE_UI_FONT_STYLESHEET).toContain("Bricolage+Grotesque");
    expect(CORE_UI_FONT_STYLESHEET).toContain("Plus+Jakarta+Sans");
    expect(CORE_UI_FONT_STYLESHEET).not.toContain("Alexandria");
    expect(CORE_UI_FONT_STYLESHEET).not.toContain("Fraunces");
    expect(CORE_UI_FONT_STYLESHEET).not.toContain("JetBrains+Mono");
  });

  it("maps non-English locales to dedicated font stylesheets", () => {
    expect(LANGUAGE_FONT_STYLESHEETS.ar).toContain("IBM+Plex+Sans+Arabic");
    expect(LANGUAGE_FONT_STYLESHEETS.fr).toContain("Fraunces");
    expect(LANGUAGE_FONT_STYLESHEETS.es).toContain("Outfit");
    expect(LANGUAGE_FONT_STYLESHEETS.de).toContain("Schibsted+Grotesk");
    expect(LANGUAGE_FONT_STYLESHEETS.en).toBeUndefined();
  });

  it("builds minimal deduplicated Google Fonts URLs for profile cards", () => {
    expect(buildProfileFontStylesheetUrl([])).toBeNull();
    expect(buildProfileFontStylesheetUrl([null, undefined, "unknown"])).toBeNull();

    const deduped = buildProfileFontStylesheetUrl(["mono", "mono"]);
    expect(deduped).toBe(
      "https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,300..700;1,300..700&display=swap",
    );

    const combined = buildProfileFontStylesheetUrl(["display", "serif"]);
    expect(combined).toContain("family=Space+Grotesk");
    expect(combined).toContain("family=Playfair+Display");
  });

  it("appends language and profile stylesheets idempotently without duplicates", () => {
    const { doc, links } = createFakeDocument([CORE_UI_FONT_STYLESHEET]);

    ensureLanguageFontsLoaded("en", doc);
    expect(links).toHaveLength(1);

    ensureLanguageFontsLoaded("ar", doc);
    ensureLanguageFontsLoaded("ar", doc);
    expect(links).toHaveLength(2);
    expect(links[1]?.href).toBe(LANGUAGE_FONT_STYLESHEETS.ar);
    expect(links[1]?.attrs["data-tinki-font"]).toBe("dynamic");

    ensureProfileFontsLoaded(["mono"], doc);
    ensureProfileFontsLoaded(["mono"], doc);
    expect(links).toHaveLength(3);

    ensureProfileFontsLoaded(undefined, doc);
    expect(links).toHaveLength(4);
    expect(links[3]?.href).toBe(PROFILE_ALL_FONTS_STYLESHEET);

    ensureStylesheetLink(null, doc);
    expect(links).toHaveLength(4);
    expect(AUTH_PRECONNECT_LINKS.length).toBe(3);
  });
});

describe("public route critical-path import boundaries", () => {
  const rootDir = resolve(import.meta.dirname, "..");

  it("keeps __root.tsx free of eager multi-sheet font bloat and global Firebase preconnects", () => {
    const rootSource = readFileSync(resolve(rootDir, "src/routes/__root.tsx"), "utf8");
    expect(rootSource).toContain("CORE_UI_FONT_STYLESHEET");
    expect(rootSource).not.toContain("fonts.googleapis.com/css2");
    expect(rootSource).not.toContain("identitytoolkit.googleapis.com");
    expect(rootSource).not.toContain("apis.google.com");
  });

  it("does not statically import firebase/firestore, firebase/auth, or motion/react in public wrappers", () => {
    const files = [
      "src/lib/auth.tsx",
      "src/lib/verified-badge.ts",
      "src/lib/profile-decorations.ts",
      "src/lib/upload-preferences.ts",
      "src/components/landing/ScrollReveal.tsx",
    ];

    const staticFirebaseImportRe =
      /^\s*import\s+[\s\S]*?from\s+["']firebase\/(auth|firestore)["']/m;
    const staticMotionImportRe = /^\s*import\s+[\s\S]*?from\s+["']motion\/react["']/m;

    for (const relPath of files) {
      const source = readFileSync(resolve(rootDir, relPath), "utf8");
      expect(
        source,
        `${relPath} must not statically import firebase/auth or firebase/firestore`,
      ).not.toMatch(staticFirebaseImportRe);
      expect(source, `${relPath} must not statically import motion/react`).not.toMatch(
        staticMotionImportRe,
      );
    }
  });
});
