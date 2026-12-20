import { describe, expect, it } from "vitest";

import { profilePageBackgroundStyle } from "@/lib/profiles";

describe("profilePageBackgroundStyle", () => {
  it("uses only longhand background properties across solid, gradient, image, and video states", () => {
    const solid = profilePageBackgroundStyle({
      page_background_type: "solid",
      page_background_color: "#10131A",
      page_gradient_color: "#173D38",
      page_gradient_angle: 135,
      page_background_use_image: false,
      page_background_image_url: "/presets/floral.svg",
      page_background_image_mode: "cover",
      page_background_media_type: "image",
    });
    expect(solid).toEqual({ backgroundColor: "#10131A" });
    expect("background" in (solid ?? {})).toBe(false);

    const linear = profilePageBackgroundStyle({
      page_background_type: "linear",
      page_background_color: "#0B1020",
      page_gradient_color: "#1E293B",
      page_gradient_angle: 160,
      page_background_use_image: false,
      page_background_image_url: null,
      page_background_image_mode: "cover",
      page_background_media_type: "image",
    });
    expect(linear).toEqual({ backgroundImage: "linear-gradient(160deg, #0B1020, #1E293B)" });
    expect("background" in (linear ?? {})).toBe(false);

    const radial = profilePageBackgroundStyle({
      page_background_type: "radial",
      page_background_color: "#0B1020",
      page_gradient_color: "#1E293B",
      page_gradient_angle: 160,
      page_background_use_image: false,
      page_background_image_url: null,
      page_background_image_mode: "cover",
      page_background_media_type: "image",
    });
    expect(radial).toEqual({ backgroundImage: "radial-gradient(circle at top, #0B1020, #1E293B)" });
    expect("background" in (radial ?? {})).toBe(false);

    const coverImage = profilePageBackgroundStyle({
      page_background_type: "linear",
      page_background_color: "#10131A",
      page_gradient_color: "#173D38",
      page_gradient_angle: 135,
      page_background_use_image: true,
      page_background_image_url: "/presets/floral.svg",
      page_background_image_mode: "cover",
      page_background_media_type: "image",
    });
    expect(coverImage).toEqual({
      backgroundColor: "#10131A",
      backgroundImage: 'url("/presets/floral.svg")',
      backgroundRepeat: "no-repeat",
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundAttachment: "fixed",
    });
    expect("background" in (coverImage ?? {})).toBe(false);

    const repeatImage = profilePageBackgroundStyle({
      page_background_type: "solid",
      page_background_color: "#10131A",
      page_gradient_color: "#173D38",
      page_gradient_angle: 135,
      page_background_use_image: true,
      page_background_image_url: "/presets/geometric.svg",
      page_background_image_mode: "repeat",
      page_background_media_type: "image",
    });
    expect(repeatImage).toEqual({
      backgroundColor: "#10131A",
      backgroundImage: 'url("/presets/geometric.svg")',
      backgroundRepeat: "repeat",
      backgroundSize: "auto",
      backgroundPosition: "center",
    });
    expect("background" in (repeatImage ?? {})).toBe(false);

    const video = profilePageBackgroundStyle({
      page_background_type: "solid",
      page_background_color: "#10131A",
      page_gradient_color: "#173D38",
      page_gradient_angle: 135,
      page_background_use_image: true,
      page_background_image_url: "/presets/floral.svg",
      page_background_image_mode: "cover",
      page_background_media_type: "video",
    });
    expect(video).toEqual({ backgroundColor: "#10131A" });
    expect("background" in (video ?? {})).toBe(false);
  });
});
