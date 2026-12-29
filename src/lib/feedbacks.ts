import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { useCallback, useEffect } from "react";

import {
  APP_RATINGS_COLLECTION,
  computeFeedbacksSeenAt,
  countNewFeedbacks,
  docToAppRatingRecord,
  docToFeedbackRecord,
  docToFeedbackReplyRecord,
  FEEDBACK_ADMIN_USERNAME,
  FEEDBACK_COLLECTION,
  FEEDBACK_READ_STATES_COLLECTION,
  FEEDBACK_REPLIES_COLLECTION,
  makeFeedbackExcerpt,
  normalizeFeedbackRating,
  normalizeFeedbackReadState,
  validateFeedbackInput,
  validateFeedbackReplyInput,
  type AppRatingRecord,
  type FeedbackCategory,
  type FeedbackReadState,
  type FeedbackRecord,
  type FeedbackReplyRecord,
} from "@/lib/feedbacks-logic";
import {
  deleteFirestoreDocumentViaRest,
  getFirestoreDocumentViaRest,
  isClientOfflineError,
  setFirestoreDocumentViaRest,
} from "@/lib/firestore-rest-fallback";

export const ADMIN_FEEDBACKS_QUERY_KEY = ["admin-feedbacks"] as const;
export const ADMIN_APP_RATINGS_QUERY_KEY = ["admin-app-ratings"] as const;
export const ADMIN_FEEDBACK_REPLIES_QUERY_KEY = ["admin-feedback-replies"] as const;

const LOCAL_FEEDBACK_READ_PREFIX = "tinki_feedback_read_state:";

export function adminFeedbackReadStateQueryKey(userId: string | null | undefined) {
  return ["admin-feedback-read-state", userId ?? ""] as const;
}

export function myAppRatingQueryKey(userId: string | null | undefined) {
  return ["my-app-rating", userId ?? ""] as const;
}

