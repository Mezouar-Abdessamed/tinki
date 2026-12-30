export const FEEDBACK_COLLECTION = "feedbacks";
export const APP_RATINGS_COLLECTION = "app_ratings";
export const FEEDBACK_REPLIES_COLLECTION = "feedback_replies";
export const FEEDBACK_READ_STATES_COLLECTION = "feedback_read_states";
export const FEEDBACK_ADMIN_USERNAME = "abdessamed";
export const FEEDBACK_ADMIN_UID = "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2";
export const FEEDBACK_MESSAGE_MIN = 3;
export const FEEDBACK_MESSAGE_MAX = 600;
export const FEEDBACK_REPLY_MAX = 600;
export const FEEDBACK_EXCERPT_MAX = 160;

export const FEEDBACK_CATEGORIES = ["general", "feature", "bug", "design"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export type FeedbackSortOption = "newest" | "oldest";
export type RatingSortOption = "newest" | "highest" | "lowest";

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  general: "General",
  feature: "Feature idea",
  bug: "Bug report",
  design: "Design",
};

export const FEEDBACK_RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
};

export interface FeedbackRecord {
  id: string;
  userId: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  category: FeedbackCategory;
  message: string;
  createdAtMs: number;
}

export interface AppRatingRecord {
  userId: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
  rating: 1 | 2 | 3 | 4 | 5;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FeedbackReplyRecord {
  id: string;
  feedbackId: string;
  recipientId: string;
  recipientUsername: string;
  senderId: string;
  senderUsername: string;
  feedbackExcerpt: string;
  message: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FeedbackRatingBucket {
  rating: 5 | 4 | 3 | 2 | 1;
  count: number;
  percent: number;
}

export interface FeedbackSummary {
  total: number;
  average: number;
  distribution: FeedbackRatingBucket[];
}

export interface FeedbackReadState {
  userId: string;
  lastSeenAt: number;
}

export function isAdminUid(uid: string | null | undefined): boolean {
  return Boolean(uid && uid.trim() === FEEDBACK_ADMIN_UID);
}

export function isFeedbackAdmin(
  profile: { id?: string | null; uid?: string | null; username?: string | null } | null | undefined,
): boolean {
  if (!profile) return false;
  return isAdminUid(profile.id ?? profile.uid);
}

export function normalizeFeedbackCategory(raw: unknown): FeedbackCategory {
  if (raw === "general" || raw === "feature" || raw === "bug" || raw === "design") {
    return raw;
  }
  return "general";
}

export function normalizeFeedbackRating(raw: unknown): (1 | 2 | 3 | 4 | 5) | null {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return null;
  if (raw < 1 || raw > 5) return null;
  return raw as 1 | 2 | 3 | 4 | 5;
}

function parseTimestampMs(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
  }
  if (raw && typeof raw === "object") {
    const obj = raw as { toMillis?: unknown; seconds?: unknown };
    if (typeof obj.toMillis === "function") {
      const ms = (obj.toMillis as () => number)();
      if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms));
    }
    if (typeof obj.seconds === "number" && Number.isFinite(obj.seconds)) {
      return Math.max(0, Math.floor(obj.seconds * 1000));
    }
  }
  return 0;
}

export function validateFeedbackInput(input: {
  category: string;
  message: string;
}): { ok: true; category: FeedbackCategory; message: string } | { ok: false; error: string } {
  const category = normalizeFeedbackCategory(input.category);
  const trimmed = input.message.trim();
  if (trimmed.length < FEEDBACK_MESSAGE_MIN) {
    return { ok: false, error: "Write at least 3 characters of feedback" };
  }
  if (trimmed.length > FEEDBACK_MESSAGE_MAX) {
    return { ok: false, error: "Feedback must be 600 characters or fewer" };
  }
  return { ok: true, category, message: trimmed };
}

