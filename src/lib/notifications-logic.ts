import {
  EARLY_SUPPORTER_NOTIFICATION_ID,
  EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO,
} from "./early-supporters";

export type NotificationCategory = "update" | "issue" | "info" | "reply";
export type NotificationAudience = "all" | "early_supporters" | "verified" | "non_admin";

export interface AppNotificationSeed {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  /** ISO-8601 timestamp representing when this notification was published. */
  createdAt: string;
  active?: boolean;
  audience?: NotificationAudience;
}

/**
 * Broadcast notifications pushed with Tinki releases and service notices.
 * Append new announcements here whenever an update or issue notice is pushed.
 */
export const APP_NOTIFICATIONS: readonly AppNotificationSeed[] = [
  {
    id: "tinki-2026-12-21-notification-center",
    title: "Notification Center is live",
    message:
      "Product updates, new features, and important service notices for your Tinki account will appear right here.",
    category: "update",
    createdAt: "2026-12-21T12:00:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-22-images-reset-security",
    title: "Images reset for security",
    message:
      "We deleted all previous profile pictures, cover photos, and backgrounds and updated image protection for your security. You can upload new images now.",
    category: "update",
    createdAt: "2026-12-22T13:22:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-23-stats-reset",
    title: "Stats reset",
    message:
      "We reset all stats to start from zero after fixing bugs in the counting system. New visits and clicks are now being counted cleanly.",
    category: "update",
    createdAt: "2026-12-23T00:38:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-23-country-stats-working",
    title: "Views by country is now working",
    message:
      "The Views by Country chart is now working properly. New visits will appear with their visitor country on your dashboard.",
    category: "update",
    createdAt: "2026-12-23T00:39:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-24-help-chat-live",
    title: "Help chat is now available",
    message:
      "Need help with your account? Click the chat icon in the bottom corner of your dashboard to ask questions about your links, background, QR code, settings, and more.",
    category: "update",
    createdAt: "2026-12-24T10:10:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-26-chatbot-settings",
    title: "Chatbot settings are now available",
    message:
      "Open the help chat and click the settings icon in the header to change your chatbot name and choose from 10 icons. This option now lives only inside Chatbot settings.",
    category: "update",
    createdAt: "2026-12-26T12:30:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-26-accent-colors",
    title: "Customize your accent color",
    message:
      "Go to Settings under Appearance to change the color of buttons and icons in light and dark mode. Choose from 8 colors, including Sky (now the default) and other light tones.",
    category: "update",
    createdAt: "2026-12-26T12:31:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-26-profile-icon-packs",
    title: "New profile icon packs",
    message:
      "Go to Customize profile to pick from 8 themed icon packs (369 icons) that float around your avatar on your public card. Use search and tint colors to match your style.",
    category: "update",
    createdAt: "2026-12-26T19:49:00Z",
    active: true,
  },
  {
    id: EARLY_SUPPORTER_NOTIFICATION_ID,
    title: "Congratulations — you're verified!",
    message:
      "We chose you and gave your profile a verified badge to thank you for your early support. This badge is exclusively for our current community members — thank you for being part of Tinki!",
    category: "update",
    createdAt: EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO,
    active: true,
    audience: "early_supporters",
  },
  {
    id: "tinki-2026-12-27-verified-badge-colors",
    title: "Customize your verified badge color",
    message:
      "Go to Settings under Public page to change the color of your verified badge. Choose from 7 preset colors, pick a custom color, or reset to default anytime.",
    category: "update",
    createdAt: "2026-12-27T15:34:00Z",
    active: true,
    audience: "verified",
  },
  {
    id: "tinki-2026-12-27-feedback-and-ratings",
    title: "Feedback and star ratings are now live",
    message:
      "Open Feedback & Review in the sidebar to give Tinki a star rating (you can edit or remove it anytime) and send written feedback with a confirmation step before it's sent.",
    category: "update",
    createdAt: "2026-12-27T16:24:00Z",
    active: true,
    audience: "non_admin",
  },
  {
    id: "tinki-2026-12-27-feedback-replies-guide",
    title: "How you'll receive replies to your feedback",
    message:
      "When Tinki team replies to your feedback, you'll receive a private notification right here with a quote of your message. Only you can see that reply.",
    category: "info",
    createdAt: "2026-12-27T16:25:00Z",
    active: true,
    audience: "non_admin",
  },
  {
    id: "tinki-2026-12-30-ui-improvements",
    title: "Improved interface for a better experience",
    message:
      "We refined the layout, loading states, and visual polish across Tinki for a smoother, faster, and clearer experience on every screen.",
    category: "update",
    createdAt: "2026-12-30T12:47:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-30-push-notifications",
    title: "Pop-up notifications are now available",
    message:
      "Open the Notifications menu to turn on optional pop-up alerts on your device. On iPhone, add Tinki to your Home Screen first to receive them.",
    category: "update",
    createdAt: "2026-12-30T12:52:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-30-push-notifications-settings",
    title: "Manage pop-up notifications in Settings",
    message:
      "You can now turn pop-up alerts on or off anytime from Settings under Notifications, or directly inside the Notifications menu.",
    category: "update",
    createdAt: "2026-12-30T12:57:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-30-public-page-visibility",
    title: "Pause your public page anytime",
    message:
      "Go to Settings under Public page to temporarily disable your link and QR code for a custom time or until you turn it back on.",
    category: "update",
    createdAt: "2026-12-30T13:24:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-30-public-page-theme-language",
    title: "Language and theme on public pages",
    message:
      "Visitors can now switch between light and dark mode or choose their language directly on every public page, alongside a refreshed footer below the profile card.",
    category: "update",
    createdAt: "2026-12-30T13:57:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-31-sidebar-profile-circle",
    title: "Your profile photo is now in the sidebar",
    message:
      "See your profile picture right next to the Tinki logo in the dashboard sidebar. Tap it anytime to jump straight to Edit Profile.",
    category: "update",
    createdAt: "2026-12-31T22:25:00Z",
    active: true,
  },
  {
    id: "tinki-2026-12-31-dashboard-pages-update",
    title: "Cleaner sidebar and updated account pages",
    message:
      "We reorganized the sidebar into Overview, Your Page, Account, and Feedback with clearer names, moved password and sign-in details to Account & Security, and updated Edit Profile to focus on your avatar, cover, name, and bio. Every page also has improved loading previews.",
    category: "update",
    createdAt: "2026-12-31T22:26:00Z",
    active: true,
  },
];

