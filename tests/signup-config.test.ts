import { describe, expect, it } from "vitest";
import { EMAIL_SIGNUP_ENABLED, registrationEntryPath } from "../src/lib/signup-config";

describe("email signup availability", () => {
  it("disables the email/password signup entry points", () => {
    expect(EMAIL_SIGNUP_ENABLED).toBe(false);
  });

  it("routes account-creation entry points to /login", () => {
    expect(registrationEntryPath()).toBe("/login");
  });
});
