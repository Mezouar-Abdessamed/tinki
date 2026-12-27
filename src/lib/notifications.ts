import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo } from "react";

import { isEarlySupporterProfile } from "@/lib/early-supporters";
import { docToFeedbackReplyRecord, FEEDBACK_REPLIES_COLLECTION } from "@/lib/feedbacks-logic";
import {
  APP_NOTIFICATIONS,
  computeDeleteAllState,
  computeDeleteOneState,
  computeMarkSeenState,
  countUnreadNotifications,
  mergeNotifications,
  normalizeCategory,
  normalizeNotificationState,
  parseTimestampMs,
  resolveVisibleNotifications,
  type NotificationRecord,
  type NotificationView,
  type UserNotificationState,
} from "@/lib/notifications-logic";

const NOTIFICATIONS_COLLECTION = "notifications";
const NOTIFICATION_STATES_COLLECTION = "notification_states";
const LOCAL_STATE_PREFIX = "tinki_notification_state:";

export interface NotificationsBundle {
  allActive: NotificationRecord[];
  state: UserNotificationState;
  visible: NotificationView[];
  unreadCount: number;
}

function readLocalStateFallback(userId: string): UserNotificationState | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_STATE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    return normalizeNotificationState(userId, parsed);
  } catch {
    return null;
  }
}

function writeLocalStateFallback(state: UserNotificationState): void {
  if (typeof window === "undefined" || !state.userId) return;
  try {
    window.localStorage.setItem(
      `${LOCAL_STATE_PREFIX}${state.userId}`,
      JSON.stringify({
        user_id: state.userId,
        last_seen_at: state.lastSeenAt,
        cleared_before: state.clearedBefore,
        seen_ids: state.seenIds,
        deleted_ids: state.deletedIds,
      }),
    );
  } catch {
    /* ignore storage quota errors */
  }
}

function docToRemoteNotification(
  id: string,
  data: Record<string, unknown>,
): NotificationRecord | null {
  const title = typeof data["title"] === "string" ? data["title"].trim() : "";
  const message = typeof data["message"] === "string" ? data["message"].trim() : "";
  const createdAtMs = parseTimestampMs(data["created_at"]);
  if (!id || !title || !message || createdAtMs <= 0) return null;

  return {
    id,
    title: title.slice(0, 120),
    message: message.slice(0, 800),
    category: normalizeCategory(data["category"]),
    createdAtMs,
    active: data["active"] !== false,
    source: "firestore",
  };
}

async function fetchRemoteNotifications(): Promise<NotificationRecord[]> {
  const { auth, db } = await import("@/lib/firestore-repository");
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, NOTIFICATIONS_COLLECTION),
      where("active", "==", true),
      limit(30),
    );
    const snap = await getDocs(q);
    const out: NotificationRecord[] = [];
    for (const d of snap.docs) {
      const rec = docToRemoteNotification(d.id, d.data());
      if (rec) out.push(rec);
    }
    return out;
  } catch {
    return [];
  }
}

function docToReplyNotification(
  id: string,
  data: Record<string, unknown>,
  expectedRecipientId: string,
): NotificationRecord | null {
  const rec = docToFeedbackReplyRecord(id, data);
  if (!rec || rec.recipientId !== expectedRecipientId) return null;
  const createdAtMs = rec.updatedAtMs || rec.createdAtMs;
  if (createdAtMs <= 0) return null;
  return {
    id: `reply-${rec.feedbackId}`,
    title: `Reply from @${rec.senderUsername}`,
    message: rec.message,
    category: "reply",
    createdAtMs,
    active: true,
    source: "reply",
    feedbackExcerpt: rec.feedbackExcerpt || undefined,
  };
}

