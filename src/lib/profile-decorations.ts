import { useQuery } from "@tanstack/react-query";

import {
  deleteFirestoreDocumentViaRest,
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  setFirestoreDocumentViaRest,
} from "@/lib/firestore-rest-fallback";
import {
  normalizeProfileIconId,
  normalizeProfilePatternColor,
  type ProfileIconId,
} from "@/lib/profile-icon-packs";

export const PROFILE_DECORATIONS_COLLECTION = "profile_decorations";

export interface ProfileDecoration {
  iconId: ProfileIconId | null;
  iconColor: string | null;
}

export const EMPTY_PROFILE_DECORATION: ProfileDecoration = {
  iconId: null,
  iconColor: null,
};

export function normalizeProfileDecoration(data: unknown): ProfileDecoration {
  if (!data || typeof data !== "object") return EMPTY_PROFILE_DECORATION;
  const record = data as Record<string, unknown>;
  const iconId = normalizeProfileIconId(record["icon_id"]);
  if (!iconId) return EMPTY_PROFILE_DECORATION;
  return {
    iconId,
    iconColor: normalizeProfilePatternColor(record["icon_color"]),
  };
}

export function profileDecorationQueryKey(userId: string | null | undefined) {
  return ["profile-decoration", userId ?? ""] as const;
}

export async function fetchProfileDecoration(
  userId: string | null | undefined,
): Promise<ProfileDecoration> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return EMPTY_PROFILE_DECORATION;
  }
  try {
    const [{ doc, getDoc }, { db }] = await Promise.all([
      import("firebase/firestore"),
      import("@/lib/firestore-repository"),
    ]);
    const snap = await getDoc(doc(db, PROFILE_DECORATIONS_COLLECTION, userId));
    if (!snap.exists()) return EMPTY_PROFILE_DECORATION;
    return normalizeProfileDecoration(snap.data());
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const restRes = await getFirestoreDocumentViaRest(PROFILE_DECORATIONS_COLLECTION, userId);
      if (restRes.ok) {
        return restRes.exists ? normalizeProfileDecoration(restRes.data) : EMPTY_PROFILE_DECORATION;
      }
    }
    return EMPTY_PROFILE_DECORATION;
  }
}

export async function saveProfileDecoration(
  userId: string,
  decoration: { iconId: ProfileIconId | null; iconColor: string | null },
): Promise<ProfileDecoration> {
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
  const iconId = normalizeProfileIconId(decoration.iconId);
  const iconColor = iconId ? normalizeProfilePatternColor(decoration.iconColor) : null;
  const ref = doc(db, PROFILE_DECORATIONS_COLLECTION, userId);

  try {
    if (!iconId) {
      await deleteDoc(ref);
      return EMPTY_PROFILE_DECORATION;
    }
    await setDoc(ref, {
      user_id: userId,
      icon_id: iconId,
      icon_color: iconColor,
      updated_at: serverTimestamp(),
    });
    return { iconId, iconColor };
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = !iconId
          ? await deleteFirestoreDocumentViaRest(
              PROFILE_DECORATIONS_COLLECTION,
              userId,
              bearerToken,
            )
          : await setFirestoreDocumentViaRest(
              PROFILE_DECORATIONS_COLLECTION,
              userId,
              {
                user_id: userId,
                icon_id: iconId,
                icon_color: iconColor,
              },
              bearerToken,
            );
        if (ok) {
          return iconId ? { iconId, iconColor } : EMPTY_PROFILE_DECORATION;
        }
      }
    }
    handleFirestoreError(
      error,
      iconId ? OperationType.WRITE : OperationType.DELETE,
      `${PROFILE_DECORATIONS_COLLECTION}/${userId}`,
    );
  }
}

export function useProfileDecoration(
  userId: string | null | undefined,
  options?: {
    initialData?: ProfileDecoration | undefined;
    initialDataUpdatedAt?: number | undefined;
  },
) {
  return useQuery({
    queryKey: profileDecorationQueryKey(userId),
    queryFn: () => fetchProfileDecoration(userId),
    enabled: Boolean(userId),
    staleTime: 60_000,
    ...(options?.initialData !== undefined ? { initialData: options.initialData } : {}),
    ...(options?.initialDataUpdatedAt !== undefined
      ? { initialDataUpdatedAt: options.initialDataUpdatedAt }
      : {}),
  });
}
