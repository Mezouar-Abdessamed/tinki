import { useQuery } from "@tanstack/react-query";

import {
  deleteFirestoreDocumentViaRest,
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  setFirestoreDocumentViaRest,
} from "@/lib/firestore-rest-fallback";

export const VERIFIED_BADGE_COLLECTION = "verified_badge_preferences";

export interface VerifiedBadgeColorPreset {
  id: string;
  label: string;
  /** null means default warm amber verified token (`--verified`). */
  color: string | null;
}

export const VERIFIED_BADGE_COLOR_PRESETS: readonly VerifiedBadgeColorPreset[] = [
  { id: "default", label: "Default", color: null },
  { id: "sky", label: "Sky", color: "#38BDF8" },
  { id: "royal", label: "Royal", color: "#2563EB" },
  { id: "emerald", label: "Emerald", color: "#10B981" },
  { id: "violet", label: "Violet", color: "#8B5CF6" },
  { id: "rose", label: "Rose", color: "#F43F5E" },
  { id: "gold", label: "Gold", color: "#F59E0B" },
  { id: "pearl", label: "Pearl", color: "#E2E8F0" },
];

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function normalizeVerifiedBadgeColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : null;
}

export function verifiedBadgeColorQueryKey(userId: string | null | undefined) {
  return ["verified-badge-color", userId ?? ""] as const;
}

export async function fetchVerifiedBadgeColor(
  userId: string | null | undefined,
): Promise<string | null> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return null;
  }
  try {
    const [{ doc, getDoc }, { db }] = await Promise.all([
      import("firebase/firestore"),
      import("@/lib/firestore-repository"),
    ]);
    const snap = await getDoc(doc(db, VERIFIED_BADGE_COLLECTION, userId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return normalizeVerifiedBadgeColor(data["badge_color"]);
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const restRes = await getFirestoreDocumentViaRest(VERIFIED_BADGE_COLLECTION, userId);
      if (restRes.ok) {
        return restRes.exists ? normalizeVerifiedBadgeColor(restRes.data?.["badge_color"]) : null;
      }
    }
    return null;
  }
}

export async function saveVerifiedBadgeColor(
  userId: string,
  color: string | null,
): Promise<string | null> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    throw new Error("Invalid profile ID");
  }
  const [
    { deleteDoc, doc, serverTimestamp, setDoc },
    { auth, db, handleFirestoreError, OperationType },
  ] = await Promise.all([import("firebase/firestore"), import("@/lib/firestore-repository")]);
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== userId) {
    throw new Error("Not signed in");
  }

  const normalized = normalizeVerifiedBadgeColor(color);
  const ref = doc(db, VERIFIED_BADGE_COLLECTION, userId);

  try {
    if (!normalized) {
      await deleteDoc(ref);
      return null;
    }
    await setDoc(ref, {
      user_id: userId,
      badge_color: normalized,
      updated_at: serverTimestamp(),
    });
    return normalized;
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = !normalized
          ? await deleteFirestoreDocumentViaRest(VERIFIED_BADGE_COLLECTION, userId, bearerToken)
          : await setFirestoreDocumentViaRest(
              VERIFIED_BADGE_COLLECTION,
              userId,
              {
                user_id: userId,
                badge_color: normalized,
              },
              bearerToken,
            );
        if (ok) return normalized;
      }
    }
    handleFirestoreError(
      error,
      normalized ? OperationType.WRITE : OperationType.DELETE,
      `${VERIFIED_BADGE_COLLECTION}/${userId}`,
    );
  }
}

export function useVerifiedBadgeColor(
  userId: string | null | undefined,
  options?: {
    initialData?: string | null | undefined;
    initialDataUpdatedAt?: number | undefined;
  },
) {
  return useQuery({
    queryKey: verifiedBadgeColorQueryKey(userId),
    queryFn: () => fetchVerifiedBadgeColor(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
    ...(options?.initialData !== undefined ? { initialData: options.initialData } : {}),
    ...(options?.initialDataUpdatedAt !== undefined
      ? { initialDataUpdatedAt: options.initialDataUpdatedAt }
      : {}),
  });
}
