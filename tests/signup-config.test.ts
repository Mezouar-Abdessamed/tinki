import { describe, expect, it } from "vitest";
import { EMAIL_SIGNUP_ENABLED, registrationEntryPath } from "../src/lib/signup-config";

describe("email signup availability", () => {
  it("enables the requested email/password signup", () => {
    expect(EMAIL_SIGNUP_ENABLED).toBe(true);
  });

  it("routes account-creation entry points to /register", () => {
    expect(registrationEntryPath()).toBe("/register");
  });
});
