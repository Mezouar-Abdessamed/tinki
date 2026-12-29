import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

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

export interface NotificationsHubSnapshot {
  userId: string;
  allActive: NotificationRecord[];
  state: UserNotificationState;
  loading: boolean;
  error: boolean;
  version: number;
}

interface NotificationsHubEntry {
  userId: string;
  refs: number;
  generation: number;
  started: boolean;
  remote: NotificationRecord[] | null;
  replies: NotificationRecord[] | null;
  state: UserNotificationState | null;
  loading: boolean;
  error: boolean;
  version: number;
  snapshot: NotificationsHubSnapshot;
  listeners: Set<() => void>;
  cleanup: (() => void) | null;
  pendingWaiters: Set<() => void>;
}

const notificationHubs = new Map<string, NotificationsHubEntry>();

function buildFallbackState(userId: string): UserNotificationState {
  return readLocalStateFallback(userId) ?? normalizeNotificationState(userId);
}

function buildHubSnapshot(entry: NotificationsHubEntry): NotificationsHubSnapshot {
  const remote = entry.remote ?? [];
  const replies = entry.replies ?? [];
  const state = entry.state ?? buildFallbackState(entry.userId);
  return {
    userId: entry.userId,
    allActive: mergeNotifications(APP_NOTIFICATIONS, [...remote, ...replies]),
    state,
    loading: entry.loading,
    error: entry.error,
    version: entry.version,
  };
}

function notifyHubEntry(entry: NotificationsHubEntry): void {
  entry.version += 1;
  entry.snapshot = buildHubSnapshot(entry);
  for (const listener of entry.listeners) {
    listener();
  }
  if (!entry.loading && entry.pendingWaiters.size > 0) {
    const waiters = [...entry.pendingWaiters];
    entry.pendingWaiters.clear();
    for (const resolve of waiters) {
      resolve();
    }
  }
}

function createHubEntry(userId: string): NotificationsHubEntry {
  const entry: NotificationsHubEntry = {
    userId,
    refs: 0,
    generation: 0,
    started: false,
    remote: null,
    replies: null,
    state: null,
    loading: Boolean(userId),
    error: false,
    version: 0,
    snapshot: {
      userId,
      allActive: mergeNotifications(APP_NOTIFICATIONS, []),
      state: buildFallbackState(userId),
      loading: Boolean(userId),
      error: false,
      version: 0,
    },
    listeners: new Set(),
    cleanup: null,
    pendingWaiters: new Set(),
  };
  entry.snapshot = buildHubSnapshot(entry);
  return entry;
}

function getOrCreateHubEntry(userId: string): NotificationsHubEntry {
  let entry = notificationHubs.get(userId);
  if (!entry) {
    entry = createHubEntry(userId);
    notificationHubs.set(userId, entry);
  }
  return entry;
}

function stopHubListeners(entry: NotificationsHubEntry): void {
  entry.generation += 1;
  entry.started = false;
  const cleanup = entry.cleanup;
  entry.cleanup = null;
  cleanup?.();
}