async function fetchFeedbackReplyNotifications(userId: string): Promise<NotificationRecord[]> {
  if (!userId) return [];
  const { auth, db } = await import("@/lib/firestore-repository");
  if (auth.currentUser?.uid !== userId) return [];
  try {
    const q = query(
      collection(db, FEEDBACK_REPLIES_COLLECTION),
      where("recipient_id", "==", userId),
      limit(30),
    );
    const snap = await getDocs(q);
    const out: NotificationRecord[] = [];
    for (const d of snap.docs) {
      const rec = docToReplyNotification(d.id, d.data(), userId);
      if (rec) out.push(rec);
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchUserNotificationState(userId: string): Promise<UserNotificationState> {
  const fallback = readLocalStateFallback(userId) ?? normalizeNotificationState(userId);
  if (!userId) return fallback;

  const { auth, db } = await import("@/lib/firestore-repository");
  if (auth.currentUser?.uid !== userId) return fallback;

  try {
    const snap = await getDoc(doc(db, NOTIFICATION_STATES_COLLECTION, userId));
    if (!snap.exists()) return fallback;
    const remoteState = normalizeNotificationState(userId, snap.data());
    writeLocalStateFallback(remoteState);
    return remoteState;
  } catch {
    return fallback;
  }
}

async function persistUserNotificationState(state: UserNotificationState): Promise<void> {
  writeLocalStateFallback(state);
  if (!state.userId) return;

  const { auth, db } = await import("@/lib/firestore-repository");
  const user = auth.currentUser;
  if (!user || user.uid !== state.userId) return;

  try {
    await setDoc(doc(db, NOTIFICATION_STATES_COLLECTION, state.userId), {
      user_id: state.userId,
      last_seen_at: state.lastSeenAt,
      cleared_before: state.clearedBefore,
      seen_ids: state.seenIds,
      deleted_ids: state.deletedIds,
      updated_at: serverTimestamp(),
    });
  } catch {
    /* local fallback state already updated; avoid blocking UI dismissal */
  }
}

function buildBundle(
  allActive: NotificationRecord[],
  state: UserNotificationState,
  isEarlySupporter: boolean,
  isVerified: boolean,
  isNonAdminUser: boolean,
): NotificationsBundle {
  const visible = resolveVisibleNotifications(allActive, state, {
    isEarlySupporter,
    isVerified,
    isNonAdminUser,
  });
  return {
    allActive,
    state,
    visible,
    unreadCount: countUnreadNotifications(visible),
  };
}

export async function loadNotificationsBundle(
  userId: string,
  profileCreatedAt?: unknown,
  verifiedOverride?: boolean,
  isNonAdminUser = false,
): Promise<NotificationsBundle> {
  const [remote, replies, state] = await Promise.all([
    fetchRemoteNotifications(),
    fetchFeedbackReplyNotifications(userId),
    fetchUserNotificationState(userId),
  ]);
  const allActive = mergeNotifications(APP_NOTIFICATIONS, [...remote, ...replies]);
  const isEarlySupporter = isEarlySupporterProfile(profileCreatedAt);
  const isVerified = Boolean(verifiedOverride ?? isEarlySupporter);
  return buildBundle(allActive, state, isEarlySupporter, isVerified, isNonAdminUser);
}

export function useNotifications(
  userId: string,
  profileCreatedAt?: unknown,
  verifiedOverride?: boolean,
  isNonAdminUser = false,
) {
  const queryClient = useQueryClient();
  const isEarlySupporter = isEarlySupporterProfile(profileCreatedAt);
  const isVerified = Boolean(verifiedOverride ?? isEarlySupporter);
  const queryKey = useMemo(
    () => ["user-notifications", userId, isEarlySupporter, isVerified, isNonAdminUser] as const,
    [isEarlySupporter, isNonAdminUser, isVerified, userId],
  );

  const notificationsQuery = useQuery({
    queryKey,
    queryFn: () => loadNotificationsBundle(userId, profileCreatedAt, isVerified, isNonAdminUser),
    enabled: Boolean(userId),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    let active = true;
    let unsubRemote: (() => void) | null = null;
    let unsubReplies: (() => void) | null = null;
    let unsubState: (() => void) | null = null;
    let latestRemote: NotificationRecord[] | null = null;
    let latestReplies: NotificationRecord[] | null = null;

    const pushMerged = () => {
      queryClient.setQueryData<NotificationsBundle>(queryKey, (prev) => {
        const remote =
          latestRemote ?? (prev?.allActive ?? []).filter((item) => item.source === "firestore");
        const replies =
          latestReplies ?? (prev?.allActive ?? []).filter((item) => item.source === "reply");
        const nextAll = mergeNotifications(APP_NOTIFICATIONS, [...remote, ...replies]);
        const state =
          prev?.state ?? readLocalStateFallback(userId) ?? normalizeNotificationState(userId);
        return buildBundle(nextAll, state, isEarlySupporter, isVerified, isNonAdminUser);
      });
    };

    void import("@/lib/firestore-repository").then(({ auth, db }) => {
      if (!active || auth.currentUser?.uid !== userId) return;

      const remoteQ = query(
        collection(db, NOTIFICATIONS_COLLECTION),
        where("active", "==", true),
        limit(30),
      );
      unsubRemote = onSnapshot(
        remoteQ,
        (snap) => {
          const remote: NotificationRecord[] = [];
          for (const d of snap.docs) {
            const rec = docToRemoteNotification(d.id, d.data());
            if (rec) remote.push(rec);
          }
          latestRemote = remote;
          pushMerged();
        },
        () => {
          /* keep bundled feed if remote collection listener is unavailable */
        },
      );

      const repliesQ = query(
        collection(db, FEEDBACK_REPLIES_COLLECTION),
        where("recipient_id", "==", userId),
        limit(30),
      );
      unsubReplies = onSnapshot(
        repliesQ,
        (snap) => {
          const replies: NotificationRecord[] = [];
          for (const d of snap.docs) {
            const rec = docToReplyNotification(d.id, d.data(), userId);
            if (rec) replies.push(rec);
          }
          latestReplies = replies;
          pushMerged();
        },
        () => {
          /* keep existing notifications if reply listener is unavailable */
        },
      );

      unsubState = onSnapshot(
        doc(db, NOTIFICATION_STATES_COLLECTION, userId),
        (snap) => {
          if (!snap.exists()) return;
          const nextState = normalizeNotificationState(userId, snap.data());
          writeLocalStateFallback(nextState);
          queryClient.setQueryData<NotificationsBundle>(queryKey, (prev) => {
            const allActive = prev?.allActive ?? mergeNotifications(APP_NOTIFICATIONS, []);
            return buildBundle(allActive, nextState, isEarlySupporter, isVerified, isNonAdminUser);
          });
        },
        () => {
          /* keep local fallback if owner state listener is unavailable */
        },
      );
    });

    return () => {
      active = false;
      unsubRemote?.();
      unsubReplies?.();
      unsubState?.();
    };
  }, [isEarlySupporter, isNonAdminUser, isVerified, queryClient, queryKey, userId]);

  const stateMutation = useMutation({
    mutationFn: (nextState: UserNotificationState) => persistUserNotificationState(nextState),
  });

  const markAllSeen = useCallback(() => {
    const current = queryClient.getQueryData<NotificationsBundle>(queryKey);
    if (!current || current.unreadCount === 0) return;

    const nextState = computeMarkSeenState(current.visible, current.state);
    queryClient.setQueryData<NotificationsBundle>(
      queryKey,
      buildBundle(current.allActive, nextState, isEarlySupporter, isVerified, isNonAdminUser),
    );
    stateMutation.mutate(nextState);
  }, [isEarlySupporter, isNonAdminUser, isVerified, queryClient, queryKey, stateMutation]);

  const deleteNotification = useCallback(
    (notificationId: string) => {
      const current = queryClient.getQueryData<NotificationsBundle>(queryKey);
      if (!current) return;
      const target = current.visible.find((item) => item.id === notificationId);
      const nextState = computeDeleteOneState(
        notificationId,
        target?.createdAtMs ?? 0,
        current.state,
      );
      queryClient.setQueryData<NotificationsBundle>(
        queryKey,
        buildBundle(current.allActive, nextState, isEarlySupporter, isVerified, isNonAdminUser),
      );
      stateMutation.mutate(nextState);
    },
    [isEarlySupporter, isNonAdminUser, isVerified, queryClient, queryKey, stateMutation],
  );

  const deleteAllNotifications = useCallback(() => {
    const current = queryClient.getQueryData<NotificationsBundle>(queryKey);
    if (!current || current.visible.length === 0) return;
    const nextState = computeDeleteAllState(current.allActive, current.state);
    queryClient.setQueryData<NotificationsBundle>(
      queryKey,
      buildBundle(current.allActive, nextState, isEarlySupporter, isVerified, isNonAdminUser),
    );
    stateMutation.mutate(nextState);
  }, [isEarlySupporter, isNonAdminUser, isVerified, queryClient, queryKey, stateMutation]);

  const bundle = notificationsQuery.data;

  return {
    notifications: bundle?.visible ?? [],
    unreadCount: bundle?.unreadCount ?? 0,
    hasUnread: (bundle?.unreadCount ?? 0) > 0,
    isLoading: notificationsQuery.isLoading,
    isError: notificationsQuery.isError,
    refetch: notificationsQuery.refetch,
    markAllSeen,
    deleteNotification,
    deleteAllNotifications,
  };
}
