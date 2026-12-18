import { describe, expect, it } from "vitest";
import { isFirebaseAuthorizedDomain } from "../src/lib/firebase-auth-helpers";

describe("Firebase authorized domain matching", () => {
  it("accepts Tinki's published domain when configured", () => {
    expect(isFirebaseAuthorizedDomain("tinki.lovable.app", ["tinki.lovable.app"])).toBe(true);
  });
  it("rejects Tinki when only a different hosting domain is configured", () => {
    expect(isFirebaseAuthorizedDomain("tinki.lovable.app", ["example.firebaseapp.com"])).toBe(
      false,
    );
  });
  it("accepts subdomains but rejects misleading suffixes", () => {
    expect(isFirebaseAuthorizedDomain("preview.example.com", ["example.com"])).toBe(true);
    expect(isFirebaseAuthorizedDomain("notexample.com", ["example.com"])).toBe(false);
    expect(isFirebaseAuthorizedDomain("example.com.evil.test", ["example.com"])).toBe(false);
  });
  it("does not block sign-in when the settings response is unknown", () => {
    expect(isFirebaseAuthorizedDomain("tinki.lovable.app", undefined)).toBeNull();
    expect(isFirebaseAuthorizedDomain("tinki.lovable.app", [42])).toBeNull();
  });
});
