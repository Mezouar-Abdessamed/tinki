import { describe, expect, it } from "vitest";

import {
  appendProfileVersion,
  profileUrl,
  resolvePublicAppOrigin,
  splitProfileDisplayUrl,
} from "../src/lib/profiles";

describe("public profile link helpers", () => {
  it("strips the scheme and keeps the host separate from the username path", () => {
    expect(splitProfileDisplayUrl("https://tinki.app/abdessamed", "abdessamed")).toEqual({
      host: "tinki.app",
      path: "/abdessamed",
    });
    expect(
      splitProfileDisplayUrl(
        "https://ais-pre-sjhh2fi6xzkcd3a5lyyxpm-1009048555831.europe-west2.run.app/sara_99",
        "sara_99",
      ),
    ).toEqual({
      host: "ais-pre-sjhh2fi6xzkcd3a5lyyxpm-1009048555831.europe-west2.run.app",
      path: "/sara_99",
    });
  });

  it("maps AI Studio preview hosts and SSR to https://tinki-my.ai.studio", () => {
    expect(
      resolvePublicAppOrigin(
        "https://ais-dev-sjhh2fi6xzkcd3a5lyyxpm-1009048555831.europe-west2.run.app",
        "",
      ),
    ).toBe("https://tinki-my.ai.studio");
    expect(
      resolvePublicAppOrigin(
        "https://ais-pre-sjhh2fi6xzkcd3a5lyyxpm-1009048555831.europe-west2.run.app",
        "",
      ),
    ).toBe("https://tinki-my.ai.studio");
    expect(resolvePublicAppOrigin("", "")).toBe("https://tinki-my.ai.studio");
    expect(resolvePublicAppOrigin("https://tinki-my.ai.studio", "")).toBe(
      "https://tinki-my.ai.studio",
    );
    expect(resolvePublicAppOrigin("https://tinki.app", "")).toBe("https://tinki.app");
    expect(resolvePublicAppOrigin("http://localhost:3000", "https://tinki.app/")).toBe(
      "https://tinki.app",
    );
  });

  it("handles relative SSR URLs safely", () => {
    expect(splitProfileDisplayUrl("/abdessamed", "abdessamed")).toEqual({
      host: "",
      path: "/abdessamed",
    });
  });

  it("returns the published profile URL when window is unavailable", () => {
    expect(profileUrl("  abdessamed  ")).toBe("https://tinki-my.ai.studio/abdessamed");
  });

  it("appends a clean numeric ?v= param and keeps displayed paths clean", () => {
    const versioned = appendProfileVersion("https://tinki-my.ai.studio/abdessamed", 123456);
    expect(versioned).toBe("https://tinki-my.ai.studio/abdessamed?v=123456");
    expect(appendProfileVersion(versioned, 789)).toBe(
      "https://tinki-my.ai.studio/abdessamed?v=789",
    );
    expect(appendProfileVersion("https://tinki-my.ai.studio/abdessamed?ref=bio#top", 42)).toBe(
      "https://tinki-my.ai.studio/abdessamed?ref=bio&v=42#top",
    );
    expect(appendProfileVersion("https://tinki-my.ai.studio/abdessamed", 0)).toBe(
      "https://tinki-my.ai.studio/abdessamed",
    );
    expect(appendProfileVersion("https://tinki-my.ai.studio/abdessamed", null)).toBe(
      "https://tinki-my.ai.studio/abdessamed",
    );
    expect(splitProfileDisplayUrl(versioned, "abdessamed")).toEqual({
      host: "tinki-my.ai.studio",
      path: "/abdessamed",
    });
  });
});