function makeFeedbackId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `fb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function fetchMyAppRating(userId: string): Promise<AppRatingRecord | null> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return null;
  }
  const { auth, db } = await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== userId) {
    return null;
  }
  try {
    const snap = await getDoc(doc(db, APP_RATINGS_COLLECTION, userId));
    if (!snap.exists()) return null;
    return docToAppRatingRecord(snap.id, snap.data());
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      const restRes = await getFirestoreDocumentViaRest(
        APP_RATINGS_COLLECTION,
        userId,
        bearerToken,
      );
      if (restRes.ok) {
        return restRes.exists && restRes.data ? docToAppRatingRecord(userId, restRes.data) : null;
      }
    }
    return null;
  }
}

export async function saveMyAppRating(params: {
  userId: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  rating: number;
  existingCreatedAtMs?: number | null;
}): Promise<AppRatingRecord> {
  const validRating = normalizeFeedbackRating(params.rating);
  if (!validRating) {
    throw new Error("Choose a star rating first");
  }

  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== params.userId) {
    throw new Error("Not signed in");
  }

  const cleanUsername = params.username.trim().toLowerCase();
  const cleanDisplayName = params.displayName?.trim().slice(0, 80) || null;
  const cleanAvatarPath = params.avatarPath?.trim().slice(0, 256) || null;
  const ref = doc(db, APP_RATINGS_COLLECTION, params.userId);
  const nowMs = Date.now();
  const isEdit = Boolean(params.existingCreatedAtMs && params.existingCreatedAtMs > 0);

  try {
    if (isEdit) {
      await updateDoc(ref, {
        username: cleanUsername,
        display_name: cleanDisplayName,
        avatar_path: cleanAvatarPath,
        rating: validRating,
        updated_at: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        user_id: params.userId,
        username: cleanUsername,
        display_name: cleanDisplayName,
        avatar_path: cleanAvatarPath,
        rating: validRating,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await setFirestoreDocumentViaRest(
          APP_RATINGS_COLLECTION,
          params.userId,
          {
            user_id: params.userId,
            username: cleanUsername,
            display_name: cleanDisplayName,
            avatar_path: cleanAvatarPath,
            rating: validRating,
          },
          bearerToken,
          isEdit ? "updated_at" : "created_at",
        );
        if (ok) {
          return {
            userId: params.userId,
            username: cleanUsername,
            displayName: cleanDisplayName,
            avatarPath: cleanAvatarPath,
            rating: validRating,
            createdAtMs: params.existingCreatedAtMs || nowMs,
            updatedAtMs: nowMs,
          };
        }
      }
    }
    handleFirestoreError(
      error,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `${APP_RATINGS_COLLECTION}/${params.userId}`,
    );
  }

  return {
    userId: params.userId,
    username: cleanUsername,
    displayName: cleanDisplayName,
    avatarPath: cleanAvatarPath,
    rating: validRating,
    createdAtMs: params.existingCreatedAtMs || nowMs,
    updatedAtMs: nowMs,
  };
}

export async function deleteMyAppRating(userId: string): Promise<void> {
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    throw new Error("Invalid user ID");
  }
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== userId) {
    throw new Error("Not signed in");
  }
  try {
    await deleteDoc(doc(db, APP_RATINGS_COLLECTION, userId));
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await deleteFirestoreDocumentViaRest(
          APP_RATINGS_COLLECTION,
          userId,
          bearerToken,
        );
        if (ok) return;
      }
    }
    handleFirestoreError(error, OperationType.DELETE, `${APP_RATINGS_COLLECTION}/${userId}`);
  }
}

export function useMyAppRating(userId: string | null | undefined) {
  return useQuery({
    queryKey: myAppRatingQueryKey(userId),
    queryFn: () => fetchMyAppRating(userId ?? ""),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });
}

export async function fetchAllAppRatings(): Promise<AppRatingRecord[]> {
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  if (!auth.currentUser) {
    throw new Error("Not signed in");
  }
  try {
    const snap = await getDocs(query(collection(db, APP_RATINGS_COLLECTION), limit(200)));
    const out: AppRatingRecord[] = [];
    for (const d of snap.docs) {
      const rec = docToAppRatingRecord(d.id, d.data());
      if (rec) out.push(rec);
    }
    return out.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, APP_RATINGS_COLLECTION);
  }
}

export function useAdminAppRatings(enabled: boolean) {
  return useQuery({
    queryKey: ADMIN_APP_RATINGS_QUERY_KEY,
    queryFn: fetchAllAppRatings,
    enabled,
    staleTime: 30_000,
  });
}

export async function submitFeedback(params: {
  userId: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  category: FeedbackCategory;
  message: string;
}): Promise<FeedbackRecord> {
  const checked = validateFeedbackInput({
    category: params.category,
    message: params.message,
  });
  if (!checked.ok) {
    throw new Error(checked.error);
  }

  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== params.userId) {
    throw new Error("Not signed in");
  }

  const id = makeFeedbackId();
  const cleanDisplayName = params.displayName?.trim().slice(0, 80) || null;
  const cleanAvatarPath = params.avatarPath?.trim().slice(0, 256) || null;
  const payload = {
    id,
    user_id: params.userId,
    username: params.username.trim().toLowerCase(),
    display_name: cleanDisplayName,
    avatar_path: cleanAvatarPath,
    category: checked.category,
    message: checked.message,
  };

  try {
    await setDoc(doc(db, FEEDBACK_COLLECTION, id), {
      ...payload,
      created_at: serverTimestamp(),
    });
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await setFirestoreDocumentViaRest(
          FEEDBACK_COLLECTION,
          id,
          payload,
          bearerToken,
          "created_at",
        );
        if (ok) {
          return {
            id,
            userId: params.userId,
            username: payload.username,
            displayName: cleanDisplayName,
            avatarPath: cleanAvatarPath,
            category: checked.category,
            message: checked.message,
            createdAtMs: Date.now(),
          };
        }
      }
    }
    handleFirestoreError(error, OperationType.CREATE, `${FEEDBACK_COLLECTION}/${id}`);
  }

  return {
    id,
    userId: params.userId,
    username: payload.username,
    displayName: cleanDisplayName,
    avatarPath: cleanAvatarPath,
    category: checked.category,
    message: checked.message,
    createdAtMs: Date.now(),
  };
}

export async function fetchAllFeedbacks(): Promise<FeedbackRecord[]> {
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  if (!auth.currentUser) {
    throw new Error("Not signed in");
  }
  try {
    const snap = await getDocs(query(collection(db, FEEDBACK_COLLECTION), limit(200)));
    const out: FeedbackRecord[] = [];
    for (const d of snap.docs) {
      const rec = docToFeedbackRecord(d.id, d.data());
      if (rec) out.push(rec);
    }
    return out.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FEEDBACK_COLLECTION);
  }
}

export async function deleteFeedback(feedbackId: string): Promise<void> {
  if (!feedbackId || !/^[a-zA-Z0-9_-]{1,128}$/.test(feedbackId)) {
    throw new Error("Invalid feedback ID");
  }
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Not signed in");
  }
  try {
    await deleteDoc(doc(db, FEEDBACK_COLLECTION, feedbackId));
    await deleteDoc(doc(db, FEEDBACK_REPLIES_COLLECTION, feedbackId)).catch(() => {
      /* ignore if no reply exists */
    });
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await deleteFirestoreDocumentViaRest(
          FEEDBACK_COLLECTION,
          feedbackId,
          bearerToken,
        );
        if (ok) {
          await deleteFirestoreDocumentViaRest(
            FEEDBACK_REPLIES_COLLECTION,
            feedbackId,
            bearerToken,
          ).catch(() => {});
          return;
        }
      }
    }
    handleFirestoreError(error, OperationType.DELETE, `${FEEDBACK_COLLECTION}/${feedbackId}`);
  }
}

export function useAdminFeedbacks(enabled: boolean) {
  return useQuery({
    queryKey: ADMIN_FEEDBACKS_QUERY_KEY,
    queryFn: fetchAllFeedbacks,
    enabled,
    staleTime: 30_000,
  });
}

export async function fetchAllFeedbackReplies(): Promise<FeedbackReplyRecord[]> {
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  if (!auth.currentUser) {
    throw new Error("Not signed in");
  }
  try {
    const snap = await getDocs(query(collection(db, FEEDBACK_REPLIES_COLLECTION), limit(200)));
    const out: FeedbackReplyRecord[] = [];
    for (const d of snap.docs) {
      const rec = docToFeedbackReplyRecord(d.id, d.data());
      if (rec) out.push(rec);
    }
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FEEDBACK_REPLIES_COLLECTION);
  }
}

export function useAdminFeedbackReplies(enabled: boolean) {
  return useQuery({
    queryKey: ADMIN_FEEDBACK_REPLIES_QUERY_KEY,
    queryFn: fetchAllFeedbackReplies,
    enabled,
    staleTime: 30_000,
  });
}

export async function saveFeedbackReply(params: {
  feedback: FeedbackRecord;
  senderId: string;
  message: string;
  existing?: FeedbackReplyRecord | null;
}): Promise<FeedbackReplyRecord> {
  const checked = validateFeedbackReplyInput(params.message);
  if (!checked.ok) {
    throw new Error(checked.error);
  }

  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== params.senderId) {
    throw new Error("Not signed in");
  }

  const feedbackId = params.feedback.id;
  const feedbackExcerpt =
    params.existing?.feedbackExcerpt ?? makeFeedbackExcerpt(params.feedback.message);
  const ref = doc(db, FEEDBACK_REPLIES_COLLECTION, feedbackId);
  const nowMs = Date.now();
  const isEdit = Boolean(params.existing);

  try {
    if (isEdit) {
      await updateDoc(ref, {
        message: checked.message,
        updated_at: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: feedbackId,
        feedback_id: feedbackId,
        recipient_id: params.feedback.userId,
        recipient_username: params.feedback.username,
        sender_id: params.senderId,
        sender_username: FEEDBACK_ADMIN_USERNAME,
        feedback_excerpt: feedbackExcerpt,
        message: checked.message,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await setFirestoreDocumentViaRest(
          FEEDBACK_REPLIES_COLLECTION,
          feedbackId,
          {
            id: feedbackId,
            feedback_id: feedbackId,
            recipient_id: params.feedback.userId,
            recipient_username: params.feedback.username,
            sender_id: params.senderId,
            sender_username: FEEDBACK_ADMIN_USERNAME,
            feedback_excerpt: feedbackExcerpt,
            message: checked.message,
          },
          bearerToken,
          isEdit ? "updated_at" : "created_at",
        );
        if (ok) {
          return {
            id: feedbackId,
            feedbackId,
            recipientId: params.feedback.userId,
            recipientUsername: params.feedback.username,
            senderId: params.senderId,
            senderUsername: FEEDBACK_ADMIN_USERNAME,
            feedbackExcerpt,
            message: checked.message,
            createdAtMs: params.existing?.createdAtMs || nowMs,
            updatedAtMs: nowMs,
          };
        }
      }
    }
    handleFirestoreError(
      error,
      isEdit ? OperationType.UPDATE : OperationType.CREATE,
      `${FEEDBACK_REPLIES_COLLECTION}/${feedbackId}`,
    );
  }

  return {
    id: feedbackId,
    feedbackId,
    recipientId: params.feedback.userId,
    recipientUsername: params.feedback.username,
    senderId: params.senderId,
    senderUsername: FEEDBACK_ADMIN_USERNAME,
    feedbackExcerpt,
    message: checked.message,
    createdAtMs: params.existing?.createdAtMs || nowMs,
    updatedAtMs: nowMs,
  };
}

export async function deleteFeedbackReply(feedbackId: string): Promise<void> {
  if (!feedbackId || !/^[a-zA-Z0-9_-]{1,128}$/.test(feedbackId)) {
    throw new Error("Invalid feedback ID");
  }
  const { auth, db, handleFirestoreError, OperationType } =
    await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error("Not signed in");
  }
  try {
    await deleteDoc(doc(db, FEEDBACK_REPLIES_COLLECTION, feedbackId));
  } catch (error) {
    if (typeof window !== "undefined" && isClientOfflineError(error)) {
      const bearerToken = await currentUser.getIdToken().catch(() => undefined);
      if (bearerToken) {
        const ok = await deleteFirestoreDocumentViaRest(
          FEEDBACK_REPLIES_COLLECTION,
          feedbackId,
          bearerToken,
        );
        if (ok) return;
      }
    }
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${FEEDBACK_REPLIES_COLLECTION}/${feedbackId}`,
    );
  }
}

