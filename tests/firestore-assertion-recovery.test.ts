import { describe, expect, it } from "vitest";

import {
  FIRESTORE_ASSERTION_RELOAD_STORAGE_KEY,
  isFirestoreInternalAssertionError,
  tryConsumeFirestoreAssertionReloadAllowance,
  type StorageLike,
} from "@/lib/route-error-recovery";

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe("Firestore internal assertion recovery helpers", () => {
  it("matches ca9 and b815 Firestore internal assertion failures without matching normal errors", () => {
    expect(
      isFirestoreInternalAssertionError(
        new Error(
          'FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: ca9) CONTEXT: {"je":-1,"targetId":1010}',
        ),
      ),
    ).toBe(true);
    expect(
      isFirestoreInternalAssertionError(
        'FIRESTORE (13.5.1) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815) CONTEXT: {"dE":"..."}',
      ),
    ).toBe(true);
    expect(
      isFirestoreInternalAssertionError(new Error("Missing or insufficient permissions.")),
    ).toBe(false);
  });

  it("allows only one reload per cooldown window to prevent reload loops", () => {
    const storage = createMemoryStorage();
    expect(tryConsumeFirestoreAssertionReloadAllowance(storage, 10_000, 30_000)).toBe(true);
    expect(storage.getItem(FIRESTORE_ASSERTION_RELOAD_STORAGE_KEY)).toBe("10000");
    expect(tryConsumeFirestoreAssertionReloadAllowance(storage, 20_000, 30_000)).toBe(false);
    expect(tryConsumeFirestoreAssertionReloadAllowance(storage, 45_000, 30_000)).toBe(true);
  });
});
