import type { FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  setPersistence,
  type Auth,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Firestore,
  type QueryConstraint,
} from "firebase/firestore";

import { app as sharedApp, auth as sharedAuth, db as sharedDb } from "@/lib/firebase";
import {
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  patchFirestoreDocumentViaRest,
  probeFirestoreConnectionViaRest,
  syncAccountDocumentViaRest,
} from "@/lib/firestore-rest-fallback";
import {
  aggregateAnalyticsEvents,
  normalizeEventTimestamp,
  type AnalyticsEventRecord,
  type ProfileAnalytics,
} from "@/lib/analytics-aggregate";
import {
  ANALYTICS_DELTA_MAX_FETCH,
  ANALYTICS_DELTA_OVERLAP_MS,
  ANALYTICS_FRESH_TTL_MS,
  ANALYTICS_MAX_EVENTS_FETCH,
  clearAnalyticsCache,
  getLatestEventTimestampMs,
  mergeAnalyticsEvents,
  readAnalyticsCache,
  toAnalyticsEventRecords,
  writeAnalyticsCache,
  type CachedAnalyticsEventRecord,
} from "@/lib/analytics-cache";
import type { CustomLink, CustomLinkType } from "@/lib/custom-links";
import { isProfileVerified } from "@/lib/early-supporters";
import type { Profile } from "@/lib/profiles";
import type { SocialLinkSetting } from "@/lib/social-link-settings";
import {
  BG_TYPES,
  FONT_FAMILIES,
  FONT_STYLES,
  PROFILE_DEFAULTS,
  QR_ERROR_CORRECTIONS,
  QR_EYE_SHAPES,
  QR_MODULE_SHAPES,
  buildCreateProfilePayload,
  buildUsernameClaimPayload,
  clamp,
  enumOrFallback,
  hexOrFallback,
  hexOrNull,
  optStr,
  utf8ByteLength,
} from "@/lib/firestore-payloads";
import {
  RESERVED_USERNAMES,
  SOCIAL_PLATFORMS,
  usernameSchema,
  validateSocialUrl,
  type SocialKey,
} from "@/lib/profile-validation";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;
let connectionTested = false;
let persistenceConfigured = false;

export function getFirebaseClientApp(): FirebaseApp {
  if (cachedApp) return cachedApp;
  cachedApp = sharedApp;
  return cachedApp;
}

export function getFirebaseClientAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = sharedAuth;
  }
  if (!persistenceConfigured && typeof window !== "undefined") {
    persistenceConfigured = true;
    void setPersistence(cachedAuth, browserLocalPersistence).catch(() => {
      /* persistence unavailable in restricted private context */
    });
  }
  return cachedAuth;
}

export const db: Firestore = (() => {
  cachedDb = sharedDb;
  return cachedDb;
})();

export const auth: Auth = getFirebaseClientAuth();

async function testConnection() {
  if (typeof window === "undefined" || connectionTested) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("the client is offline") &&
      (typeof navigator === "undefined" || navigator.onLine !== false)
    ) {
      const reachable = await probeFirestoreConnectionViaRest();
      if (reachable) {
        void import("firebase/firestore")
          .then((mod) => mod.enableNetwork?.(db))
          .catch(() => undefined);
        return;
      }
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId ?? null,
          email: provider.email ?? null,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isoFromFirestoreTimestamp(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === "function") return fn().toISOString();
  }
  if (typeof value === "string" && value.trim()) return value;
  return new Date().toISOString();
}

function docToProfile(id: string, data: DocumentData): Profile & { verified: boolean } {
  const username = String(data["username"] ?? "");
  const createdAt = isoFromFirestoreTimestamp(data["created_at"]);
  return {
    ...PROFILE_DEFAULTS,
    ...(data as Partial<Profile & { verified: boolean }>),
    id,
    username,
    verified: isProfileVerified({
      username,
      verified: Boolean(data["verified"]),
      created_at: createdAt,
    }),
    created_at: createdAt,
    updated_at: isoFromFirestoreTimestamp(data["updated_at"]),
  };
}

function docToCustomLink(id: string, data: DocumentData): CustomLink {
  return {
    id,
    profile_id: String(data["profile_id"] ?? ""),
    name: String(data["name"] ?? ""),
    url: String(data["url"] ?? ""),
    icon: String(data["icon"] ?? "globe"),
    enabled: Boolean(data["enabled"] ?? true),
    position: typeof data["position"] === "number" ? data["position"] : 0,
    link_type: String(data["link_type"] ?? "link"),
    created_at: isoFromFirestoreTimestamp(data["created_at"]),
    updated_at: isoFromFirestoreTimestamp(data["updated_at"]),
  };
}

function docToSocialSetting(id: string, data: DocumentData) {
  return {
    id,
    profile_id: String(data["profile_id"] ?? ""),
    platform: String(data["platform"] ?? ""),
    enabled: Boolean(data["enabled"] ?? true),
    position: typeof data["position"] === "number" ? data["position"] : 0,
    created_at: isoFromFirestoreTimestamp(data["created_at"]),
    updated_at: isoFromFirestoreTimestamp(data["updated_at"]),
  };
}

export function isFirebaseOwnerActive(targetId?: string): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  return !targetId || user.uid === targetId;
}

export async function syncFirebaseAccountDoc(
  fbUser: FirebaseUser,
  username?: string | null,
): Promise<void> {
  if (!fbUser.email || !fbUser.emailVerified) return;
  const accountPath = `accounts/${fbUser.uid}`;
  const ref = doc(db, "accounts", fbUser.uid);
  const providers = [
    ...new Set(
      fbUser.providerData
        .map((p) =>
          p.providerId === "password"
            ? "email"
            : p.providerId === "google.com"
              ? "google"
              : p.providerId,
        )
        .filter(Boolean),
    ),
  ];
  if (providers.length === 0) providers.push("google");

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        id: fbUser.uid,
        email: fbUser.email.trim().toLowerCase().slice(0, 254),
        name: optStr(fbUser.displayName, 80),
        username: username ? username.trim().toLowerCase() : null,
        providers: providers.map((p) => p.slice(0, 32)).slice(0, 4),
        media_count: 0,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    } else {
      const current = existing.data();
      const rawNextUsername = username ? username.trim().toLowerCase() : current["username"];
      const nextUsername = optStr(rawNextUsername, 20);
      const nextName = fbUser.displayName
        ? optStr(fbUser.displayName, 80)
        : optStr(current["name"], 80);
      await updateDoc(ref, {
        email: fbUser.email.trim().toLowerCase().slice(0, 254),
        name: nextName,
        username: nextUsername,
        providers: [
          ...new Set([
            ...(Array.isArray(current["providers"]) ? current["providers"] : []),
            ...providers,
          ]),
        ]
          .map((p) => String(p).slice(0, 32))
          .slice(0, 4),
        updated_at: serverTimestamp(),
      });
    }
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await fbUser.getIdToken().catch(() => null);
      if (bearerToken) {
        const synced = await syncAccountDocumentViaRest({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: optStr(fbUser.displayName, 80),
          username: username ? username.trim().toLowerCase() : null,
          providers,
          bearerToken,
        });
        if (synced) return;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, accountPath);
  }
}