export const MAX_TRACKED_NOTIFICATION_IDS = 50;

export interface NotificationRecord {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  createdAtMs: number;
  active: boolean;
  source: "app" | "firestore" | "reply";
  audience?: NotificationAudience;
  feedbackExcerpt?: string;
}

export interface NotificationView extends NotificationRecord {
  isUnread: boolean;
}

export interface UserNotificationState {
  userId: string;
  lastSeenAt: number;
  clearedBefore: number;
  seenIds: string[];
  deletedIds: string[];
}

function clampNonNegativeInt(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function sanitizeIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (!trimmed || trimmed.length > 128 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out.slice(-MAX_TRACKED_NOTIFICATION_IDS);
}

export function normalizeCategory(raw: unknown): NotificationCategory {
  return raw === "update" || raw === "issue" || raw === "info" || raw === "reply" ? raw : "info";
}

export function parseTimestampMs(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }
  if (raw && typeof raw === "object") {
    const withToMillis = raw as { toMillis?: unknown; seconds?: unknown };
    if (typeof withToMillis.toMillis === "function") {
      const ms = (withToMillis.toMillis as () => number)();
      if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms));
    }
    if (typeof withToMillis.seconds === "number" && Number.isFinite(withToMillis.seconds)) {
      return Math.max(0, Math.floor(withToMillis.seconds * 1000));
    }
  }
  return 0;
}

export function seedToNotificationRecord(seed: AppNotificationSeed): NotificationRecord | null {
  const id = seed.id.trim();
  const title = seed.title.trim();
  const message = seed.message.trim();
  const createdAtMs = parseTimestampMs(seed.createdAt);
  if (!id || !title || !message || createdAtMs <= 0) return null;
  return {
    id,
    title: title.slice(0, 120),
    message: message.slice(0, 800),
    category: normalizeCategory(seed.category),
    createdAtMs,
    active: seed.active !== false,
    source: "app",
    audience:
      seed.audience === "early_supporters" ||
      seed.audience === "verified" ||
      seed.audience === "non_admin"
        ? seed.audience
        : "all",
  };
}

export function normalizeNotificationState(
  userId: string,
  raw?: Partial<Record<string, unknown>> | null,
): UserNotificationState {
  return {
    userId,
    lastSeenAt: clampNonNegativeInt(raw?.["last_seen_at"] ?? raw?.["lastSeenAt"]),
    clearedBefore: clampNonNegativeInt(raw?.["cleared_before"] ?? raw?.["clearedBefore"]),
    seenIds: sanitizeIdList(raw?.["seen_ids"] ?? raw?.["seenIds"]),
    deletedIds: sanitizeIdList(raw?.["deleted_ids"] ?? raw?.["deletedIds"]),
  };
}

