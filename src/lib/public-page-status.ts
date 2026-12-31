import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  setFirestoreDocumentViaRest,
} from "@/lib/firestore-rest-fallback";
import { publicPageStatusQueryKey } from "@/lib/profile-query-keys";
import {
  DEFAULT_PUBLIC_PAGE_STATUS,
  getEffectivePublicPageStatus,
  getNextPublicPageStatusExpiryDelayMs,
  isPublicPageCurrentlyDisabled,
  MAX_TIMEOUT_DELAY_MS,
  normalizePublicPageStatus,
  PUBLIC_PAGE_STATUS_COLLECTION,
  type PublicPageStatus,
} from "@/lib/public-page-status-logic";

export { publicPageStatusQueryKey };

export async function fetchPublicPageStatus(
  userId: string | null | undefined,
): Promise<PublicPageStatus> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return DEFAULT_PUBLIC_PAGE_STATUS;
  }
  try {
    const [{ doc, getDoc }, { db }] = await Promise.all([
      import("firebase/firestore"),
      import("@/lib/firestore-repository"),
    ]);
    const snap = await getDoc(doc(db, PUBLIC_PAGE_STATUS_COLLECTION, userId));
    if (!snap.exists()) return DEFAULT_PUBLIC_PAGE_STATUS;
    return normalizePublicPageStatus(snap.data() as Record<string, unknown>);
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const restRes = await getFirestoreDocumentViaRest(PUBLIC_PAGE_STATUS_COLLECTION, userId);
      if (restRes.ok) {
        return restRes.exists
          ? normalizePublicPageStatus(restRes.data ?? null)
          : DEFAULT_PUBLIC_PAGE_STATUS;
      }
    }
    return DEFAULT_PUBLIC_PAGE_STATUS;
  }
}

export async function savePublicPageStatus(
  userId: string,
  next: PublicPageStatus,
): Promise<PublicPageStatus> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    throw new Error("Invalid profile ID");
  }
  const [{ doc, serverTimestamp, setDoc }, { auth, db, handleFirestoreError, OperationType }] =
    await Promise.all([import("firebase/firestore"), import("@/lib/firestore-repository")]);

  const currentUser = auth.currentUser;
  if (currentUser?.uid !== userId) {
    throw new Error("Not signed in");
  }

  const normalized: PublicPageStatus = next.enabled
    ? { enabled: true, disabledUntil: null }
    : {
        enabled: false,
        disabledUntil:
          typeof next.disabledUntil === "number" && Number.isFinite(next.disabledUntil)
            ? Math.floor(next.disabledUntil)
            : null,
      };

  const ref = doc(db, PUBLIC_PAGE_STATUS_COLLECTION, userId);

  try {
    await setDoc(ref, {
      user_id: userId,
      enabled: normalized.enabled,
      disabled_until: normalized.disabledUntil,
      updated_at: serverTimestamp(),
    });
    return normalized;
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await setFirestoreDocumentViaRest(
          PUBLIC_PAGE_STATUS_COLLECTION,
          userId,
          {
            user_id: userId,
            enabled: normalized.enabled,
            disabled_until: normalized.disabledUntil,
          },
          bearerToken,
        );
        if (ok) return normalized;
      }
    }
    handleFirestoreError(error, OperationType.WRITE, `${PUBLIC_PAGE_STATUS_COLLECTION}/${userId}`);
  }
}

export function usePublicPageStatus(
  userId: string | null | undefined,
  options?: {
    initialData?: PublicPageStatus | undefined;
    initialDataUpdatedAt?: number | undefined;
    staleTime?: number | undefined;
  },
) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => options?.initialDataUpdatedAt ?? Date.now());

  const query = useQuery({
    queryKey: publicPageStatusQueryKey(userId),
    queryFn: () => fetchPublicPageStatus(userId),
    enabled: Boolean(userId),
    staleTime: options?.staleTime ?? 30_000,
    ...(options?.initialData !== undefined ? { initialData: options.initialData } : {}),
    ...(options?.initialDataUpdatedAt !== undefined
      ? { initialDataUpdatedAt: options.initialDataUpdatedAt }
      : {}),
  });

  // Live Firestore sync so changes from another tab or device update immediately
  // without polling.
  useEffect(() => {
    setNowMs(Date.now());
    if (typeof window === "undefined" || !userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    void (async () => {
      try {
        const [{ doc, onSnapshot }, { db }] = await Promise.all([
          import("firebase/firestore"),
          import("@/lib/firestore-repository"),
        ]);
        if (cancelled) return;
        unsubscribe = onSnapshot(
          doc(db, PUBLIC_PAGE_STATUS_COLLECTION, userId),
          (snap) => {
            if (cancelled) return;
            const nextStatus = snap.exists()
              ? normalizePublicPageStatus(snap.data() as Record<string, unknown>)
              : DEFAULT_PUBLIC_PAGE_STATUS;
            queryClient.setQueryData(publicPageStatusQueryKey(userId), nextStatus);
            setNowMs(Date.now());
          },
          () => {
            // Keep existing cached/SSR status on transient or offline snapshot errors.
          },
        );
      } catch {
        // Ignore dynamic import or listener setup failures; initial query data remains active.
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [queryClient, userId]);

  const rawStatus = query.data;
  const disabledUntil = rawStatus?.enabled === false ? rawStatus.disabledUntil : null;
  const hasTimedDisable = rawStatus?.enabled === false && disabledUntil !== null;

  // One-shot timer + visibility/focus catch-up so both Settings and public pages
  // flip to enabled the instant a scheduled pause expires.
  useEffect(() => {
    if (typeof window === "undefined" || !hasTimedDisable || disabledUntil === null) return;

    const currentNow = Date.now();
    const delay = getNextPublicPageStatusExpiryDelayMs(
      { enabled: false, disabledUntil },
      currentNow,
    );

    if (delay === 0) {
      if (nowMs < disabledUntil) {
        setNowMs(currentNow);
      }
      return;
    }
    if (delay === null) return;

    const scheduleMs = delay < MAX_TIMEOUT_DELAY_MS ? delay + 100 : MAX_TIMEOUT_DELAY_MS;
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, scheduleMs);

    const handleResume = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() >= disabledUntil) {
        setNowMs(Date.now());
      }
    };

    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
    };
  }, [disabledUntil, hasTimedDisable, nowMs]);

  const effectiveStatus = getEffectivePublicPageStatus(rawStatus, nowMs);
  const isDisabled = isPublicPageCurrentlyDisabled(rawStatus, nowMs);

  return {
    ...query,
    effectiveStatus,
    isDisabled,
  };
}
