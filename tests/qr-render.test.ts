import { describe, expect, it } from "vitest";

import { LANG_STORAGE_KEY, SUPPORTED_LANGUAGES } from "../src/lib/i18n";
import { QR_CENTER_LOGO_URL, renderQrSvg } from "../src/lib/qr-render";
import { DEFAULT_QR_SETTINGS } from "../src/lib/qr-settings";
import {
  getQrCenterBadgeMetrics,
  isCenterLogoClearedModule,
  validateQrSettings,
} from "../src/lib/qr-validation";

describe("QR center logo rendering", () => {
  it("embeds the uploaded Tinki SVG logo inside a solid inverted squircle badge matching QR colors", () => {
    expect(QR_CENTER_LOGO_URL).toBe("/assets/tinki-qr-logo.svg");
    const svg = renderQrSvg(
      "https://tinki.app/sara.designs",
      {
        ...DEFAULT_QR_SETTINGS,
        foregroundColor: "#0f766e",
        backgroundColor: "#ffffff",
      },
      220,
      { fallback: "Sara" },
    );
    expect(svg).toContain('href="/assets/tinki-qr-logo.svg"');
    expect(svg).toContain('flood-color="#ffffff"');
    expect(svg).toContain('filter="url(#qr-logo-tint-ffffff)"');
    expect(svg).toContain('fill="#0f766e" stroke="#ffffff"');
    expect(svg).toContain('paint-order="stroke"');
  });

  it("uses a high-contrast light squircle badge and dark mark on dark QR backgrounds without hardcoded white fills", () => {
    const svg = renderQrSvg(
      "https://tinki.app/sara.designs",
      {
        ...DEFAULT_QR_SETTINGS,
        foregroundColor: "#f8fafc",
        backgroundColor: "#0d1117",
      },
      220,
    );
    expect(svg).toContain('href="/assets/tinki-qr-logo.svg"');
    expect(svg).toContain('flood-color="#0d1117"');
    expect(svg).toContain('fill="#f8fafc" stroke="#0d1117"');
    expect(svg).not.toContain('fill="#ffffff"');
  });

  it("uses larger logo proportions inside a symmetric circular perimeter within coverage limits", () => {
    const standard = getQrCenterBadgeMetrics(29);
    const compact = getQrCenterBadgeMetrics(21);
    expect(standard.logoSize).toBeGreaterThanOrEqual(4.7);
    expect(compact.logoSize).toBeGreaterThanOrEqual(3.3);
    expect(standard.logoSize).toBeLessThan(standard.badgeRadius * 2);

    const count = 29;
    let cleared = 0;
    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (isCenterLogoClearedModule(r, c, count)) cleared += 1;
      }
    }
    expect(cleared).toBe(37);
    const center = (count - 1) / 2;
    expect(isCenterLogoClearedModule(center - 3, center - 3, count)).toBe(false);
    expect(isCenterLogoClearedModule(center + 3, center + 3, count)).toBe(false);
    expect(isCenterLogoClearedModule(center, center, count)).toBe(true);

    const validation = validateQrSettings("https://tinki.app/sara.designs", DEFAULT_QR_SETTINGS);
    expect(validation.issues.some((i) => i.id.startsWith("logo-coverage"))).toBe(false);
  });

  it("scopes avatar clipPath and center logo filter IDs when given an instance prefix", () => {
    const first = renderQrSvg(
      "https://tinki.app/abdessamed",
      DEFAULT_QR_SETTINGS,
      64,
      { url: "/assets/demo.jpg", fallback: "Abdessamed" },
      QR_CENTER_LOGO_URL,
      ":r1:",
    );
    const second = renderQrSvg(
      "https://tinki.app/abdessamed",
      DEFAULT_QR_SETTINGS,
      196,
      { url: "/assets/demo.jpg", fallback: "Abdessamed" },
      QR_CENTER_LOGO_URL,
      ":r2:",
    );

    expect(first).toContain('clipPath id="qr-avatar-clip-r1"');
    expect(first).toContain('clip-path="url(#qr-avatar-clip-r1)"');
    expect(first).toContain('filter id="qr-logo-tint-ffffff-r1"');
    expect(first).toContain('filter="url(#qr-logo-tint-ffffff-r1)"');

    expect(second).toContain('clipPath id="qr-avatar-clip-r2"');
    expect(second).toContain('clip-path="url(#qr-avatar-clip-r2)"');
    expect(second).toContain('filter id="qr-logo-tint-ffffff-r2"');
    expect(second).toContain('filter="url(#qr-logo-tint-ffffff-r2)"');
  });

  it("exposes all five supported languages through a shared canonical list and storage key", () => {
    expect(LANG_STORAGE_KEY).toBe("linkme-lang");
    expect(SUPPORTED_LANGUAGES.map((l) => l.code)).toEqual(["en", "fr", "es", "de", "ar"]);
  });
});