export function mergeNotifications(
  appSeeds: readonly AppNotificationSeed[],
  remoteRecords: readonly NotificationRecord[],
): NotificationRecord[] {
  const byId = new Map<string, NotificationRecord>();

  for (const seed of appSeeds) {
    const rec = seedToNotificationRecord(seed);
    if (rec) byId.set(rec.id, rec);
  }

  for (const remote of remoteRecords) {
    if (!remote.id || !remote.title || !remote.message) continue;
    byId.set(remote.id, remote);
  }

  return [...byId.values()]
    .filter((item) => item.active)
    .sort((a, b) => {
      if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
      return a.id.localeCompare(b.id);
    });
}

export function resolveVisibleNotifications(
  allActive: readonly NotificationRecord[],
  state: UserNotificationState,
  options?: { isEarlySupporter?: boolean; isVerified?: boolean; isNonAdminUser?: boolean },
): NotificationView[] {
  const deletedSet = new Set(state.deletedIds);
  const seenSet = new Set(state.seenIds);
  const allowEarlySupporter = Boolean(options?.isEarlySupporter);
  const allowVerified = Boolean(options?.isVerified ?? options?.isEarlySupporter);
  const allowNonAdmin = Boolean(options?.isNonAdminUser);

  return allActive
    .filter(
      (item) =>
        !deletedSet.has(item.id) &&
        item.createdAtMs > state.clearedBefore &&
        (item.audience !== "early_supporters" || allowEarlySupporter) &&
        (item.audience !== "verified" || allowVerified) &&
        (item.audience !== "non_admin" || allowNonAdmin),
    )
    .map((item) => ({
      ...item,
      isUnread: item.createdAtMs > state.lastSeenAt && !seenSet.has(item.id),
    }));
}

export function countUnreadNotifications(items: readonly NotificationView[]): number {
  let count = 0;
  for (const item of items) {
    if (item.isUnread) count += 1;
  }
  return count;
}

export function formatUnreadBadgeCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "";
  const whole = Math.floor(count);
  if (whole <= 0) return "";
  return whole > 99 ? "99+" : String(whole);
}

export function computeMarkSeenState(
  visibleItems: readonly NotificationRecord[],
  current: UserNotificationState,
): UserNotificationState {
  let maxSeenMs = current.lastSeenAt;
  const mergedSeen = [...current.seenIds];
  const seenSet = new Set(mergedSeen);

  for (const item of visibleItems) {
    if (item.createdAtMs > maxSeenMs) maxSeenMs = item.createdAtMs;
    if (!seenSet.has(item.id)) {
      seenSet.add(item.id);
      mergedSeen.push(item.id);
    }
  }

  return {
    ...current,
    lastSeenAt: maxSeenMs,
    seenIds: mergedSeen.slice(-MAX_TRACKED_NOTIFICATION_IDS),
  };
}

export function computeDeleteOneState(
  notificationId: string,
  createdAtMs: number,
  current: UserNotificationState,
): UserNotificationState {
  const cleanId = notificationId.trim();
  if (!cleanId) return current;

  const deletedSet = new Set(current.deletedIds);
  const nextDeleted = deletedSet.has(cleanId)
    ? current.deletedIds
    : [...current.deletedIds, cleanId].slice(-MAX_TRACKED_NOTIFICATION_IDS);

  const seenSet = new Set(current.seenIds);
  const nextSeen = seenSet.has(cleanId)
    ? current.seenIds
    : [...current.seenIds, cleanId].slice(-MAX_TRACKED_NOTIFICATION_IDS);

  return {
    ...current,
    lastSeenAt: Math.max(current.lastSeenAt, createdAtMs),
    deletedIds: nextDeleted,
    seenIds: nextSeen,
  };
}

export function computeDeleteAllState(
  allActiveOrVisible: readonly NotificationRecord[],
  current: UserNotificationState,
): UserNotificationState {
  let latestMs = current.clearedBefore;
  for (const item of allActiveOrVisible) {
    if (item.createdAtMs > latestMs) latestMs = item.createdAtMs;
  }

  return {
    ...current,
    clearedBefore: latestMs,
    lastSeenAt: Math.max(current.lastSeenAt, latestMs),
    deletedIds: [],
  };
}

export function formatNotificationDateLabel(createdAtMs: number, locale = "en"): string {
  if (!Number.isFinite(createdAtMs) || createdAtMs <= 0) return "";
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(createdAtMs));
  } catch {
    return new Date(createdAtMs).toISOString().slice(0, 10);
  }
}

export function categoryLabel(category: NotificationCategory): string {
  if (category === "update") return "Update";
  if (category === "issue") return "Service notice";
  if (category === "reply") return "Reply";
  return "Notice";
}
