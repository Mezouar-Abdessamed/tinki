import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockStore, mockGetDoc, mockUpdateDoc } = vi.hoisted(() => {
  const store = new Map<string, Record<string, unknown>>();

  const makeSnapshot = (pathStr: string) => {
    const data = store.get(pathStr);
    return {
      exists: () => data !== undefined,
      id: pathStr.split("/").pop() ?? "",
      data: () => (data ? structuredClone(data) : undefined),
    };
  };

  return {
    mockStore: store,
    mockGetDoc: vi.fn(async (ref: { path: string }) => makeSnapshot(ref.path)),
    mockUpdateDoc: vi.fn(async (ref: { path: string }, data: Record<string, unknown>) => {
      const prev = store.get(ref.path);
      if (!prev) throw new Error(`Missing doc ${ref.path}`);
      store.set(ref.path, { ...prev, ...data });
    }),
    mockAuth: {
      currentUser: {
        uid: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2",
        email: "249829704+Mezouar-Abdessamed@users.noreply.github.com",
        emailVerified: true,
        displayName: "MEZOUAR ABDESSAMED",
        isAnonymous: false,
        tenantId: null,
        providerData: [{ providerId: "google.com", email: "249829704+Mezouar-Abdessamed@users.noreply.github.com" }],
        reload: vi.fn(async () => undefined),
        getIdTokenResult: vi.fn(async () => ({ claims: { email_verified: true } })),
        getIdToken: vi.fn(async () => "fake-id-token"),
      } as {
        uid: string;
        email: string;
        emailVerified: boolean;
        displayName: string;
        isAnonymous: boolean;
        tenantId: null;
        providerData: Array<{ providerId: string; email: string }>;
        reload: () => Promise<void>;
        getIdTokenResult: () => Promise<{ claims: { email_verified: boolean } }>;
        getIdToken: () => Promise<string>;
      } | null,
    },
  };
});

vi.mock("firebase/app", () => ({
  getApp: vi.fn(() => ({})),
  getApps: vi.fn(() => [{}]),
  initializeApp: vi.fn(() => ({})),
}));

vi.mock("firebase/auth", () => ({
  browserLocalPersistence: {},
  getAuth: vi.fn(() => mockAuth),
  setPersistence: vi.fn(async () => undefined),
}));

vi.mock("firebase/firestore", () => ({
  Timestamp: class {},
  collection: vi.fn((_db, name: string) => ({ name })),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db, ...segments: string[]) => ({ path: segments.join("/") })),
  getDoc: mockGetDoc,
  getDocFromServer: mockGetDoc,
  getDocs: vi.fn(async () => ({ docs: [] })),
  getFirestore: vi.fn(() => ({})),
  initializeFirestore: vi.fn(() => ({})),
  orderBy: vi.fn(),
  query: vi.fn((ref) => ref),
  serverTimestamp: vi.fn(() => "2026-12-20T02:42:00.000Z"),
  setDoc: vi.fn(),
  updateDoc: mockUpdateDoc,
  where: vi.fn(),
  writeBatch: vi.fn(),
}));

import { buildCreateProfilePayload, PROFILE_DEFAULTS } from "../src/lib/firestore-payloads";
import {
  fetchProfileByIdFirestore,
  updateMyProfileFirestore,
} from "../src/lib/firestore-repository";

function makeFull57FieldDoc(): Record<string, unknown> {
  return buildCreateProfilePayload({
    uid: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2",
    username: "abdessamed",
    displayName: "MEZOUAR ABDESSAMED",
    seed: {
      bio: "Tinki Founder",
      avatar_path: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2/avatar.jpg",
      cover_photo_path: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2/cover.jpg",
      cover_photo_x: 29,
      cover_photo_y: 50,
      show_qr_button: true,
      instagram_url: "https://www.instagram.com/mushi.ggh",
      x_url: "https://x.com/abdessamed_mez",
      qr_foreground_color: "#0f766e",
      qr_module_shape: "rounded",
      qr_eye_shape: "rounded",
    },
    createdAt: "2026-12-18T13:57:02.004Z",
    updatedAt: "2026-12-19T18:00:54.702Z",
  });
}

