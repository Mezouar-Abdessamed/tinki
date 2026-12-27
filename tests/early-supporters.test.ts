import { describe, expect, it } from "vitest";

import {
  EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO,
  EARLY_SUPPORTER_VERIFIED_CUTOFF_MS,
  isEarlySupporterProfile,
  isProfileVerified,
  parseProfileCreatedAtMs,
} from "@/lib/early-supporters";

describe("early supporter verified badge cutoff", () => {
  it("parses ISO strings, numbers, and Firestore timestamp-like objects", () => {
    expect(parseProfileCreatedAtMs("2026-12-25T10:00:00Z")).toBe(
      Date.parse("2026-12-25T10:00:00Z"),
    );
    expect(parseProfileCreatedAtMs(EARLY_SUPPORTER_VERIFIED_CUTOFF_MS - 1)).toBe(
      EARLY_SUPPORTER_VERIFIED_CUTOFF_MS - 1,
    );
    expect(parseProfileCreatedAtMs({ seconds: 1700000000 })).toBe(1700000000 * 1000);
    expect(
      parseProfileCreatedAtMs({ toMillis: () => EARLY_SUPPORTER_VERIFIED_CUTOFF_MS - 5000 }),
    ).toBe(EARLY_SUPPORTER_VERIFIED_CUTOFF_MS - 5000);
    expect(parseProfileCreatedAtMs({ toDate: () => new Date("2026-12-20T00:00:00Z") })).toBe(
      Date.parse("2026-12-20T00:00:00Z"),
    );
    expect(parseProfileCreatedAtMs(null)).toBeNull();
    expect(parseProfileCreatedAtMs("")).toBeNull();
  });

  it("grants verified badge strictly to existing users before the cutoff and founder", () => {
    expect(isEarlySupporterProfile("2026-12-26T19:59:59Z")).toBe(true);
    expect(isEarlySupporterProfile(EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO)).toBe(false);
    expect(isEarlySupporterProfile("2026-12-26T20:00:01Z")).toBe(false);
    expect(isEarlySupporterProfile("2027-01-01T00:00:00Z")).toBe(false);
    expect(isEarlySupporterProfile(undefined)).toBe(false);

    expect(
      isProfileVerified({
        username: "existing_user",
        verified: false,
        created_at: "2026-12-25T12:00:00Z",
      }),
    ).toBe(true);

    expect(
      isProfileVerified({
        username: "new_user",
        verified: false,
        created_at: "2026-12-26T20:00:01Z",
      }),
    ).toBe(false);

    expect(
      isProfileVerified({
        username: "abdessamed",
        verified: false,
        created_at: "2027-01-01T00:00:00Z",
      }),
    ).toBe(true);

    expect(
      isProfileVerified({
        username: "missing_ts",
        verified: false,
      }),
    ).toBe(false);
  });
});