function isFirestorePermissionDenied(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code.toLowerCase() : "";
  const msg = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return (
    code === "permission-denied" ||
    code === "firestore/permission-denied" ||
    msg.includes("missing or insufficient permissions")
  );
}

function throwUsernameTakenError(): never {
  const err = new Error(
    'duplicate key value violates unique constraint "profiles_username_key"',
  ) as Error & { code?: string };
  err.code = "23505";
  throw err;
}

export async function checkUsernameAvailableFirestore(username: string): Promise<boolean> {
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) return false;
  const clean = parsed.data;
  if (RESERVED_USERNAMES.has(clean)) return false;

  const path = `usernames/${clean}`;
  let unameExists = false;
  let unameData: Record<string, unknown> | undefined;
  try {
    const snap = await getDocFromServer(doc(db, "usernames", clean));
    unameExists = snap.exists();
    unameData = unameExists ? (snap.data() as Record<string, unknown>) : undefined;
  } catch {
    try {
      const snap = await getDoc(doc(db, "usernames", clean));
      unameExists = snap.exists();
      unameData = unameExists ? (snap.data() as Record<string, unknown>) : undefined;
    } catch (error) {
      let resolved = false;
      if (typeof window !== "undefined" && isClientOfflineError(error)) {
        const restRes = await getFirestoreDocumentViaRest("usernames", clean);
        if (restRes.ok) {
          unameExists = restRes.exists;
          unameData = restRes.exists ? restRes.data : undefined;
          resolved = true;
        }
      }
      if (!resolved) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  }

  if (!unameExists) return true;

  // If the current signed-in user already reserved this handle before their profile doc
  // was created (e.g. interrupted two-step claim), allow them to complete profile creation.
  const currentUid = auth.currentUser?.uid;
  if (currentUid && unameData?.["owner_id"] === currentUid) {
    const profileSnap = await getDocFromServer(doc(db, "profiles", currentUid)).catch(() => null);
    if (profileSnap && !profileSnap.exists()) {
      return true;
    }
  }

  return false;
}

const NETWORK_NUDGE_COOLDOWN_MS = 30_000;
let lastNetworkNudgeAt = 0;

function nudgeFirestoreNetworkOnline(): void {
  if (typeof window === "undefined") return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  const now = Date.now();
  if (now - lastNetworkNudgeAt < NETWORK_NUDGE_COOLDOWN_MS) return;
  lastNetworkNudgeAt = now;
  void import("firebase/firestore").then((mod) => mod.enableNetwork?.(db)).catch(() => undefined);
}

const PROFILE_SDK_STALL_THRESHOLD_MS = 1_500;

async function fetchProfileViaRestFallback(
  uid: string,
  nudgeNetwork = false,
): Promise<Profile | null | undefined> {
  const bearerToken =
    auth.currentUser?.uid === uid
      ? await auth.currentUser.getIdToken().catch(() => undefined)
      : undefined;
  const restRes = await getFirestoreDocumentViaRest("profiles", uid, bearerToken);
  if (!restRes.ok) return undefined;
  if (nudgeNetwork) {
    nudgeFirestoreNetworkOnline();
  }
  return restRes.exists ? docToProfile(restRes.id, restRes.data) : null;
}

