import { describe, expect, it } from "vitest";

import { profileUrl, resolvePublicAppOrigin, splitProfileDisplayUrl } from "../src/lib/profiles";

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
});
