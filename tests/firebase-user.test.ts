import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { uid: "owner-123" } as { uid: string } | null },
  doc: vi.fn(() => "user-ref"),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
}));
vi.mock("../src/lib/firebase", () => ({ auth: mocks.auth, db: "db" }));
vi.mock("firebase/firestore", () => ({
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  setDoc: mocks.setDoc,
  serverTimestamp: () => "timestamp",
}));
import { saveFirebaseUser } from "../src/lib/firebase-user";

const user = { uid: "owner-123", email: "owner@example.test", displayName: null } as User;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.currentUser = { uid: user.uid };
  mocks.getDoc.mockResolvedValue({ exists: () => false });
  mocks.setDoc.mockResolvedValue(undefined);
});
describe("private Firebase user data", () => {
  it("saves only the authenticated user's account at users/{uid}", async () => {
    await saveFirebaseUser(user, "myname");
    expect(mocks.doc).toHaveBeenCalledWith("db", "users", "owner-123");
    expect(mocks.setDoc).toHaveBeenCalledWith(
      "user-ref",
      {
        uid: "owner-123",
        email: "owner@example.test",
        displayName: null,
        username: "myname",
        createdAt: "timestamp",
        updatedAt: "timestamp",
      },
      { merge: true },
    );
  });
  it("rejects writes to another user's account", async () => {
    mocks.auth.currentUser = { uid: "other-user" };
    await expect(saveFirebaseUser(user)).rejects.toThrow();
    expect(mocks.setDoc).not.toHaveBeenCalled();
  });
  it("preserves the creation date when updating an existing account", async () => {
    mocks.getDoc.mockResolvedValue({ exists: () => true });
    await saveFirebaseUser(user);
    expect(mocks.setDoc.mock.calls[0]?.[1]).not.toHaveProperty("createdAt");
  });
  it("surfaces database failures instead of claiming the user data was saved", async () => {
    mocks.setDoc.mockRejectedValue(new Error("permission-denied"));
    await expect(saveFirebaseUser(user)).rejects.toThrow("permission-denied");
  });
});