export async function fetchProfileByIdFirestore(uid: string): Promise<Profile | null> {
  if (!uid) return null;
  const path = `profiles/${uid}`;

  if (typeof window === "undefined") {
    try {
      const snap = await getDoc(doc(db, "profiles", uid));
      if (!snap.exists()) return null;
      return docToProfile(snap.id, snap.data());
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  let settled = false;
  let stallTimer: ReturnType<typeof setTimeout> | null = null;

  const sdkAttempt = getDoc(doc(db, "profiles", uid)).then(
    (snap): Profile | null => {
      settled = true;
      return snap.exists() ? docToProfile(snap.id, snap.data()) : null;
    },
    async (error): Promise<Profile | null> => {
      if (isClientOfflineError(error)) {
        const restProfile = await fetchProfileViaRestFallback(uid, true);
        if (restProfile !== undefined) {
          settled = true;
          return restProfile;
        }
      }
      settled = true;
      handleFirestoreError(error, OperationType.GET, path);
    },
  );

  // Avoid unhandled rejections if a stalled SDK request rejects after REST fallback wins.
  sdkAttempt.catch(() => undefined);

  const restRaceAttempt = new Promise<Profile | null>((resolve, reject) => {
    stallTimer = setTimeout(() => {
      if (settled) return;
      void fetchProfileViaRestFallback(uid)
        .then((restProfile) => {
          if (settled) return;
          if (restProfile !== undefined) {
            settled = true;
            resolve(restProfile);
            return;
          }
          sdkAttempt.then(resolve, reject);
        })
        .catch(() => {
          if (!settled) sdkAttempt.then(resolve, reject);
        });
    }, PROFILE_SDK_STALL_THRESHOLD_MS);
  });

  try {
    return await Promise.race([sdkAttempt, restRaceAttempt]);
  } finally {
    if (stallTimer !== null) clearTimeout(stallTimer);
  }
}

export async function fetchProfileByUsernameFirestore(username: string): Promise<Profile | null> {
  const clean = username.trim().toLowerCase();
  if (!clean || !/^[a-z0-9_-]{1,20}$/.test(clean)) return null;

  const unamePath = `usernames/${clean}`;
  try {
    const unameSnap = await getDoc(doc(db, "usernames", clean));
    if (unameSnap.exists()) {
      const ownerId = unameSnap.data()["owner_id"];
      if (typeof ownerId === "string" && ownerId) {
        return await fetchProfileByIdFirestore(ownerId);
      }
    }
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const restRes = await getFirestoreDocumentViaRest("usernames", clean);
      if (restRes.ok) {
        if (!restRes.exists) return null;
        const ownerId = restRes.data["owner_id"];
        if (typeof ownerId === "string" && ownerId) {
          return await fetchProfileByIdFirestore(ownerId);
        }
        return null;
      }
    }
    handleFirestoreError(error, OperationType.GET, unamePath);
  }

  return null;
}

async function ensureVerifiedAuthToken(
  user: FirebaseUser,
  action = "claiming a username",
): Promise<void> {
  if (!user.emailVerified) {
    await user.reload().catch(() => undefined);
  }
  if (!user.emailVerified) {
    throw new Error(`Please verify your email address before ${action}`);
  }
  const tokenResult = await user.getIdTokenResult();
  if (tokenResult.claims["email_verified"] !== true) {
    await user.getIdToken(true);
  }
}

export async function createProfileFirestore(
  rawUsername: string,
  seed?: Partial<Profile>,
): Promise<Profile> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  await ensureVerifiedAuthToken(user);

  const parsed = usernameSchema.safeParse(rawUsername);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid username");
  }
  const username = parsed.data;
  const available = await checkUsernameAvailableFirestore(username);
  if (!available) {
    const err = new Error(
      'duplicate key value violates unique constraint "profiles_username_key"',
    ) as Error & {
      code?: string;
    };
    err.code = "23505";
    throw err;
  }

  const uid = user.uid;
  const unameRef = doc(db, "usernames", username);
  const profileRef = doc(db, "profiles", uid);

  const existingProfileSnap = await getDocFromServer(profileRef).catch(() => getDoc(profileRef));
  if (existingProfileSnap.exists()) {
    return docToProfile(existingProfileSnap.id, existingProfileSnap.data());
  }

  const usernamePayload = buildUsernameClaimPayload({
    username,
    ownerId: uid,
    createdAt: serverTimestamp(),
  });
  const profilePayload = buildCreateProfilePayload({
    uid,
    username,
    displayName: user.displayName ?? null,
    seed,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const batch = writeBatch(db);
  batch.set(unameRef, usernamePayload);
  batch.set(profileRef, profilePayload);

  try {
    await batch.commit();
  } catch (error) {
    const currentUnameSnap = await getDocFromServer(unameRef).catch(() => null);
    if (currentUnameSnap?.exists() && currentUnameSnap.data()["owner_id"] !== uid) {
      throwUsernameTakenError();
    }

    if (isFirestorePermissionDenied(error)) {
      const ownedExistingClaim = Boolean(
        currentUnameSnap?.exists() && currentUnameSnap.data()["owner_id"] === uid,
      );
      let createdClaimInFallback = false;

      if (!ownedExistingClaim) {
        try {
          await setDoc(unameRef, usernamePayload);
          createdClaimInFallback = true;
        } catch (unameErr) {
          const raceSnap = await getDocFromServer(unameRef).catch(() => null);
          if (raceSnap?.exists() && raceSnap.data()["owner_id"] !== uid) {
            throwUsernameTakenError();
          }
          handleFirestoreError(unameErr, OperationType.WRITE, `usernames/${username}`);
        }
      }

      try {
        await setDoc(profileRef, profilePayload);
      } catch (profileErr) {
        if (createdClaimInFallback) {
          await deleteDoc(unameRef).catch(() => undefined);
        }
        handleFirestoreError(profileErr, OperationType.WRITE, `profiles/${uid}`);
      }
    } else {
      const targetPath = currentUnameSnap?.exists() ? `usernames/${username}` : `profiles/${uid}`;
      handleFirestoreError(error, OperationType.WRITE, targetPath);
    }
  }

  await syncFirebaseAccountDoc(user, username);
  const created = await fetchProfileByIdFirestore(uid);
  if (!created) throw new Error("Profile creation did not persist");
  return created;
}

export async function updateMyProfileFirestore(patch: Partial<Profile>): Promise<Profile> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  await ensureVerifiedAuthToken(user, "updating your profile");
  const uid = user.uid;
  const profileRef = doc(db, "profiles", uid);

  let rawData: DocumentData;
  let profileDocId = uid;
  try {
    const rawSnap = await getDoc(profileRef);
    if (!rawSnap.exists()) throw new Error("Profile not found");
    rawData = rawSnap.data() ?? {};
    profileDocId = rawSnap.id;
  } catch (error) {
    if (error instanceof Error && error.message === "Profile not found") {
      throw error;
    }
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await user.getIdToken().catch(() => undefined);
      const restRes = await getFirestoreDocumentViaRest("profiles", uid, bearerToken);
      if (restRes.ok) {
        nudgeFirestoreNetworkOnline();
        if (!restRes.exists) throw new Error("Profile not found");
        rawData = restRes.data;
        profileDocId = restRes.id;
      } else {
        handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
      }
    } else {
      handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
    }
  }
  const current = docToProfile(profileDocId, rawData);

  const sanitized: Record<string, unknown> = {};

  if (patch.bio !== undefined) {
    if (patch.bio !== null && utf8ByteLength(patch.bio) > 50) {
      throw new Error("Bio must be 50 characters or fewer");
    }
    sanitized["bio"] = optStr(patch.bio, 50);
  }
  if (patch.display_name !== undefined) {
    sanitized["display_name"] = optStr(patch.display_name, 80);
  }
  if (patch.avatar_path !== undefined) {
    sanitized["avatar_path"] = optStr(patch.avatar_path, 256);
  }
  if (patch.cover_photo_path !== undefined) {
    sanitized["cover_photo_path"] = optStr(patch.cover_photo_path, 256);
  }
  if (patch.cover_photo_x !== undefined) {
    sanitized["cover_photo_x"] = clamp(patch.cover_photo_x, 0, 100, 50);
  }
  if (patch.cover_photo_y !== undefined) {
    sanitized["cover_photo_y"] = clamp(patch.cover_photo_y, 0, 100, 50);
  }
  if (patch.show_qr_button !== undefined) {
    sanitized["show_qr_button"] = Boolean(patch.show_qr_button);
  }

  for (const platform of SOCIAL_PLATFORMS) {
    const val = patch[platform.field];
    if (val !== undefined) {
      if (val !== null && val !== "") {
        const err = validateSocialUrl(platform, val);
        if (err) throw new Error(`${platform.label}: ${err}`);
      }
      sanitized[platform.field] = optStr(val, 300);
    }
  }

  const bgTypeSet = new Set<string>(BG_TYPES);
  const fontFamilySet = new Set<string>(FONT_FAMILIES);
  const fontStyleSet = new Set<string>(FONT_STYLES);
  const qrEcSet = new Set<string>(QR_ERROR_CORRECTIONS);
  const qrModuleSet = new Set<string>(QR_MODULE_SHAPES);
  const qrEyeSet = new Set<string>(QR_EYE_SHAPES);

  if (patch.card_background_type !== undefined)
    sanitized["card_background_type"] = enumOrFallback(
      patch.card_background_type,
      bgTypeSet,
      current.card_background_type,
    );
  if (patch.card_background_color !== undefined) {
    sanitized["card_background_color"] = hexOrFallback(
      patch.card_background_color,
      current.card_background_color,
    );
  }
  if (patch.card_gradient_color !== undefined) {
    sanitized["card_gradient_color"] = hexOrFallback(
      patch.card_gradient_color,
      current.card_gradient_color,
    );
  }
  if (patch.card_gradient_angle !== undefined) {
    sanitized["card_gradient_angle"] = clamp(patch.card_gradient_angle, 0, 360, 135);
  }
  if (patch.social_icon_color !== undefined) {
    sanitized["social_icon_color"] = hexOrNull(patch.social_icon_color);
  }
  if (patch.social_icon_bg_color !== undefined) {
    sanitized["social_icon_bg_color"] = hexOrNull(patch.social_icon_bg_color);
  }
  if (patch.page_background_type !== undefined)
    sanitized["page_background_type"] = enumOrFallback(
      patch.page_background_type,
      bgTypeSet,
      current.page_background_type,
    );
  if (patch.page_background_color !== undefined) {
    sanitized["page_background_color"] = hexOrFallback(
      patch.page_background_color,
      current.page_background_color,
    );
  }
  if (patch.page_gradient_color !== undefined) {
    sanitized["page_gradient_color"] = hexOrFallback(
      patch.page_gradient_color,
      current.page_gradient_color,
    );
  }
  if (patch.page_gradient_angle !== undefined) {
    sanitized["page_gradient_angle"] = clamp(patch.page_gradient_angle, 0, 360, 135);
  }
  if (patch.page_background_image_url !== undefined) {
    sanitized["page_background_image_url"] = optStr(patch.page_background_image_url, 500);
  }
  if (patch.page_background_image_mode !== undefined) {
    sanitized["page_background_image_mode"] =
      patch.page_background_image_mode === "repeat" ? "repeat" : "cover";
  }
  if (patch.page_background_use_image !== undefined) {
    sanitized["page_background_use_image"] = Boolean(patch.page_background_use_image);
  }
  if (patch.page_background_video_url !== undefined) {
    sanitized["page_background_video_url"] = optStr(patch.page_background_video_url, 500);
  }
  if (patch.page_background_media_type !== undefined) {
    sanitized["page_background_media_type"] =
      patch.page_background_media_type === "video" ? "video" : "image";
  }
  if (patch.name_font_family !== undefined)
    sanitized["name_font_family"] = enumOrFallback(
      patch.name_font_family,
      fontFamilySet,
      current.name_font_family,
    );
  if (patch.name_font_weight !== undefined)
    sanitized["name_font_weight"] = clamp(patch.name_font_weight, 100, 900, 600);
  if (patch.name_font_style !== undefined)
    sanitized["name_font_style"] = enumOrFallback(
      patch.name_font_style,
      fontStyleSet,
      current.name_font_style,
    );
  if (patch.bio_font_family !== undefined)
    sanitized["bio_font_family"] = enumOrFallback(
      patch.bio_font_family,
      fontFamilySet,
      current.bio_font_family,
    );
  if (patch.bio_font_weight !== undefined)
    sanitized["bio_font_weight"] = clamp(patch.bio_font_weight, 100, 900, 400);
  if (patch.bio_font_style !== undefined)
    sanitized["bio_font_style"] = enumOrFallback(
      patch.bio_font_style,
      fontStyleSet,
      current.bio_font_style,
    );
  if (patch.name_color !== undefined) sanitized["name_color"] = hexOrNull(patch.name_color);
  if (patch.bio_color !== undefined) sanitized["bio_color"] = hexOrNull(patch.bio_color);
  if (patch.qr_foreground_color !== undefined) {
    sanitized["qr_foreground_color"] = hexOrFallback(
      patch.qr_foreground_color,
      current.qr_foreground_color,
    );
  }
  if (patch.qr_background_color !== undefined) {
    sanitized["qr_background_color"] = hexOrFallback(
      patch.qr_background_color,
      current.qr_background_color,
    );
  }
  if (patch.qr_margin !== undefined) {
    sanitized["qr_margin"] = Math.round(clamp(patch.qr_margin, 0, 10, 4));
  }
  if (patch.qr_error_correction !== undefined)
    sanitized["qr_error_correction"] = enumOrFallback(
      patch.qr_error_correction,
      qrEcSet,
      current.qr_error_correction,
    );
  if (patch.qr_module_shape !== undefined)
    sanitized["qr_module_shape"] = enumOrFallback(
      patch.qr_module_shape,
      qrModuleSet,
      current.qr_module_shape,
    );
  if (patch.qr_eye_shape !== undefined)
    sanitized["qr_eye_shape"] = enumOrFallback(patch.qr_eye_shape, qrEyeSet, current.qr_eye_shape);

  // Backfill only fields genuinely absent from the stored Firestore document so legacy
  // partial profiles satisfy the 57-field rule without overwriting existing values
  // (including explicit nulls), id, username, verified, or created_at.
  for (const [key, defaultValue] of Object.entries(PROFILE_DEFAULTS)) {
    if (key === "verified") continue;
    if (!Object.hasOwn(rawData, key) && !(key in sanitized)) {
      sanitized[key] = defaultValue;
    }
  }

  const requestedUsername =
    patch.username !== undefined ? patch.username.trim().toLowerCase() : current.username;

  if (requestedUsername !== current.username) {
    const parsed = usernameSchema.safeParse(requestedUsername);
    if (!parsed.success) {
      throw new Error(parsed.error.issues[0]?.message ?? "Invalid username");
    }
    const nextUsername = parsed.data;
    if (!(await checkUsernameAvailableFirestore(nextUsername))) {
      const err = new Error(
        'duplicate key value violates unique constraint "profiles_username_key"',
      ) as Error & {
        code?: string;
      };
      err.code = "23505";
      throw err;
    }

    const nextUnameRef = doc(db, "usernames", nextUsername);
    const nextClaimPayload = buildUsernameClaimPayload({
      username: nextUsername,
      ownerId: uid,
      createdAt: serverTimestamp(),
    });
    const profileUpdatePayload = {
      ...sanitized,
      username: nextUsername,
      verified: nextUsername === "abdessamed",
      updated_at: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(nextUnameRef, nextClaimPayload);
    batch.update(profileRef, profileUpdatePayload);
    if (current.username) {
      batch.delete(doc(db, "usernames", current.username));
    }
    try {
      await batch.commit();
    } catch (error) {
      const nextUnameSnap = await getDocFromServer(nextUnameRef).catch(() => null);
      if (nextUnameSnap?.exists() && nextUnameSnap.data()["owner_id"] !== uid) {
        throwUsernameTakenError();
      }
      if (isFirestorePermissionDenied(error)) {
        const alreadyOwned = Boolean(
          nextUnameSnap?.exists() && nextUnameSnap.data()["owner_id"] === uid,
        );
        let createdClaimInFallback = false;
        if (!alreadyOwned) {
          try {
            await setDoc(nextUnameRef, nextClaimPayload);
            createdClaimInFallback = true;
          } catch (unameErr) {
            const raceSnap = await getDocFromServer(nextUnameRef).catch(() => null);
            if (raceSnap?.exists() && raceSnap.data()["owner_id"] !== uid) {
              throwUsernameTakenError();
            }
            handleFirestoreError(unameErr, OperationType.WRITE, `usernames/${nextUsername}`);
          }
        }
        try {
          await updateDoc(profileRef, profileUpdatePayload);
        } catch (profileErr) {
          if (createdClaimInFallback) {
            await deleteDoc(nextUnameRef).catch(() => undefined);
          }
          handleFirestoreError(profileErr, OperationType.UPDATE, `profiles/${uid}`);
        }
        if (current.username) {
          await deleteDoc(doc(db, "usernames", current.username)).catch(() => undefined);
        }
      } else {
        handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
      }
    }
    await syncFirebaseAccountDoc(user, nextUsername);
  } else {
    try {
      await updateDoc(profileRef, {
        ...sanitized,
        updated_at: serverTimestamp(),
      });
    } catch (error) {
      if (typeof window !== "undefined" && isClientOfflineError(error)) {
        const bearerToken = await user.getIdToken().catch(() => undefined);
        if (
          bearerToken &&
          (await patchFirestoreDocumentViaRest("profiles", uid, sanitized, bearerToken))
        ) {
          nudgeFirestoreNetworkOnline();
        } else {
          handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
        }
      } else {
        handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
      }
    }
  }

  const updated = await fetchProfileByIdFirestore(uid);
  if (!updated) throw new Error("Profile not found after update");
  return updated;
}