export function docToFeedbackRecord(
  id: string,
  data: Record<string, unknown>,
): FeedbackRecord | null {
  const userId = typeof data["user_id"] === "string" ? data["user_id"].trim() : "";
  const username = typeof data["username"] === "string" ? data["username"].trim() : "";
  const message = typeof data["message"] === "string" ? data["message"].trim() : "";
  if (!id || !userId || !username || !message) return null;

  const displayNameRaw = data["display_name"];
  const displayName =
    typeof displayNameRaw === "string" && displayNameRaw.trim().length > 0
      ? displayNameRaw.trim().slice(0, 80)
      : null;

  const avatarPathRaw = data["avatar_path"];
  const avatarPath =
    typeof avatarPathRaw === "string" && avatarPathRaw.trim().length > 0
      ? avatarPathRaw.trim().slice(0, 256)
      : null;

  return {
    id,
    userId,
    username,
    displayName,
    avatarPath,
    category: normalizeFeedbackCategory(data["category"]),
    message: message.slice(0, FEEDBACK_MESSAGE_MAX),
    createdAtMs: parseTimestampMs(data["created_at"]),
  };
}

export function docToAppRatingRecord(
  id: string,
  data: Record<string, unknown>,
): AppRatingRecord | null {
  const userId = typeof data["user_id"] === "string" ? data["user_id"].trim() : id.trim();
  const username = typeof data["username"] === "string" ? data["username"].trim() : "";
  const rating = normalizeFeedbackRating(data["rating"]);
  if (!userId || !username || !rating) return null;

  const displayNameRaw = data["display_name"];
  const displayName =
    typeof displayNameRaw === "string" && displayNameRaw.trim().length > 0
      ? displayNameRaw.trim().slice(0, 80)
      : null;

  const avatarPathRaw = data["avatar_path"];
  const avatarPath =
    typeof avatarPathRaw === "string" && avatarPathRaw.trim().length > 0
      ? avatarPathRaw.trim().slice(0, 256)
      : null;

  const createdAtMs = parseTimestampMs(data["created_at"]);
  const updatedAtMs = parseTimestampMs(data["updated_at"]) || createdAtMs;

  return {
    userId,
    username,
    displayName,
    avatarPath,
    rating,
    createdAtMs,
    updatedAtMs,
  };
}

export function validateFeedbackReplyInput(
  message: string,
): { ok: true; message: string } | { ok: false; error: string } {
  const trimmed = message.trim();
  if (trimmed.length < 1) {
    return { ok: false, error: "Write a reply first" };
  }
  if (trimmed.length > FEEDBACK_REPLY_MAX) {
    return { ok: false, error: "Reply must be 600 characters or fewer" };
  }
  return { ok: true, message: trimmed };
}

export function makeFeedbackExcerpt(message: string): string {
  const collapsed = message.replace(/\s+/g, " ").trim();
  if (collapsed.length <= FEEDBACK_EXCERPT_MAX) return collapsed;
  return `${collapsed.slice(0, FEEDBACK_EXCERPT_MAX - 1).trimEnd()}…`;
}

export function docToFeedbackReplyRecord(
  id: string,
  data: Record<string, unknown>,
): FeedbackReplyRecord | null {
  const feedbackId = typeof data["feedback_id"] === "string" ? data["feedback_id"].trim() : id;
  const recipientId = typeof data["recipient_id"] === "string" ? data["recipient_id"].trim() : "";
  const recipientUsername =
    typeof data["recipient_username"] === "string" ? data["recipient_username"].trim() : "";
  const senderId = typeof data["sender_id"] === "string" ? data["sender_id"].trim() : "";
  const senderUsername =
    typeof data["sender_username"] === "string" ? data["sender_username"].trim() : "";
  const message = typeof data["message"] === "string" ? data["message"].trim() : "";
  if (!id || !feedbackId || !recipientId || !recipientUsername || !senderId || !message) {
    return null;
  }

  const excerptRaw = data["feedback_excerpt"];
  const feedbackExcerpt =
    typeof excerptRaw === "string" ? excerptRaw.trim().slice(0, FEEDBACK_EXCERPT_MAX) : "";
  const createdAtMs = parseTimestampMs(data["created_at"]);
  const updatedAtMs = parseTimestampMs(data["updated_at"]) || createdAtMs;

  return {
    id,
    feedbackId,
    recipientId,
    recipientUsername,
    senderId,
    senderUsername: senderUsername || FEEDBACK_ADMIN_USERNAME,
    feedbackExcerpt,
    message: message.slice(0, FEEDBACK_REPLY_MAX),
    createdAtMs,
    updatedAtMs,
  };
}