function startHubListeners(entry: NotificationsHubEntry): void {
  const { userId } = entry;
  if (!userId || entry.started || typeof window === "undefined") return;

  entry.started = true;
  const capturedGen = ++entry.generation;
  let unsubRemote: (() => void) | null = null;
  let unsubReplies: (() => void) | null = null;
  let unsubState: (() => void) | null = null;

  entry.cleanup = () => {
    const safeUnsub = (fn: (() => void) | null) => {
      if (!fn) return;
      try {
        fn();
      } catch {
        /* ignore teardown errors if Firestore AsyncQueue has already failed */
      }
    };
    safeUnsub(unsubRemote);
    unsubRemote = null;
    safeUnsub(unsubReplies);
    unsubReplies = null;
    safeUnsub(unsubState);
    unsubState = null;
  };

  const isStale = () => notificationHubs.get(userId) !== entry || entry.generation !== capturedGen;

  let remoteSettled = false;
  let repliesSettled = false;
  let stateSettled = false;
  let remoteFailed = false;
  let repliesFailed = false;
  let stateFailed = false;

  const maybeFinishLoading = () => {
    if (isStale()) return;
    if (remoteSettled && repliesSettled && stateSettled) {
      entry.loading = false;
      entry.error = remoteFailed && repliesFailed && stateFailed;
    }
    notifyHubEntry(entry);
  };

  void import("@/lib/firestore-repository")
    .then(({ auth, db }) => {
      if (isStale()) return;

      if (auth.currentUser?.uid !== userId) {
        entry.remote = [];
        entry.replies = [];
        entry.state ??= buildFallbackState(userId);
        entry.loading = false;
        entry.error = false;
        notifyHubEntry(entry);
        return;
      }

      const remoteQ = query(
        collection(db, NOTIFICATIONS_COLLECTION),
        where("active", "==", true),
        limit(30),
      );
      unsubRemote = onSnapshot(
        remoteQ,
        (snap) => {
          if (isStale()) return;
          const remote: NotificationRecord[] = [];
          for (const d of snap.docs) {
            const rec = docToRemoteNotification(d.id, d.data());
            if (rec) remote.push(rec);
          }
          entry.remote = remote;
          remoteSettled = true;
          remoteFailed = false;
          maybeFinishLoading();
        },
        () => {
          if (isStale()) return;
          entry.remote ??= [];
          remoteSettled = true;
          remoteFailed = true;
          maybeFinishLoading();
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
          if (isStale()) return;
          const replies: NotificationRecord[] = [];
          for (const d of snap.docs) {
            const rec = docToReplyNotification(d.id, d.data(), userId);
            if (rec) replies.push(rec);
          }
          entry.replies = replies;
          repliesSettled = true;
          repliesFailed = false;
          maybeFinishLoading();
        },
        () => {
          if (isStale()) return;
          entry.replies ??= [];
          repliesSettled = true;
          repliesFailed = true;
          maybeFinishLoading();
        },
      );

      unsubState = onSnapshot(
        doc(db, NOTIFICATION_STATES_COLLECTION, userId),
        (snap) => {
          if (isStale()) return;
          if (snap.exists()) {
            const nextState = normalizeNotificationState(userId, snap.data());
            writeLocalStateFallback(nextState);
            entry.state = nextState;
          } else {
            entry.state ??= buildFallbackState(userId);
          }
          stateSettled = true;
          stateFailed = false;
          maybeFinishLoading();
        },
        () => {
          if (isStale()) return;
          entry.state ??= buildFallbackState(userId);
          stateSettled = true;
          stateFailed = true;
          maybeFinishLoading();
        },
      );
    })
    .catch(() => {
      if (isStale()) return;
      entry.loading = false;
      entry.error = true;
      notifyHubEntry(entry);
    });
}

export function retainNotificationsHub(userId: string): () => void {
  if (!userId) return () => {};
  const entry = getOrCreateHubEntry(userId);
  entry.refs += 1;
  startHubListeners(entry);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.refs = Math.max(0, entry.refs - 1);
    if (entry.refs === 0) {
      stopHubListeners(entry);
      if (entry.listeners.size === 0) {
        const waiters = [...entry.pendingWaiters];
        entry.pendingWaiters.clear();
        for (const resolve of waiters) resolve();
        notificationHubs.delete(userId);
      }
    }
  };
}

export async function refreshNotificationsHub(userId: string): Promise<void> {
  if (!userId) return;
  const entry = getOrCreateHubEntry(userId);
  stopHubListeners(entry);
  entry.loading = true;
  entry.error = false;
  notifyHubEntry(entry);
  startHubListeners(entry);
  if (!entry.loading) return;
  await new Promise<void>((resolve) => {
    entry.pendingWaiters.add(resolve);
  });
}

export function updateNotificationsHubState(
  userId: string,
  nextState: UserNotificationState,
): void {
  writeLocalStateFallback(nextState);
  const entry = notificationHubs.get(userId);
  if (!entry) return;
  entry.state = nextState;
  notifyHubEntry(entry);
}

export function getActiveNotificationHubCountForTests(): number {
  return notificationHubs.size;
}

export function getNotificationsHubSnapshotForTests(userId: string): NotificationsHubSnapshot {
  return notificationHubs.get(userId)?.snapshot ?? EMPTY_HUB_SNAPSHOT;
}