// --- Custom Links ---
export async function fetchCustomLinksFirestore(
  profileId: string,
  enabledOnly = false,
): Promise<CustomLink[]> {
  if (!profileId) return [];
  const subcollectionPath = `profiles/${profileId}/custom_links`;
  try {
    const colRef = collection(db, "profiles", profileId, "custom_links");
    const q = enabledOnly ? query(colRef, where("enabled", "==", true)) : query(colRef);
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => docToCustomLink(d.id, d.data()))
      .filter((l) => !enabledOnly || l.enabled)
      .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, subcollectionPath);
  }
}

const VALID_CUSTOM_LINK_TYPES = new Set<string>(["link", "phone", "email"]);

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function validateCustomLinkUrl(rawUrl: string, linkType: string): string {
  if (!VALID_CUSTOM_LINK_TYPES.has(linkType)) {
    throw new Error("Unsupported custom link type");
  }
  const cleanUrl = rawUrl.trim();
  if (!cleanUrl) {
    throw new Error("Link URL is required");
  }
  if (cleanUrl.length > 500) {
    throw new Error("Link URL must be 500 characters or fewer");
  }
  if (hasControlChar(cleanUrl)) {
    throw new Error("Link URL contains invalid characters");
  }

  if (linkType === "link") {
    let parsed: URL;
    try {
      parsed = new URL(cleanUrl);
    } catch {
      throw new Error("Custom link URL must be a valid https:// or http:// URL");
    }
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !/^https?:\/\/.+/i.test(cleanUrl)
    ) {
      throw new Error("Custom link URL must start with https:// or http://");
    }
    return cleanUrl.replace(/^(https?):\/\//i, (match) => match.toLowerCase());
  }

  if (linkType === "email") {
    if (!/^mailto:.+/i.test(cleanUrl)) {
      throw new Error("Email link URL must start with mailto:");
    }
    return `mailto:${cleanUrl.slice("mailto:".length)}`;
  }

  if (!/^tel:.+/i.test(cleanUrl)) {
    throw new Error("Phone link URL must start with tel:");
  }
  return `tel:${cleanUrl.slice("tel:".length)}`;
}