export function computeRatingSummary(items: readonly AppRatingRecord[]): FeedbackSummary {
  const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;

  for (const item of items) {
    counts[item.rating] += 1;
    sum += item.rating;
  }

  const total = items.length;
  const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;
  const starOrder: readonly (5 | 4 | 3 | 2 | 1)[] = [5, 4, 3, 2, 1];
  const distribution: FeedbackRatingBucket[] = starOrder.map((rating) => ({
    rating,
    count: counts[rating],
    percent: total > 0 ? Math.round((counts[rating] / total) * 100) : 0,
  }));

  return { total, average, distribution };
}

export function filterAndSortFeedbacks(
  items: readonly FeedbackRecord[],
  options: {
    category?: FeedbackCategory | "all";
    sort?: FeedbackSortOption;
  } = {},
): FeedbackRecord[] {
  const category = options.category ?? "all";
  const sort = options.sort ?? "newest";

  const filtered = items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    return true;
  });

  return filtered.sort((a, b) => {
    if (sort === "oldest") {
      if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
      return a.id.localeCompare(b.id);
    }
    if (b.createdAtMs !== a.createdAtMs) return b.createdAtMs - a.createdAtMs;
    return a.id.localeCompare(b.id);
  });
}

export function filterAndSortRatings(
  items: readonly AppRatingRecord[],
  options: {
    rating?: (1 | 2 | 3 | 4 | 5) | null;
    sort?: RatingSortOption;
  } = {},
): AppRatingRecord[] {
  const rating = options.rating ?? null;
  const sort = options.sort ?? "newest";

  const filtered = items.filter((item) => {
    if (rating !== null && item.rating !== rating) return false;
    return true;
  });

  return filtered.sort((a, b) => {
    if (sort === "highest") {
      if (b.rating !== a.rating) return b.rating - a.rating;
      return b.updatedAtMs - a.updatedAtMs;
    }
    if (sort === "lowest") {
      if (a.rating !== b.rating) return a.rating - b.rating;
      return b.updatedAtMs - a.updatedAtMs;
    }
    if (b.updatedAtMs !== a.updatedAtMs) return b.updatedAtMs - a.updatedAtMs;
    return a.userId.localeCompare(b.userId);
  });
}

export function formatFeedbackDate(createdAtMs: number, locale = "en"): string {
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

export function feedbackInitials(displayName: string | null | undefined, username: string): string {
  const source = (displayName || username || "?").trim();
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function normalizeFeedbackReadState(
  userId: string,
  raw?: Partial<Record<string, unknown>> | null,
): FeedbackReadState {
  const candidate = raw?.["last_seen_at"] ?? raw?.["lastSeenAt"];
  const lastSeenAt =
    typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0
      ? Math.floor(candidate)
      : 0;
  return { userId, lastSeenAt };
}

export function countNewFeedbacks(
  items: readonly Pick<FeedbackRecord, "createdAtMs">[],
  lastSeenAtMs: number,
): number {
  if (items.length === 0) return 0;
  const cutoff = Number.isFinite(lastSeenAtMs) && lastSeenAtMs > 0 ? Math.floor(lastSeenAtMs) : 0;
  if (cutoff === 0) return items.length;
  let count = 0;
  for (const item of items) {
    if (item.createdAtMs > cutoff) count += 1;
  }
  return count;
}

export function computeFeedbacksSeenAt(
  items: readonly Pick<FeedbackRecord, "createdAtMs">[],
  previousSeenAtMs: number,
  nowMs = Date.now(),
): number {
  let latest =
    Number.isFinite(previousSeenAtMs) && previousSeenAtMs > 0 ? Math.floor(previousSeenAtMs) : 0;
  if (Number.isFinite(nowMs) && nowMs > latest) {
    latest = Math.floor(nowMs);
  }
  for (const item of items) {
    if (Number.isFinite(item.createdAtMs) && item.createdAtMs > latest) {
      latest = Math.floor(item.createdAtMs);
    }
  }
  return latest;
}
