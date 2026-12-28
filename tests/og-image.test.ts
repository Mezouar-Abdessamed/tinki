import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import {
  buildOgCardSvg,
  buildOgDefaultCardSvg,
  buildOgImageVersionToken,
  buildOgTheme,
  computeOgCardGeometry,
  computeOgPreviewVersion,
  containsArabic,
  cssAngleToSvgCoords,
  escapeXml,
  normalizeOgUsername,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  OG_RENDER_VERSION,
  ogInitials,
  resolveOgActiveSocialPlatforms,
  resolveOgImageFormat,
  sanitizeHexColor,
  truncateOgText,
} from "@/lib/og-image-logic";
import { getEmbeddedOgFontBuffers } from "@/server/og-fonts.server";
import {
  renderOgCardImage,
  renderOgCardPng,
  renderOgDefaultCardImage,
  renderOgDefaultCardPng,
} from "@/server/og-image.server";

describe("og-image-logic", () => {
  it("normalizes valid usernames and rejects unsafe paths", () => {
    expect(normalizeOgUsername("Abdessamed.png")).toBe("abdessamed");
    expect(normalizeOgUsername("Abdessamed.jpg")).toBe("abdessamed");
    expect(normalizeOgUsername("Abdessamed.jpeg")).toBe("abdessamed");
    expect(normalizeOgUsername("  USER_01-x  ")).toBe("user_01-x");
    expect(normalizeOgUsername("tinki.png")).toBe("tinki");
    expect(normalizeOgUsername("../etc/passwd")).toBeNull();
    expect(normalizeOgUsername("a".repeat(25))).toBeNull();
    expect(normalizeOgUsername("bad/name")).toBeNull();
    expect(normalizeOgUsername("hello world")).toBeNull();
    expect(resolveOgImageFormat("abdessamed.jpg")).toBe("jpeg");
    expect(resolveOgImageFormat("abdessamed.JPEG")).toBe("jpeg");
    expect(resolveOgImageFormat("abdessamed.png")).toBe("png");
    expect(resolveOgImageFormat("abdessamed")).toBe("png");

    expect(buildOgImageVersionToken("2026-12-27T15:28:48.759Z")).toBe(
      `${OG_RENDER_VERSION}-${Math.floor(Date.parse("2026-12-27T15:28:48.759Z") / 1000)}`,
    );
    expect(buildOgImageVersionToken(1700000000123)).toBe(`${OG_RENDER_VERSION}-1700000000`);
    expect(buildOgImageVersionToken("not-a-date")).toBe(OG_RENDER_VERSION);
    expect(buildOgImageVersionToken(null)).toBe(OG_RENDER_VERSION);
    expect(buildOgImageVersionToken(undefined)).toBe(OG_RENDER_VERSION);
  });

  it("sanitizes hex colors, escapes XML special characters, and strips control chars", () => {
    expect(sanitizeHexColor("#38bdf8", "#000000")).toBe("#38BDF8");
    expect(sanitizeHexColor("red", "#123456")).toBe("#123456");
    expect(escapeXml(`<script>"x"&'y'\u0007</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&apos;y&apos;&lt;/script&gt;",
    );
  });

  it("truncates long copy, computes initials, and converts CSS gradient angles", () => {
    expect(truncateOgText("Hello   world", 20)).toBe("Hello world");
    expect(truncateOgText("One two three four five", 10)).toBe("One two t…");
    expect(ogInitials("Abdessamed Ben", "abdessamed")).toBe("AB");
    expect(ogInitials(null, "tinki")).toBe("T");
    expect(containsArabic("عبد الصمد")).toBe(true);
    expect(containsArabic("Abdessamed")).toBe(false);

    const toRight = cssAngleToSvgCoords(90);
    expect(toRight.x1).toBe("0.0%");
    expect(toRight.x2).toBe("100.0%");
  });

  it("builds light default, custom dark, and custom light themes matching ProfileCard", () => {
    const def = buildOgTheme({});
    expect(def.isDark).toBe(false);
    expect(def.cardFill).toBe("#FFFFFF");

    const customDark = buildOgTheme({
      cardBackgroundType: "linear",
      cardBackgroundColor: "#111827",
      cardGradientColor: "#1F2937",
      pageBackgroundType: "linear",
      pageBackgroundColor: "#0B1020",
      pageGradientColor: "#1E293B",
      socialIconColor: "#E8EDF4",
      socialIconBgColor: "#252A38",
    });
    expect(customDark.isDark).toBe(true);
    expect(customDark.iconBg).toBe("#252A38");
    expect(customDark.iconColor).toBe("#E8EDF4");

    const customLight = buildOgTheme({
      cardBackgroundType: "solid",
      cardBackgroundColor: "#F8FAFC",
    });
    expect(customLight.isDark).toBe(false);
    expect(customLight.textPrimary).toBe("#0F172A");
  });

  it("places verified badge in the top-end corner below cover banner", () => {
    const noCover = computeOgCardGeometry({ username: "a", hasCoverPhoto: false });
    const withCover = computeOgCardGeometry({ username: "a", hasCoverPhoto: true });
    expect(withCover.badgeCy).toBeGreaterThan(noCover.badgeCy);
    expect(withCover.badgeCx).toBe(withCover.cardX + withCover.cardW - 28);
  });

  it("renders centered card SVG with pure-vector Tinki navbar lockup between avatar and social icons, verified badge, and zero text nodes", () => {
    const geom = computeOgCardGeometry({
      username: "abdessamed",
      hasCoverPhoto: true,
      socialPlatforms: ["instagram", "facebook", "x", "discord"],
    });
    expect(geom.brandLogoY).toBeGreaterThan(geom.avatarY + geom.avatarSize);
    expect(geom.brandLogoY + geom.brandLogoH).toBeLessThan(geom.socialRowY);

    const cardSvg = buildOgCardSvg({
      username: "abdessamed",
      displayName: "Alex <Dev> & Co",
      bio: "Building fast tools for creators.",
      verified: true,
      verifiedBadgeColor: "#F59E0B",
      socialPlatforms: [
        "instagram",
        "facebook",
        "x",
        "discord",
        "youtube",
        "tiktok",
        "github",
        "x",
      ],
      customLinks: [{ name: "My Portfolio" }],
      socialIconColor: "#E8EDF4",
      socialIconBgColor: "#252A38",
      cardBackgroundType: "linear",
      cardBackgroundColor: "#111827",
      cardGradientColor: "#1F2937",
      hasCoverPhoto: true,
    });
    expect(cardSvg).toContain('fill-rule="evenodd"');
    expect(cardSvg).toContain("#F59E0B");
    expect(cardSvg).toContain("#252A38");
    expect(cardSvg).not.toContain("<text");
    expect(cardSvg).not.toContain("My Portfolio");
    expect(cardSvg).not.toContain("@abdessamed");

    const defaultSvg = buildOgDefaultCardSvg("tinki-my.ai.studio");
    expect(defaultSvg).toContain("Every social link,");
    expect(defaultSvg).toContain("tinki-my.ai.studio");
  });

  it("emits summary_large_image and OG image dimension tags on public profile route", () => {
    const routeSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/$username.tsx"),
      "utf8",
    );
    expect(routeSource).toContain('property: "og:image"');
    expect(routeSource).toContain('property: "og:image:type", content: "image/jpeg"');
    expect(routeSource).toContain('property: "og:image:width", content: "1200"');
    expect(routeSource).toContain('property: "og:image:height", content: "630"');
    expect(routeSource).toContain('name: "twitter:card", content: "summary_large_image"');
    expect(routeSource).toContain('name: "twitter:image"');
  });

  it("computes a stable numeric preview version that changes only for link-preview fields", () => {
    const base = {
      id: "user-1",
      created_at: "2025-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      username: "abdessamed",
      display_name: "Abdessamed",
      bio: "Tinki Founder",
      avatar_path: "user-1/avatar.jpg",
      cover_photo_path: "user-1/cover.jpg",
      cover_photo_x: 50,
      cover_photo_y: 40,
      verified: true,
      verified_badge_color: "#F59E0B",
      card_background_type: "linear",
      card_background_color: "#111827",
      card_gradient_color: "#1F2937",
      card_gradient_angle: 135,
      page_background_type: "linear",
      page_background_color: "#0B1020",
      page_gradient_color: "#1E293B",
      page_gradient_angle: 160,
      page_background_use_image: true,
      page_background_media_type: "image",
      page_background_image_url: "/presets/clouds.svg",
      page_background_image_mode: "cover",
      page_background_video_url: "user-1/bg.mp4",
      name_color: "#F8FAFC",
      name_font_family: "display",
      name_font_weight: 700,
      name_font_style: "normal",
      bio_color: "#94A3B8",
      bio_font_family: "sans",
      bio_font_weight: 400,
      bio_font_style: "normal",
      social_icon_color: "#E8EDF4",
      social_icon_bg_color: "#252A38",
      instagram_url: "https://instagram.com/abdessamed",
      x_url: "https://x.com/abdessamed",
      discord_url: "https://discord.gg/old",
      social_link_settings: [
        { platform: "instagram", enabled: true, position: 0 },
        { platform: "x", enabled: true, position: 1 },
        { platform: "discord", enabled: false, position: 2 },
      ],
      qr_foreground_color: "#000000",
      qr_background_color: "#FFFFFF",
      qr_margin: 2,
      qr_error_correction: "M",
      qr_module_shape: "square",
      qr_eye_shape: "square",
      show_qr_button: true,
    };

    const baseVersion = computeOgPreviewVersion(base);
    expect(Number.isInteger(baseVersion)).toBe(true);
    expect(baseVersion).toBeGreaterThan(0);
    expect(computeOgPreviewVersion({ ...base })).toBe(baseVersion);

    // Non-preview changes MUST keep the exact same version number
    expect(
      computeOgPreviewVersion({
        ...base,
        updated_at: "2026-12-28T00:00:00Z",
        qr_foreground_color: "#FF0000",
        qr_background_color: "#EEEEEE",
        qr_margin: 4,
        qr_module_shape: "dots",
        qr_eye_shape: "rounded",
        show_qr_button: false,
        name_font_family: "serif",
        name_font_weight: 400,
        name_font_style: "italic",
        bio_font_family: "mono",
        bio_color: "#123456",
        page_background_video_url: "user-1/other.mp4",
        discord_url: "https://discord.gg/new-hidden",
        instagram_url: "https://instagram.com/different-handle",
      }),
    ).toBe(baseVersion);

    // Unverified profiles ignore badge color changes; disabled bg image ignores bg url
    expect(
      computeOgPreviewVersion({ ...base, verified: false, verified_badge_color: "#F59E0B" }),
    ).toBe(computeOgPreviewVersion({ ...base, verified: false, verified_badge_color: "#38BDF8" }));
    expect(
      computeOgPreviewVersion({
        ...base,
        page_background_use_image: false,
        page_background_image_url: "/presets/floral.svg",
      }),
    ).toBe(
      computeOgPreviewVersion({
        ...base,
        page_background_use_image: false,
        page_background_image_url: "/presets/geometric.svg",
      }),
    );

    // Every preview-visible change MUST produce a different version number
    const changedCases = [
      { username: "abdessamed2" },
      { display_name: "Mezouar Abdessamed" },
      { bio: "Building Tinki" },
      { avatar_path: "user-1/avatar2.jpg" },
      { cover_photo_path: "user-1/cover2.jpg" },
      { cover_photo_x: 20 },
      { cover_photo_y: 80 },
      { verified: false },
      { verified_badge_color: "#38BDF8" },
      { card_background_type: "solid" },
      { card_background_color: "#0F172A" },
      { card_gradient_color: "#334155" },
      { card_gradient_angle: 90 },
      { page_background_type: "radial" },
      { page_background_color: "#111111" },
      { page_gradient_color: "#222222" },
      { page_gradient_angle: 45 },
      { page_background_image_url: "/presets/floral.svg" },
      { page_background_image_mode: "repeat" },
      { name_color: "#10B981" },
      { social_icon_color: "#FFFFFF" },
      { social_icon_bg_color: "#000000" },
      { github_url: "https://github.com/abdessamed" },
      { instagram_url: null },
      {
        social_link_settings: [
          { platform: "instagram", enabled: true, position: 1 },
          { platform: "x", enabled: true, position: 0 },
          { platform: "discord", enabled: false, position: 2 },
        ],
      },
      {
        social_link_settings: [
          { platform: "instagram", enabled: true, position: 0 },
          { platform: "x", enabled: true, position: 1 },
          { platform: "discord", enabled: true, position: 2 },
        ],
      },
    ];
    for (const patch of changedCases) {
      expect(computeOgPreviewVersion({ ...base, ...patch })).not.toBe(baseVersion);
    }

    expect(resolveOgActiveSocialPlatforms(base, base.social_link_settings)).toEqual([
      "instagram",
      "x",
    ]);
  });

  it("keeps displayed links and QR codes clean while Copy and Share use shareUrl", () => {
    const shareCard = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/ShareProfileCard.tsx"),
      "utf8",
    );
    expect(shareCard).toContain("const linkToShare = shareUrl ?? url;");
    expect(shareCard).toContain("navigator.clipboard.writeText(linkToShare)");
    expect(shareCard).toContain("url: linkToShare");
    expect(shareCard).toContain("<PublicLinkDisplay url={url} username={username}");
    expect(shareCard).toContain("<a href={url}");

    const qrPage = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.customize-qr-code.tsx"),
      "utf8",
    );
    expect(qrPage).toContain("<QrCode\n            value={url}");
    expect(qrPage).toContain("navigator.clipboard.writeText(shareUrl)");

    const settingsPage = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/dashboard.settings.tsx"),
      "utf8",
    );
    expect(settingsPage).toContain("<PublicLinkDisplay url={url} username={profile.username}");
    expect(settingsPage).toContain("navigator.clipboard.writeText(shareUrl)");
  });
});

describe("og-image.server sharp rendering", () => {
  it("exposes all 11 embedded OG TTF font buffers in memory", () => {
    const buffers = getEmbeddedOgFontBuffers();
    expect(buffers).toHaveLength(11);
    for (const buf of buffers) {
      expect(buf.byteLength).toBeGreaterThan(100_000);
    }
  });

  it("renders default card as a 1200x630 PNG and compact JPEG", async () => {
    const png = await renderOgDefaultCardPng("tinki-my.ai.studio");
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(OG_IMAGE_WIDTH);
    expect(meta.height).toBe(OG_IMAGE_HEIGHT);

    const jpg = await renderOgDefaultCardImage("tinki-my.ai.studio", "jpeg");
    expect(jpg.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    expect(jpg.byteLength).toBeLessThan(200_000);
    const jpgMeta = await sharp(jpg).metadata();
    expect(jpgMeta.format).toBe("jpeg");
    expect(jpgMeta.width).toBe(OG_IMAGE_WIDTH);
    expect(jpgMeta.height).toBe(OG_IMAGE_HEIGHT);
  });

  it("renders profile card JPEG under WhatsApp 300KB threshold", async () => {
    const jpg = await renderOgCardImage(
      {
        username: "creator",
        verified: true,
        verifiedBadgeColor: "#F59E0B",
        cardBackgroundType: "linear",
        cardBackgroundColor: "#111827",
        cardGradientColor: "#1F2937",
        socialPlatforms: ["instagram", "facebook", "x", "discord"],
      },
      null,
      "jpeg",
    );
    expect(jpg.subarray(0, 3).toString("hex")).toBe("ffd8ff");
    expect(jpg.byteLength).toBeLessThan(200_000);
  });

  it("renders profile card with avatar, cover banner, decoration pattern, and preset page background", async () => {
    const sampleAvatar = await sharp({
      create: {
        width: 240,
        height: 240,
        channels: 4,
        background: { r: 56, g: 189, b: 248, alpha: 1 },
      },
    })
      .webp()
      .toBuffer();

    const sampleCover = await sharp({
      create: {
        width: 1200,
        height: 500,
        channels: 4,
        background: { r: 17, g: 24, b: 39, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const fullCard = await renderOgCardPng(
      {
        username: "creator",
        displayName: "Creator Name",
        bio: "Designer & indie maker sharing work and links.",
        verified: true,
        verifiedBadgeColor: "#F59E0B",
        cardBackgroundType: "linear",
        cardBackgroundColor: "#111827",
        cardGradientColor: "#1F2937",
        cardGradientAngle: 135,
        pageBackgroundType: "linear",
        pageBackgroundColor: "#0B1020",
        pageGradientColor: "#1E293B",
        pageGradientAngle: 160,
        patternIconId: "mix-dark-bleeding-eye",
        patternIconColor: "#FFFFFF",
        socialPlatforms: ["instagram", "facebook", "x", "discord"],
        customLinks: [{ name: "Website" }],
        coverPhotoX: 50,
        coverPhotoY: 40,
      },
      {
        avatarBytes: sampleAvatar,
        coverBytes: sampleCover,
        pageBackgroundPresetPath: "/presets/floral.svg",
        pageBackgroundImageMode: "repeat",
      },
    );
    const meta = await sharp(fullCard).metadata();
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(OG_IMAGE_WIDTH);
    expect(meta.height).toBe(OG_IMAGE_HEIGHT);

    const withCorruptAssets = await renderOgCardPng(
      {
        username: "fallbackuser",
        displayName: "عبد الصمد",
        bio: "مرحبًا بكم في صفحتي الشخصية",
        verified: true,
      },
      {
        avatarBytes: Buffer.from("bad-avatar"),
        coverBytes: Buffer.from("bad-cover"),
      },
    );
    const fallbackMeta = await sharp(withCorruptAssets).metadata();
    expect(fallbackMeta.format).toBe("png");
    expect(fallbackMeta.width).toBe(OG_IMAGE_WIDTH);
    expect(fallbackMeta.height).toBe(OG_IMAGE_HEIGHT);
  });
});