describe("Customize Profile appearance save & PROFILE_DEFAULTS backfill (unit/contract tests)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStore.clear();
    mockAuth.currentUser = {
      uid: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2",
      email: "249829704+Mezouar-Abdessamed@users.noreply.github.com",
      emailVerified: true,
      displayName: "MEZOUAR ABDESSAMED",
      isAnonymous: false,
      tenantId: null,
      providerData: [{ providerId: "google.com", email: "249829704+Mezouar-Abdessamed@users.noreply.github.com" }],
      reload: vi.fn(async () => undefined),
      getIdTokenResult: vi.fn(async () => ({ claims: { email_verified: true } })),
      getIdToken: vi.fn(async () => "fake-id-token"),
    };
  });

  it("updates only requested appearance fields + updated_at on a complete 57-field profile and preserves all other fields", async () => {
    const initialDoc = makeFull57FieldDoc();
    expect(Object.keys(initialDoc)).toHaveLength(57);
    mockStore.set("profiles/0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2", structuredClone(initialDoc));

    const appearancePatch = {
      card_background_type: "linear" as const,
      card_background_color: "#111827",
      card_gradient_color: "#1F2937",
      card_gradient_angle: 135,
      social_icon_color: "#E8EDF4",
      social_icon_bg_color: "#252A38",
      page_background_type: "linear" as const,
      page_background_color: "#0B1020",
      page_gradient_color: "#1E293B",
      page_gradient_angle: 160,
      page_background_use_image: false,
      page_background_image_url: "/presets/floral.svg",
      page_background_image_mode: "cover" as const,
      page_background_media_type: "image" as const,
      page_background_video_url: null,
      name_font_family: "serif" as const,
      name_font_weight: 700,
      name_font_style: "italic" as const,
      bio_font_family: "mono" as const,
      bio_font_weight: 500,
      bio_font_style: "normal" as const,
      name_color: "#F8FAFC",
      bio_color: "#CBD5E1",
    };

    const saved = await updateMyProfileFirestore(appearancePatch);

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    const sentPayload = mockUpdateDoc.mock.calls[0]?.[1] as Record<string, unknown>;

    // Must send ONLY the 23 requested appearance keys + updated_at (no redundant backfills)
    expect(Object.keys(sentPayload).sort()).toEqual(
      [...Object.keys(appearancePatch), "updated_at"].sort(),
    );

    const storedAfter = mockStore.get("profiles/0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2")!;
    expect(Object.keys(storedAfter)).toHaveLength(57);
    expect(storedAfter["id"]).toBe("0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2");
    expect(storedAfter["username"]).toBe("abdessamed");
    expect(storedAfter["verified"]).toBe(true);
    expect(storedAfter["created_at"]).toBe("2026-12-18T13:57:02.004Z");
    expect(storedAfter["updated_at"]).toBe("2026-12-20T02:42:00.000Z");

    // Existing non-appearance values and explicit nulls remain untouched
    expect(storedAfter["display_name"]).toBe("MEZOUAR ABDESSAMED");
    expect(storedAfter["bio"]).toBe("Tinki Founder");
    expect(storedAfter["github_url"]).toBeNull();
    expect(storedAfter["x_url"]).toBe("https://x.com/abdessamed_mez");
    expect(storedAfter["qr_foreground_color"]).toBe("#0f766e");

    // Reload returns updated appearance + preserved identity/links
    const reloaded = await fetchProfileByIdFirestore("0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2");
    expect(reloaded?.card_background_color).toBe("#111827");
    expect(reloaded?.name_font_family).toBe("serif");
    expect(reloaded?.name_font_style).toBe("italic");
    expect(reloaded?.bio_color).toBe("#CBD5E1");
    expect(saved.card_background_color).toBe("#111827");
  });

  it("backfills only genuinely missing PROFILE_DEFAULTS fields on legacy incomplete profiles without overwriting existing values or nulls", async () => {
    // Legacy incomplete doc missing newer fields (e.g. cover_photo_*, show_qr_button, name_color, bio_color, etc.),
    // while explicitly having bio: null, github_url: null, card_background_color: "#223344", verified: true.
    const legacyDoc: Record<string, unknown> = {
      id: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2",
      username: "abdessamed",
      display_name: "Legacy Name",
      bio: null,
      avatar_path: null,
      verified: true,
      instagram_url: "https://instagram.com/abdessamed",
      github_url: null,
      card_background_type: "solid",
      card_background_color: "#223344",
      card_gradient_color: "#173D38",
      card_gradient_angle: 135,
      page_background_type: "solid",
      page_background_color: "#10131A",
      page_gradient_color: "#173D38",
      page_gradient_angle: 135,
      qr_foreground_color: "#0f766e",
      qr_background_color: "#ffffff",
      qr_margin: 4,
      qr_error_correction: "M",
      qr_module_shape: "square",
      qr_eye_shape: "square",
      created_at: "2025-01-01T00:00:00.000Z",
      updated_at: "2025-06-01T00:00:00.000Z",
    };
    const originalKeys = new Set(Object.keys(legacyDoc));
    mockStore.set("profiles/0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2", structuredClone(legacyDoc));

    await updateMyProfileFirestore({
      page_background_color: "#090D16",
      name_font_weight: 700,
    });

    const sentPayload = mockUpdateDoc.mock.calls[0]?.[1] as Record<string, unknown>;

    // Existing keys NOT in the patch (including existing nulls bio/github_url and verified: true) must NOT be in sentPayload
    expect("bio" in sentPayload).toBe(false);
    expect("github_url" in sentPayload).toBe(false);
    expect("instagram_url" in sentPayload).toBe(false);
    expect("display_name" in sentPayload).toBe(false);
    expect("card_background_color" in sentPayload).toBe(false);
    expect("verified" in sentPayload).toBe(false);
    expect("id" in sentPayload).toBe(false);
    expect("username" in sentPayload).toBe(false);
    expect("created_at" in sentPayload).toBe(false);

    // Every missing key from PROFILE_DEFAULTS (excluding verified) must be added
    const expectedMissingKeys = Object.keys(PROFILE_DEFAULTS).filter(
      (k) => k !== "verified" && !originalKeys.has(k),
    );
    for (const k of expectedMissingKeys) {
      expect(k in sentPayload).toBe(true);
    }
    // Explicit patch values take precedence over defaults
    expect(sentPayload["name_font_weight"]).toBe(700);
    expect(sentPayload["page_background_color"]).toBe("#090D16");

    // Stored document now has all 57 keys and preserves id, username, verified, created_at, and existing nulls
    const storedAfter = mockStore.get("profiles/0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2")!;
    expect(Object.keys(storedAfter)).toHaveLength(57);
    expect(storedAfter["id"]).toBe("0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2");
    expect(storedAfter["username"]).toBe("abdessamed");
    expect(storedAfter["verified"]).toBe(true);
    expect(storedAfter["created_at"]).toBe("2025-01-01T00:00:00.000Z");
    expect(storedAfter["bio"]).toBeNull();
    expect(storedAfter["github_url"]).toBeNull();
    expect(storedAfter["display_name"]).toBe("Legacy Name");
    expect(storedAfter["card_background_color"]).toBe("#223344");
    expect(storedAfter["cover_photo_x"]).toBe(50);
    expect(storedAfter["show_qr_button"]).toBe(true);
  });

  it("rejects unauthenticated and unverified updates before attempting Firestore writes", async () => {
    mockStore.set("profiles/0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2", makeFull57FieldDoc());

    mockAuth.currentUser = null;
    await expect(updateMyProfileFirestore({ card_background_color: "#112233" })).rejects.toThrow(
      /Not signed in/i,
    );
    expect(mockUpdateDoc).not.toHaveBeenCalled();

    mockAuth.currentUser = {
      uid: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2",
      email: "249829704+Mezouar-Abdessamed@users.noreply.github.com",
      emailVerified: false,
      displayName: "MEZOUAR ABDESSAMED",
      isAnonymous: false,
      tenantId: null,
      providerData: [{ providerId: "password", email: "249829704+Mezouar-Abdessamed@users.noreply.github.com" }],
      reload: vi.fn(async () => undefined),
      getIdTokenResult: vi.fn(async () => ({ claims: { email_verified: false } })),
      getIdToken: vi.fn(async () => "fake-id-token"),
    };
    await expect(updateMyProfileFirestore({ card_background_color: "#112233" })).rejects.toThrow(
      /verify your email/i,
    );
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });

  it("enforces owner-only profile updates, field validation, and rejects unrestricted rules in firestore.rules", () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    const profilesBlock = rules.match(/match \/profiles\/\{profileId\}[\s\S]*?\n {4}\}/)?.[0] ?? "";
    const updateHelperBlock =
      rules.match(/function isValidProfileUpdate\(profileId\)[\s\S]*?\n {4}\}/)?.[0] ?? "";

    expect(rules).not.toMatch(
      /allow\s+(write|update)\s*:\s*if\s*(true|request\.auth\s*!=\s*null)\s*;/,
    );
    expect(profilesBlock).toContain("allow update: if isVerifiedUser()");
    expect(profilesBlock).toContain("isOwner(profileId)");
    expect(profilesBlock).toContain("isValidProfileUpdate(profileId)");
    expect(updateHelperBlock).toContain("data.keys().size() == 57");
    expect(updateHelperBlock).toContain("data.id == profileId");
    expect(updateHelperBlock).toContain("!changed.hasAny(['id', 'created_at'])");
    expect(updateHelperBlock).toContain("data.updated_at == request.time");
  });
});
