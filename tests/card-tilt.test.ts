import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  PROFILE_CARD_MAX_TILT_DEG,
  PROFILE_CARD_PERSPECTIVE_PX,
  computeCardTilt,
  formatCardTiltTransform,
} from "../src/lib/card-tilt";

const rect = { left: 100, top: 50, width: 400, height: 600 };

describe("profile card 3D tilt", () => {
  it("uses a 10 degree maximum tilt angle", () => {
    expect(PROFILE_CARD_MAX_TILT_DEG).toBe(10);
  });

  it("stays flat at the center of the card", () => {
    const angles = computeCardTilt({
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      rect,
    });
    expect(angles).toEqual({ rotateX: 0, rotateY: 0 });
  });

  it("tilts each edge up to 10 degrees forward toward the mouse", () => {
    expect(computeCardTilt({ clientX: 300, clientY: 50, rect })).toEqual({
      rotateX: -10,
      rotateY: 0,
    });
    expect(computeCardTilt({ clientX: 300, clientY: 650, rect })).toEqual({
      rotateX: 10,
      rotateY: 0,
    });
    expect(computeCardTilt({ clientX: 100, clientY: 350, rect })).toEqual({
      rotateX: 0,
      rotateY: 10,
    });
    expect(computeCardTilt({ clientX: 500, clientY: 350, rect })).toEqual({
      rotateX: 0,
      rotateY: -10,
    });
  });

  it("clamps pointers outside the card and guards empty rects", () => {
    expect(computeCardTilt({ clientX: 9999, clientY: -9999, rect })).toEqual({
      rotateX: -10,
      rotateY: -10,
    });
    expect(
      computeCardTilt({
        clientX: 100,
        clientY: 100,
        rect: { left: 0, top: 0, width: 0, height: 0 },
      }),
    ).toEqual({ rotateX: 0, rotateY: 0 });
  });

  it("formats a perspective rotateX/rotateY transform string", () => {
    expect(formatCardTiltTransform({ rotateX: -5.5, rotateY: 10 })).toBe(
      `perspective(${PROFILE_CARD_PERSPECTIVE_PX}px) rotateX(-5.50deg) rotateY(10.00deg)`,
    );
  });

  it("enables tilt on public profile page and account previews, but not landing mockups", () => {
    const publicPage = readFileSync("src/routes/$username.tsx", "utf8");
    const preview = readFileSync("src/components/dashboard/ProfilePreview.tsx", "utf8");
    const landing = readFileSync("src/components/landing/LandingShowcaseMockups.tsx", "utf8");

    expect(publicPage).toMatch(/<ProfileCard[\s\S]*?\btilt\b[\s\S]*?\/>/);
    expect(preview).toMatch(/<ProfileCard[\s\S]*?\btilt\b[\s\S]*?\/>/);
    expect(landing).not.toMatch(/\btilt\b/);
  });

  it("supports touch tilt on mobile without blocking scrolling", () => {
    const card = readFileSync("src/components/ProfileCard.tsx", "utf8");
    expect(card).toContain("onPointerDown={handleTiltPointerDown}");
    expect(card).toContain("onPointerMove={handleTiltPointerMove}");
    expect(card).toContain("onPointerUp={handleTiltPointerUp}");
    expect(card).toContain("onPointerCancel={handleTiltPointerLeave}");
    expect(card).not.toContain("touch-none");
  });
});