export function resetNotificationsHubForTests(): void {
  for (const entry of notificationHubs.values()) {
    stopHubListeners(entry);
    entry.listeners.clear();
    entry.pendingWaiters.clear();
  }
  notificationHubs.clear();
}

const EMPTY_HUB_SNAPSHOT: NotificationsHubSnapshot = {
  userId: "",
  allActive: mergeNotifications(APP_NOTIFICATIONS, []),
  state: normalizeNotificationState(""),
  loading: false,
  error: false,
  version: 0,
};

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
    title: "Reply from Tinki team",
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
  const fallback = buildFallbackState(userId);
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

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!userId) return () => {};
      const entry = getOrCreateHubEntry(userId);
      entry.listeners.add(onStoreChange);
      return () => {
        entry.listeners.delete(onStoreChange);
        if (entry.refs === 0 && entry.listeners.size === 0) {
          notificationHubs.delete(userId);
        }
      };
    },
    [userId],
  );

  const getSnapshot = useCallback((): NotificationsHubSnapshot => {
    if (!userId) return EMPTY_HUB_SNAPSHOT;
    return getOrCreateHubEntry(userId).snapshot;
  }, [userId]);

  const hubSnapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    return retainNotificationsHub(userId);
  }, [userId]);

  const bundle = useMemo(
    () =>
      hubSnapshot.loading || hubSnapshot.error || !userId
        ? undefined
        : buildBundle(
            hubSnapshot.allActive,
            hubSnapshot.state,
            isEarlySupporter,
            isVerified,
            isNonAdminUser,
          ),
    [
      hubSnapshot.allActive,
      hubSnapshot.error,
      hubSnapshot.loading,
      hubSnapshot.state,
      isEarlySupporter,
      isNonAdminUser,
      isVerified,
      userId,
    ],
  );

  useEffect(() => {
    if (bundle) {
      queryClient.setQueryData<NotificationsBundle>(queryKey, bundle);
    }
  }, [bundle, queryClient, queryKey]);

  const stateMutation = useMutation({
    mutationFn: (nextState: UserNotificationState) => persistUserNotificationState(nextState),
  });

  const refetch = useCallback(() => refreshNotificationsHub(userId), [userId]);

  const markAllSeen = useCallback(() => {
    if (!userId || !bundle || bundle.unreadCount === 0) return;
    const nextState = computeMarkSeenState(bundle.visible, bundle.state);
    updateNotificationsHubState(userId, nextState);
    stateMutation.mutate(nextState);
  }, [bundle, stateMutation, userId]);

  const deleteNotification = useCallback(
    (notificationId: string) => {
      if (!userId || !bundle) return;
      const target = bundle.visible.find((item) => item.id === notificationId);
      const nextState = computeDeleteOneState(
        notificationId,
        target?.createdAtMs ?? 0,
        bundle.state,
      );
      updateNotificationsHubState(userId, nextState);
      stateMutation.mutate(nextState);
    },
    [bundle, stateMutation, userId],
  );

  const deleteAllNotifications = useCallback(() => {
    if (!userId || !bundle || bundle.visible.length === 0) return;
    const nextState = computeDeleteAllState(bundle.allActive, bundle.state);
    updateNotificationsHubState(userId, nextState);
    stateMutation.mutate(nextState);
  }, [bundle, stateMutation, userId]);

  const restoreNotificationState = useCallback(
    (prevState: UserNotificationState) => {
      if (!userId) return;
      updateNotificationsHubState(userId, prevState);
      stateMutation.mutate(prevState);
    },
    [stateMutation, userId],
  );

  return {
    notifications: bundle?.visible ?? [],
    unreadCount: bundle?.unreadCount ?? 0,
    hasUnread: (bundle?.unreadCount ?? 0) > 0,
    currentState: bundle?.state ?? hubSnapshot.state,
    isLoading: Boolean(userId) && hubSnapshot.loading,
    isError: Boolean(userId) && hubSnapshot.error,
    refetch,
    markAllSeen,
    deleteNotification,
    deleteAllNotifications,
    restoreNotificationState,
  };
}
