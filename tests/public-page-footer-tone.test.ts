import { describe, expect, it } from "vitest";

import { resolvePublicPageFooterTone } from "@/lib/profiles";

describe("resolvePublicPageFooterTone", () => {
  it("falls back to theme tone when no custom background is set", () => {
    expect(resolvePublicPageFooterTone(null)).toBe("theme");
    expect(resolvePublicPageFooterTone({})).toBe("theme");
  });

  it("picks dark-backdrop for dark solid colors, images, and videos", () => {
    expect(
      resolvePublicPageFooterTone({
        page_background_type: "solid",
        page_background_color: "#141925",
      }),
    ).toBe("dark-backdrop");

    expect(
      resolvePublicPageFooterTone({
        page_background_type: "solid",
        page_background_color: "#f8fafc",
        page_background_use_image: true,
        page_background_image_url: "https://example.com/photo.jpg",
      }),
    ).toBe("dark-backdrop");

    expect(
      resolvePublicPageFooterTone({
        page_background_type: "solid",
        page_background_color: "#f8fafc",
        page_background_use_image: true,
        page_background_media_type: "video",
        page_background_video_url: "https://example.com/loop.mp4",
      }),
    ).toBe("dark-backdrop");
  });

  it("picks light-backdrop for light solid colors and light gradients", () => {
    expect(
      resolvePublicPageFooterTone({
        page_background_type: "solid",
        page_background_color: "#f8fafc",
      }),
    ).toBe("light-backdrop");

    expect(
      resolvePublicPageFooterTone({
        page_background_type: "linear",
        page_background_color: "#eef2ff",
        page_gradient_color: "#dbeafe",
      }),
    ).toBe("light-backdrop");
  });
});