function readLocalFeedbackReadState(userId: string): FeedbackReadState | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_FEEDBACK_READ_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    return normalizeFeedbackReadState(userId, parsed);
  } catch {
    return null;
  }
}

function writeLocalFeedbackReadState(state: FeedbackReadState): void {
  if (typeof window === "undefined" || !state.userId) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_FEEDBACK_READ_PREFIX}${state.userId}`,
      JSON.stringify({
        user_id: state.userId,
        last_seen_at: state.lastSeenAt,
      }),
    );
  } catch {
    /* ignore storage quota errors */
  }
}

async function fetchFeedbackReadState(userId: string): Promise<FeedbackReadState> {
  const fallback = readLocalFeedbackReadState(userId) ?? normalizeFeedbackReadState(userId);
  if (!userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) {
    return fallback;
  }
  const { auth, db } = await import("@/lib/firestore-repository");
  if (auth.currentUser?.uid !== userId) {
    return fallback;
  }
  try {
    const snap = await getDoc(doc(db, FEEDBACK_READ_STATES_COLLECTION, userId));
    if (!snap.exists()) return fallback;
    const remote = normalizeFeedbackReadState(userId, snap.data());
    const merged: FeedbackReadState = {
      userId,
      lastSeenAt: Math.max(remote.lastSeenAt, fallback.lastSeenAt),
    };
    writeLocalFeedbackReadState(merged);
    return merged;
  } catch {
    return fallback;
  }
}

async function persistFeedbackReadState(state: FeedbackReadState): Promise<void> {
  writeLocalFeedbackReadState(state);
  if (!state.userId || !/^[a-zA-Z0-9_-]{1,128}$/.test(state.userId)) return;

  const { auth, db } = await import("@/lib/firestore-repository");
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== state.userId) return;

  try {
    await setDoc(doc(db, FEEDBACK_READ_STATES_COLLECTION, state.userId), {
      user_id: state.userId,
      last_seen_at: state.lastSeenAt,
      updated_at: serverTimestamp(),
    });
  } catch {
    /* local fallback state already updated; keep UI responsive */
  }
}

export function useAdminFeedbackReadState(userId: string | null | undefined, enabled: boolean) {
  const cleanUserId = userId ?? "";
  const queryClient = useQueryClient();
  const readStateQuery = useQuery({
    queryKey: adminFeedbackReadStateQueryKey(cleanUserId),
    queryFn: () => fetchFeedbackReadState(cleanUserId),
    enabled: enabled && Boolean(cleanUserId),
    staleTime: 60_000,
  });

  const mutation = useMutation({
    mutationFn: (nextState: FeedbackReadState) => persistFeedbackReadState(nextState),
  });

  const markFeedbacksSeen = useCallback(
    (items: readonly FeedbackRecord[]) => {
      if (!enabled || !cleanUserId) return;
      const current =
        queryClient.getQueryData<FeedbackReadState>(adminFeedbackReadStateQueryKey(cleanUserId)) ??
        readLocalFeedbackReadState(cleanUserId) ??
        normalizeFeedbackReadState(cleanUserId);
      const nextSeenAt = computeFeedbacksSeenAt(items, current.lastSeenAt);
      if (nextSeenAt <= current.lastSeenAt) return;
      const nextState: FeedbackReadState = { userId: cleanUserId, lastSeenAt: nextSeenAt };
      queryClient.setQueryData<FeedbackReadState>(
        adminFeedbackReadStateQueryKey(cleanUserId),
        nextState,
      );
      mutation.mutate(nextState);
    },
    [cleanUserId, enabled, mutation, queryClient],
  );

  return {
    lastSeenAt: readStateQuery.data?.lastSeenAt ?? 0,
    isFetched: readStateQuery.isFetched,
    markFeedbacksSeen,
  };
}

interface AdminFeedbackBadgeHubEntry {
  userId: string;
  refs: number;
  generation: number;
  started: boolean;
  cleanup: (() => void) | null;
}

const adminFeedbackBadgeHubs = new Map<string, AdminFeedbackBadgeHubEntry>();

export function retainAdminFeedbackBadgeListeners(
  userId: string,
  queryClient: ReturnType<typeof useQueryClient>,
): () => void {
  if (!userId) return () => {};
  let entry = adminFeedbackBadgeHubs.get(userId);
  if (!entry) {
    entry = {
      userId,
      refs: 0,
      generation: 0,
      started: false,
      cleanup: null,
    };
    adminFeedbackBadgeHubs.set(userId, entry);
  }
  entry.refs += 1;

  if (!entry.started) {
    entry.started = true;
    const capturedGen = ++entry.generation;
    let unsubFeedbacks: (() => void) | null = null;
    let unsubReadState: (() => void) | null = null;

    entry.cleanup = () => {
      const safeUnsub = (fn: (() => void) | null) => {
        if (!fn) return;
        try {
          fn();
        } catch {
          /* ignore teardown errors if Firestore AsyncQueue has already failed */
        }
      };
      safeUnsub(unsubFeedbacks);
      unsubFeedbacks = null;
      safeUnsub(unsubReadState);
      unsubReadState = null;
    };

    const isStale = () =>
      adminFeedbackBadgeHubs.get(userId) !== entry || entry.generation !== capturedGen;

    void import("@/lib/firestore-repository").then(({ auth, db }) => {
      if (isStale()) return;

      if (auth.currentUser?.uid !== userId) {
        queryClient.setQueryData<FeedbackReadState>(
          adminFeedbackReadStateQueryKey(userId),
          readLocalFeedbackReadState(userId) ?? normalizeFeedbackReadState(userId),
        );
        return;
      }

      unsubFeedbacks = onSnapshot(
        query(collection(db, FEEDBACK_COLLECTION), limit(200)),
        (snap) => {
          if (isStale()) return;
          const out: FeedbackRecord[] = [];
          for (const d of snap.docs) {
            const rec = docToFeedbackRecord(d.id, d.data());
            if (rec) out.push(rec);
          }
          out.sort((a, b) => b.createdAtMs - a.createdAtMs);
          queryClient.setQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY, out);
        },
        () => {
          if (isStale()) return;
          if (!queryClient.getQueryData(ADMIN_FEEDBACKS_QUERY_KEY)) {
            void fetchAllFeedbacks()
              .then((out) => {
                if (!isStale()) {
                  queryClient.setQueryData<FeedbackRecord[]>(ADMIN_FEEDBACKS_QUERY_KEY, out);
                }
              })
              .catch(() => {});
          }
        },
      );

      unsubReadState = onSnapshot(
        doc(db, FEEDBACK_READ_STATES_COLLECTION, userId),
        (snap) => {
          if (isStale()) return;
          const local = readLocalFeedbackReadState(userId);
          if (!snap.exists()) {
            queryClient.setQueryData<FeedbackReadState>(
              adminFeedbackReadStateQueryKey(userId),
              local ?? normalizeFeedbackReadState(userId),
            );
            return;
          }
          const remote = normalizeFeedbackReadState(userId, snap.data());
          const merged: FeedbackReadState = {
            userId,
            lastSeenAt: Math.max(remote.lastSeenAt, local?.lastSeenAt ?? 0),
          };
          writeLocalFeedbackReadState(merged);
          queryClient.setQueryData<FeedbackReadState>(
            adminFeedbackReadStateQueryKey(userId),
            merged,
          );
        },
        () => {
          if (isStale()) return;
          queryClient.setQueryData<FeedbackReadState>(
            adminFeedbackReadStateQueryKey(userId),
            readLocalFeedbackReadState(userId) ?? normalizeFeedbackReadState(userId),
          );
        },
      );
    });
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0) {
      entry.generation += 1;
      entry.started = false;
      const cleanup = entry.cleanup;
      entry.cleanup = null;
      cleanup?.();
      adminFeedbackBadgeHubs.delete(userId);
    }
  };
}

export function getActiveAdminFeedbackHubCountForTests(): number {
  return adminFeedbackBadgeHubs.size;
}

export function resetAdminFeedbackHubForTests(): void {
  for (const entry of adminFeedbackBadgeHubs.values()) {
    entry.generation += 1;
    entry.started = false;
    entry.cleanup?.();
    entry.cleanup = null;
  }
  adminFeedbackBadgeHubs.clear();
}

export function useAdminFeedbackBadge(userId: string | null | undefined, enabled: boolean): number {
  const cleanUserId = userId ?? "";
  const active = enabled && Boolean(cleanUserId);
  const queryClient = useQueryClient();
  const feedbacksQuery = useQuery({
    queryKey: ADMIN_FEEDBACKS_QUERY_KEY,
    queryFn: fetchAllFeedbacks,
    enabled: false,
    staleTime: 30_000,
  });
  const readStateQuery = useQuery({
    queryKey: adminFeedbackReadStateQueryKey(cleanUserId),
    queryFn: () => fetchFeedbackReadState(cleanUserId),
    enabled: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    return retainAdminFeedbackBadgeListeners(cleanUserId, queryClient);
  }, [active, cleanUserId, queryClient]);

  if (!active || !feedbacksQuery.data || !readStateQuery.data) {
    return 0;
  }

  return countNewFeedbacks(feedbacksQuery.data, readStateQuery.data.lastSeenAt);
}
