import { useQuery } from "@tanstack/react-query";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import {
  APP_RATINGS_COLLECTION,
  docToAppRatingRecord,
  docToFeedbackRecord,
  docToFeedbackReplyRecord,
  FEEDBACK_ADMIN_USERNAME,
  FEEDBACK_COLLECTION,
  FEEDBACK_REPLIES_COLLECTION,
  makeFeedbackExcerpt,
  normalizeFeedbackRating,
  validateFeedbackInput,
  validateFeedbackReplyInput,
  type AppRatingRecord,
  type FeedbackCategory,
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