export async function createCustomLinkFirestore(input: {
  name: string;
  url: string;
  icon: string;
  link_type: CustomLinkType;
  position?: number;
  enabled?: boolean;
}): Promise<CustomLink> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const cleanName = input.name.trim().slice(0, 80);
  if (!cleanName) throw new Error("Link name must be 1-80 characters");
  const cleanUrl = validateCustomLinkUrl(input.url, input.link_type);
  const cleanIcon = (input.icon || "globe").trim().slice(0, 40);

  const existing = await fetchCustomLinksFirestore(user.uid, false);
  const nextPos =
    typeof input.position === "number"
      ? input.position
      : existing.length > 0
        ? Math.max(...existing.map((l) => l.position)) + 1
        : 0;
  const linkId = crypto.randomUUID();
  const linkRef = doc(db, "profiles", user.uid, "custom_links", linkId);
  const path = `profiles/${user.uid}/custom_links/${linkId}`;
  try {
    await setDoc(linkRef, {
      id: linkId,
      profile_id: user.uid,
      name: cleanName,
      url: cleanUrl,
      icon: cleanIcon,
      enabled: input.enabled ?? true,
      position: Math.min(1000, Math.max(0, Math.round(nextPos))),
      link_type: input.link_type,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
    const saved = await getDoc(linkRef);
    return docToCustomLink(linkId, saved.data() ?? {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomLinkFirestore(
  id: string,
  patch: Partial<Pick<CustomLink, "name" | "url" | "icon" | "link_type" | "enabled">>,
): Promise<CustomLink> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  if (patch.link_type !== undefined && !VALID_CUSTOM_LINK_TYPES.has(patch.link_type)) {
    throw new Error("Unsupported custom link type");
  }

  const updateData: Record<string, unknown> = { updated_at: serverTimestamp() };
  if (patch.name !== undefined) {
    const cleanName = patch.name.trim().slice(0, 80);
    if (!cleanName) throw new Error("Link name must be 1-80 characters");
    updateData["name"] = cleanName;
  }
  if (patch.icon !== undefined) updateData["icon"] = patch.icon.trim().slice(0, 40);
  if (patch.link_type !== undefined) updateData["link_type"] = patch.link_type;
  if (patch.enabled !== undefined) updateData["enabled"] = Boolean(patch.enabled);

  if (patch.url !== undefined && patch.link_type !== undefined) {
    updateData["url"] = validateCustomLinkUrl(patch.url, patch.link_type);
  } else if (patch.url !== undefined) {
    const trimmed = patch.url.trim();
    if (!trimmed) {
      throw new Error("Link URL is required");
    }
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
      throw new Error("Custom link URL uses an unsupported protocol");
    }
  }

  const linkRef = doc(db, "profiles", user.uid, "custom_links", id);
  const path = `profiles/${user.uid}/custom_links/${id}`;
  if (
    (patch.url !== undefined && patch.link_type === undefined) ||
    (patch.link_type !== undefined && patch.url === undefined)
  ) {
    let existingData: DocumentData | undefined;
    try {
      const existingSnap = await getDoc(linkRef);
      existingData = existingSnap.data();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    const effectiveType =
      patch.link_type ??
      (typeof existingData?.["link_type"] === "string" ? existingData["link_type"] : "link");
    const effectiveUrl =
      patch.url ?? (typeof existingData?.["url"] === "string" ? existingData["url"] : undefined);

    if (effectiveUrl !== undefined) {
      const validated = validateCustomLinkUrl(effectiveUrl, effectiveType);
      if (patch.url !== undefined) {
        updateData["url"] = validated;
      }
    } else if (patch.url !== undefined) {
      updateData["url"] = validateCustomLinkUrl(patch.url, effectiveType);
    }
  }

  try {
    await updateDoc(linkRef, updateData);
    const saved = await getDoc(linkRef);
    return docToCustomLink(id, saved.data() ?? {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomLinkFirestore(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const path = `profiles/${user.uid}/custom_links/${id}`;
  try {
    await deleteDoc(doc(db, "profiles", user.uid, "custom_links", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderCustomLinksFirestore(
  targetProfileId: string,
  orderedIds: string[],
): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== targetProfileId) {
    throw new Error("Not authorized to reorder links for this profile");
  }
  const batch = writeBatch(db);
  orderedIds.forEach((id, index) => {
    batch.update(doc(db, "profiles", targetProfileId, "custom_links", id), {
      position: Math.min(1000, Math.max(0, index)),
      updated_at: serverTimestamp(),
    });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${targetProfileId}/custom_links`);
  }
}

// --- Social Link Settings ---
export async function fetchSocialLinkSettingsFirestore(
  profileId: string,
): Promise<SocialLinkSetting[]> {
  if (!profileId) return [];
  const subcollectionPath = `profiles/${profileId}/social_link_settings`;
  try {
    const snap = await getDocs(collection(db, "profiles", profileId, "social_link_settings"));
    const saved = new Map(
      snap.docs.map((d) => {
        const row = docToSocialSetting(d.id, d.data());
        return [row.platform, row];
      }),
    );
    return SOCIAL_PLATFORMS.map((platform, position) => {
      const setting = saved.get(platform.key);
      return {
        id: setting?.id,
        profile_id: profileId,
        platform: platform.key as SocialKey,
        enabled: setting?.enabled ?? true,
        position: setting?.position ?? position,
      } satisfies SocialLinkSetting;
    }).sort((a, b) => a.position - b.position);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, subcollectionPath);
  }
}

export async function saveSocialLinkSettingsFirestore(
  settings: SocialLinkSetting[],
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const subcollectionPath = `profiles/${user.uid}/social_link_settings`;
  const existingSnap = await getDocs(
    collection(db, "profiles", user.uid, "social_link_settings"),
  ).catch((error) => handleFirestoreError(error, OperationType.LIST, subcollectionPath));

  const existingDocIds = new Set(existingSnap.docs.map((d) => d.id));
  const batch = writeBatch(db);

  settings.forEach((setting, position) => {
    const docId = `${user.uid}_${setting.platform}`;
    const ref = doc(db, "profiles", user.uid, "social_link_settings", docId);
    const pos = Math.min(50, Math.max(0, position));
    if (existingDocIds.has(docId)) {
      batch.update(ref, {
        enabled: Boolean(setting.enabled),
        position: pos,
        updated_at: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        id: docId,
        profile_id: user.uid,
        platform: setting.platform,
        enabled: Boolean(setting.enabled),
        position: pos,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    for (const staleDoc of existingSnap.docs) {
      if (
        staleDoc.id !== docId &&
        String(staleDoc.data()["platform"] ?? "") === setting.platform &&
        String(staleDoc.data()["profile_id"] ?? "") === user.uid
      ) {
        batch.delete(doc(db, "profiles", user.uid, "social_link_settings", staleDoc.id));
      }
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subcollectionPath);
  }
}

// --- Analytics Events ---
export async function recordProfileEventFirestore(input: {
  profile_id: string;
  event_type: "profile_view" | "social_click" | "custom_link_click";
  platform?: string | null;
  custom_link_id?: string | null;
  visitor_id?: string | null;
  country?: string | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (user && user.uid === input.profile_id) return;
  const eventId = crypto.randomUUID();
  const payload: Record<string, unknown> = {
    id: eventId,
    profile_id: input.profile_id,
    event_type: input.event_type,
    platform: input.platform ? input.platform.slice(0, 30) : null,
    custom_link_id: input.custom_link_id ? input.custom_link_id.slice(0, 128) : null,
    visitor_id: input.visitor_id ? input.visitor_id.slice(0, 128) : null,
    country: input.country ? input.country.slice(0, 8) : null,
    created_at: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "profile_events", eventId), payload);
  } catch {
    /* visitor analytics failure should never disrupt public profile UX */
  }
}

let analyticsCreatedAtQueryUnsupported = false;

export function resetAnalyticsQueryCapabilitiesForTests(): void {
  analyticsCreatedAtQueryUnsupported = false;
}

export type FetchAnalyticsOptions = {
  maxEvents?: number;
  bypassCache?: boolean;
  nowMs?: number;
  storage?: Storage | null;
};

function isMissingIndexQueryError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code: unknown }).code).toLowerCase() : "";
  const message =
    "message" in error ? String((error as { message: unknown }).message).toLowerCase() : "";
  return (
    code === "failed-precondition" ||
    code.endsWith("/failed-precondition") ||
    message.includes("requires an index") ||
    message.includes("composite index")
  );
}

function mapEventSnapDocs(
  docs: ReadonlyArray<{ id: string; data: () => Record<string, unknown> }>,
): CachedAnalyticsEventRecord[] {
  return docs.map((d) => {
    const ev = d.data();
    return {
      id: d.id,
      event_type: String(ev["event_type"] ?? ""),
      visitor_id: typeof ev["visitor_id"] === "string" ? ev["visitor_id"] : null,
      country: typeof ev["country"] === "string" ? ev["country"] : null,
      platform: typeof ev["platform"] === "string" ? ev["platform"] : null,
      custom_link_id: typeof ev["custom_link_id"] === "string" ? ev["custom_link_id"] : null,
      created_at: normalizeEventTimestamp(ev["created_at"]),
    };
  });
}

export async function fetchAnalyticsEventsFirestore(
  profileId: string,
  options: FetchAnalyticsOptions = {},
): Promise<AnalyticsEventRecord[]> {
  const user = auth.currentUser;
  if (!user || user.uid !== profileId) {
    throw new Error("Forbidden");
  }

  const maxEvents = Math.max(
    1,
    Math.min(ANALYTICS_MAX_EVENTS_FETCH, options.maxEvents ?? ANALYTICS_MAX_EVENTS_FETCH),
  );
  const nowMs = options.nowMs ?? Date.now();
  const useCache = options.bypassCache !== true;
  const cached = useCache ? readAnalyticsCache(profileId, options.storage, nowMs) : null;

  if (cached && nowMs - cached.fetchedAtMs < ANALYTICS_FRESH_TTL_MS) {
    return toAnalyticsEventRecords(cached.events.slice(0, maxEvents));
  }

  try {
    const firestoreMod = (await import("firebase/firestore")) as unknown as {
      limit?: (n: number) => QueryConstraint;
    };
    const applyLimit = (constraints: QueryConstraint[], limitCount: number): QueryConstraint[] =>
      typeof firestoreMod.limit === "function"
        ? [...constraints, firestoreMod.limit(limitCount)]
        : constraints;

    if (cached && cached.latestEventMs !== null && !analyticsCreatedAtQueryUnsupported) {
      const sinceMs = Math.max(0, cached.latestEventMs - ANALYTICS_DELTA_OVERLAP_MS);
      const sinceCursor =
        typeof Timestamp.fromMillis === "function"
          ? Timestamp.fromMillis(sinceMs)
          : new Date(sinceMs);
      try {
        const deltaSnap = await getDocs(
          query(
            collection(db, "profile_events"),
            ...applyLimit(
              [
                where("profile_id", "==", profileId),
                where("created_at", ">=", sinceCursor),
                orderBy("created_at", "desc"),
              ],
              ANALYTICS_DELTA_MAX_FETCH,
            ),
          ),
        );

        if (deltaSnap.docs.length < ANALYTICS_DELTA_MAX_FETCH) {
          const deltaEvents = mapEventSnapDocs(deltaSnap.docs);
          const merged = mergeAnalyticsEvents(
            cached.events,
            deltaEvents,
            ANALYTICS_MAX_EVENTS_FETCH,
          );
          if (useCache) {
            writeAnalyticsCache(
              profileId,
              {
                version: 1,
                fetchedAtMs: nowMs,
                latestEventMs: getLatestEventTimestampMs(merged) ?? cached.latestEventMs,
                truncated: cached.truncated || merged.length >= ANALYTICS_MAX_EVENTS_FETCH,
                events: merged,
              },
              options.storage,
            );
          }
          return toAnalyticsEventRecords(merged.slice(0, maxEvents));
        }
      } catch (deltaErr) {
        if (!isMissingIndexQueryError(deltaErr)) {
          throw deltaErr;
        }
        analyticsCreatedAtQueryUnsupported = true;
      }
    }

    let snap;
    if (!analyticsCreatedAtQueryUnsupported) {
      try {
        snap = await getDocs(
          query(
            collection(db, "profile_events"),
            ...applyLimit(
              [where("profile_id", "==", profileId), orderBy("created_at", "desc")],
              maxEvents,
            ),
          ),
        );
      } catch (orderedErr) {
        if (!isMissingIndexQueryError(orderedErr)) {
          throw orderedErr;
        }
        analyticsCreatedAtQueryUnsupported = true;
        snap = await getDocs(
          query(
            collection(db, "profile_events"),
            ...applyLimit([where("profile_id", "==", profileId)], maxEvents),
          ),
        );
      }
    } else {
      snap = await getDocs(
        query(
          collection(db, "profile_events"),
          ...applyLimit([where("profile_id", "==", profileId)], maxEvents),
        ),
      );
    }

    const mapped = mapEventSnapDocs(snap.docs);
    if (useCache) {
      writeAnalyticsCache(
        profileId,
        {
          version: 1,
          fetchedAtMs: nowMs,
          latestEventMs: getLatestEventTimestampMs(mapped),
          truncated: snap.docs.length >= maxEvents,
          events: mapped,
        },
        options.storage,
      );
    }

    return toAnalyticsEventRecords(mapped);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "profile_events");
  }
}

export async function fetchAnalyticsFirestore(
  profileId: string,
  options?: FetchAnalyticsOptions,
): Promise<ProfileAnalytics> {
  const events = await fetchAnalyticsEventsFirestore(profileId, options);
  return aggregateAnalyticsEvents(events, "all");
}

// --- Chunked Persistent Media Storage ---
const MEDIA_CHUNK_BYTES = 450_000;
export const MAX_MEDIA_OBJECTS_PER_OWNER = 20;
export const ALLOWED_MEDIA_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
] as const;

const ALLOWED_MEDIA_CONTENT_TYPE_SET = new Set<string>(ALLOWED_MEDIA_CONTENT_TYPES);

export function normalizeMediaContentType(rawType: string): string {
  const baseType = rawType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!ALLOWED_MEDIA_CONTENT_TYPE_SET.has(baseType)) {
    throw new Error("Unsupported file type. Allowed types: JPEG, PNG, WebP, GIF, MP4, or WebM");
  }
  return baseType;
}

export function buildMediaDocId(
  bucket: "avatars" | "covers" | "backgrounds",
  objectPath: string,
): string {
  const parts = objectPath.split("/");
  const ownerId = parts[0] ?? "";
  const filename = parts[1] ?? "";
  const safeFile = filename.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${bucket}__${ownerId}__${safeFile}`;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export async function uploadMediaFirestore(
  bucket: "avatars" | "covers" | "backgrounds",
  objectPath: string,
  body: Blob,
  contentType: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  const parts = objectPath.split("/");
  if (parts.length !== 2 || parts[0] !== user.uid || !parts[1]) {
    throw new Error("Unauthorized media upload path");
  }

  const normalizedContentType = normalizeMediaContentType(contentType || body.type || "");

  const bytes = new Uint8Array(await body.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > 6 * 1024 * 1024) {
    throw new Error("File size must be between 1 byte and 6 MB");
  }

  const accountRef = doc(db, "accounts", user.uid);
  let accountSnap = await getDoc(accountRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, `accounts/${user.uid}`),
  );
  if (!accountSnap.exists()) {
    if (!user.email || !user.emailVerified) {
      throw new Error("Verified account required before uploading media");
    }
    await syncFirebaseAccountDoc(user);
    accountSnap = await getDoc(accountRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, `accounts/${user.uid}`),
    );
  }

  const rawCount = accountSnap.exists() ? accountSnap.data()?.["media_count"] : 0;
  const currentCount =
    typeof rawCount === "number" && Number.isFinite(rawCount)
      ? Math.max(0, Math.floor(rawCount))
      : 0;
  if (currentCount >= MAX_MEDIA_OBJECTS_PER_OWNER) {
    throw new Error(
      `Upload limit reached: maximum of ${MAX_MEDIA_OBJECTS_PER_OWNER} media files per user exceeded`,
    );
  }

  const chunkCount = Math.ceil(bytes.byteLength / MEDIA_CHUNK_BYTES);
  const mediaId = buildMediaDocId(bucket, objectPath);
  const mediaRef = doc(db, "media_objects", mediaId);

  const batch = writeBatch(db);
  batch.set(mediaRef, {
    id: mediaId,
    owner_id: user.uid,
    bucket,
    object_path: objectPath,
    name: parts[1].slice(0, 128),
    content_type: normalizedContentType,
    byte_length: bytes.byteLength,
    chunk_count: chunkCount,
    created_at: serverTimestamp(),
  });

  for (let i = 0; i < chunkCount; i++) {
    const start = i * MEDIA_CHUNK_BYTES;
    const end = Math.min(bytes.byteLength, start + MEDIA_CHUNK_BYTES);
    const b64 = uint8ToBase64(bytes.subarray(start, end));
    batch.set(doc(db, "media_objects", mediaId, "chunks", String(i)), {
      index: i,
      data: b64,
    });
  }

  batch.update(accountRef, {
    media_count: currentCount + 1,
    updated_at: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `media_objects/${mediaId}`);
  }
}

export async function listMediaFirestore(
  bucket: "avatars" | "covers" | "backgrounds",
): Promise<Array<{ id: string; name: string }>> {
  const user = auth.currentUser;
  if (!user) return [];
  try {
    const q = query(
      collection(db, "media_objects"),
      where("owner_id", "==", user.uid),
      where("bucket", "==", bucket),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: String(d.data()["object_path"] ?? d.id),
      name: String(d.data()["name"] ?? ""),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "media_objects");
  }
}

export async function removeMediaFirestore(
  bucket: "avatars" | "covers" | "backgrounds",
  paths: string[],
): Promise<void> {
  const user = auth.currentUser;
  if (!user || paths.length === 0) return;

  const accountRef = doc(db, "accounts", user.uid);
  let accountHasCount = false;
  let currentCount = 0;
  try {
    const accountSnap = await getDoc(accountRef);
    if (accountSnap.exists()) {
      const rawCount = accountSnap.data()?.["media_count"];
      if (typeof rawCount === "number" && Number.isFinite(rawCount) && rawCount > 0) {
        accountHasCount = true;
        currentCount = Math.floor(rawCount);
      }
    }
  } catch {
    /* proceed with media deletion even if account counter is missing */
  }

  for (const objectPath of paths) {
    const mediaId = buildMediaDocId(bucket, objectPath);
    const mediaRef = doc(db, "media_objects", mediaId);
    try {
      const metaSnap = await getDoc(mediaRef);
      if (!metaSnap.exists()) continue;
      const data = metaSnap.data();
      if (data["owner_id"] !== user.uid) continue;
      const chunkCount = Number(data["chunk_count"] ?? 0);
      const batch = writeBatch(db);
      for (let i = 0; i < chunkCount; i++) {
        batch.delete(doc(db, "media_objects", mediaId, "chunks", String(i)));
      }
      batch.delete(mediaRef);
      if (accountHasCount && currentCount > 0) {
        currentCount -= 1;
        batch.update(accountRef, {
          media_count: currentCount,
          updated_at: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `media_objects/${mediaId}`);
    }
  }
}

async function deleteDocRefsInBatches(refs: Array<ReturnType<typeof doc>>): Promise<void> {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    for (const ref of refs.slice(i, i + 400)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

// --- Full Account Deletion from Firestore ---
export async function deleteAccountFirestore(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const uid = user.uid;

  try {
    const [profile, accountSnap] = await Promise.all([
      fetchProfileByIdFirestore(uid),
      getDoc(doc(db, "accounts", uid)),
    ]);

    const mediaSnap = await getDocs(
      query(collection(db, "media_objects"), where("owner_id", "==", uid)),
    );
    for (const mediaDoc of mediaSnap.docs) {
      const chunkCount = Math.min(20, Math.max(0, Number(mediaDoc.data()["chunk_count"] ?? 0)));
      const batch = writeBatch(db);
      for (let i = 0; i < chunkCount; i++) {
        batch.delete(doc(db, "media_objects", mediaDoc.id, "chunks", String(i)));
      }
      batch.delete(mediaDoc.ref);
      await batch.commit();
    }

    const [eventsSnap, linksSnap, settingsSnap, feedbacksSnap, repliesSnap, pushSubsSnap] =
      await Promise.all([
        getDocs(query(collection(db, "profile_events"), where("profile_id", "==", uid))),
        getDocs(collection(db, "profiles", uid, "custom_links")),
        getDocs(collection(db, "profiles", uid, "social_link_settings")),
        getDocs(query(collection(db, "feedbacks"), where("user_id", "==", uid))),
        getDocs(query(collection(db, "feedback_replies"), where("recipient_id", "==", uid))),
        getDocs(query(collection(db, "push_subscriptions"), where("user_id", "==", uid))),
      ]);
    const accountData = accountSnap.exists() ? accountSnap.data() : undefined;
    const claimedUsernames = new Set<string>();
    if (profile?.username) claimedUsernames.add(profile.username.toLowerCase());
    if (typeof accountData?.["username"] === "string" && accountData["username"]) {
      claimedUsernames.add(accountData["username"].toLowerCase());
    }

    const refsToDelete: Array<ReturnType<typeof doc>> = [
      ...eventsSnap.docs.map((d) => d.ref),
      ...linksSnap.docs.map((d) => d.ref),
      ...settingsSnap.docs.map((d) => d.ref),
      ...feedbacksSnap.docs.map((d) => d.ref),
      ...repliesSnap.docs.map((d) => d.ref),
      ...pushSubsSnap.docs.map((d) => d.ref),
      ...[...claimedUsernames].map((uname) => doc(db, "usernames", uname)),
      doc(db, "profiles", uid),
      doc(db, "accounts", uid),
      doc(db, "upload_preferences", uid),
      doc(db, "notification_states", uid),
      doc(db, "profile_decorations", uid),
      doc(db, "verified_badge_preferences", uid),
      doc(db, "public_page_status", uid),
      doc(db, "app_ratings", uid),
      doc(db, "feedback_read_states", uid),
    ];

    await deleteDocRefsInBatches(refsToDelete);
    clearAnalyticsCache(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `accounts/${uid}`);
  }
}

export async function createAnnouncementFirestore(input: {
  title: string;
  message: string;
  category: "update" | "issue" | "info";
}): Promise<{ id: string }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in to publish announcements");
  }
  const title = input.title.trim().slice(0, 120);
  const message = input.message.trim().slice(0, 800);
  if (!title || !message) {
    throw new Error("Enter both a title and a message");
  }
  const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  try {
    await setDoc(doc(db, "notifications", id), {
      title,
      message,
      category: input.category,
      active: true,
      audience: "all",
      created_at: serverTimestamp(),
    });
    return { id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}
