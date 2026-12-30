import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  APP_RATINGS_COLLECTION,
  computeFeedbacksSeenAt,
  computeRatingSummary,
  countNewFeedbacks,
  docToAppRatingRecord,
  docToFeedbackRecord,
  docToFeedbackReplyRecord,
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_COLLECTION,
  FEEDBACK_EXCERPT_MAX,
  FEEDBACK_RATING_LABELS,
  FEEDBACK_READ_STATES_COLLECTION,
  FEEDBACK_REPLIES_COLLECTION,
  feedbackInitials,
  filterAndSortFeedbacks,
  filterAndSortRatings,
  isFeedbackAdmin,
  makeFeedbackExcerpt,
  normalizeFeedbackRating,
  normalizeFeedbackReadState,
  validateFeedbackInput,
  validateFeedbackReplyInput,
  type AppRatingRecord,
  type FeedbackRecord,
} from "../src/lib/feedbacks-logic";
import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import { FR } from "../src/lib/i18n-fr";

const SAMPLE_FEEDBACKS: FeedbackRecord[] = [
  {
    id: "f-1",
    userId: "u-1",
    username: "alice",
    displayName: "Alice Martin",
    avatarPath: "u-1/a.webp",
    category: "feature",
    message: "Love the new icon packs!",
    createdAtMs: 3000,
  },
  {
    id: "f-2",
    userId: "u-2",
    username: "bob",
    displayName: null,
    avatarPath: null,
    category: "design",
    message: "Clean UI overall.",
    createdAtMs: 2000,
  },
  {
    id: "f-3",
    userId: "u-3",
    username: "carol",
    displayName: "Carol Diaz",
    avatarPath: "u-3/c.webp",
    category: "bug",
    message: "Mobile drawer felt slow once.",
    createdAtMs: 4000,
  },
];

const SAMPLE_RATINGS: AppRatingRecord[] = [
  {
    userId: "u-1",
    username: "alice",
    displayName: "Alice Martin",
    avatarPath: "u-1/a.webp",
    rating: 5,
    createdAtMs: 1000,
    updatedAtMs: 3000,
  },
  {
    userId: "u-2",
    username: "bob",
    displayName: null,
    avatarPath: null,
    rating: 4,
    createdAtMs: 2000,
    updatedAtMs: 2000,
  },
  {
    userId: "u-3",
    username: "carol",
    displayName: "Carol Diaz",
    avatarPath: "u-3/c.webp",
    rating: 2,
    createdAtMs: 1500,
    updatedAtMs: 4000,
  },
];

describe("separated app rating and feedback logic", () => {
  it("recognizes only the admin UID as feedback admin", () => {
    expect(isFeedbackAdmin({ id: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2" })).toBe(true);
    expect(isFeedbackAdmin({ uid: "0mEQDfkiBqZlbV2TPXL0pBhR6ZQ2" })).toBe(true);
    expect(isFeedbackAdmin({ id: "other-uid", username: "abdessamed" })).toBe(false);
    expect(isFeedbackAdmin({ username: "abdessamed" })).toBe(false);
    expect(isFeedbackAdmin({ username: "otheruser" })).toBe(false);
    expect(isFeedbackAdmin(null)).toBe(false);
    expect(isFeedbackAdmin(undefined)).toBe(false);
  });

  it("validates written feedback without requiring any star rating", () => {
    expect(validateFeedbackInput({ category: "general", message: "hi" })).toEqual({
      ok: false,
      error: "Write at least 3 characters of feedback",
    });
    expect(validateFeedbackInput({ category: "general", message: "a".repeat(601) })).toEqual({
      ok: false,
      error: "Feedback must be 600 characters or fewer",
    });
    expect(validateFeedbackInput({ category: "feature", message: "  Nice!  " })).toEqual({
      ok: true,
      category: "feature",
      message: "Nice!",
    });
  });

  it("normalizes app rating values to integer 1..5 only", () => {
    expect(normalizeFeedbackRating(1)).toBe(1);
    expect(normalizeFeedbackRating(5)).toBe(5);
    expect(normalizeFeedbackRating(0)).toBeNull();
    expect(normalizeFeedbackRating(6)).toBeNull();
    expect(normalizeFeedbackRating(4.5)).toBeNull();
    expect(normalizeFeedbackRating("5")).toBeNull();
  });

  it("computes average and 5-to-1 distribution from app_ratings only", () => {
    const summary = computeRatingSummary(SAMPLE_RATINGS);
    expect(summary.total).toBe(3);
    expect(summary.average).toBe(3.7);
    expect(summary.distribution.map((b) => [b.rating, b.count])).toEqual([
      [5, 1],
      [4, 1],
      [3, 0],
      [2, 1],
      [1, 0],
    ]);
    expect(computeRatingSummary([]).total).toBe(0);
    expect(computeRatingSummary([]).average).toBe(0);
  });

  it("filters and sorts ratings and feedbacks independently", () => {
    expect(filterAndSortFeedbacks(SAMPLE_FEEDBACKS, { sort: "newest" }).map((i) => i.id)).toEqual([
      "f-3",
      "f-1",
      "f-2",
    ]);
    expect(filterAndSortFeedbacks(SAMPLE_FEEDBACKS, { sort: "oldest" }).map((i) => i.id)).toEqual([
      "f-2",
      "f-1",
      "f-3",
    ]);
    expect(
      filterAndSortFeedbacks(SAMPLE_FEEDBACKS, { category: "feature" }).map((i) => i.id),
    ).toEqual(["f-1"]);

    expect(filterAndSortRatings(SAMPLE_RATINGS, { sort: "newest" }).map((i) => i.userId)).toEqual([
      "u-3",
      "u-1",
      "u-2",
    ]);
    expect(filterAndSortRatings(SAMPLE_RATINGS, { sort: "highest" }).map((i) => i.userId)).toEqual([
      "u-1",
      "u-2",
      "u-3",
    ]);
    expect(filterAndSortRatings(SAMPLE_RATINGS, { sort: "lowest" }).map((i) => i.userId)).toEqual([
      "u-3",
      "u-2",
      "u-1",
    ]);
    expect(filterAndSortRatings(SAMPLE_RATINGS, { rating: 2 }).map((i) => i.userId)).toEqual([
      "u-3",
    ]);
  });

  it("parses feedback docs without requiring rating and parses app_ratings docs strictly", () => {
    const fb = docToFeedbackRecord("abc", {
      user_id: "u1",
      username: "mina",
      display_name: "Mina Ali",
      avatar_path: "u1/pfp.webp",
      category: "design",
      message: "Looks awesome!",
      created_at: "2026-12-27T12:00:00Z",
    });
    expect(fb?.username).toBe("mina");
    expect("rating" in (fb ?? {})).toBe(false);

    const rating = docToAppRatingRecord("u1", {
      user_id: "u1",
      username: "mina",
      display_name: "Mina Ali",
      avatar_path: "u1/pfp.webp",
      rating: 5,
      created_at: "2026-12-27T12:00:00Z",
      updated_at: "2026-12-27T13:00:00Z",
    });
    expect(rating?.rating).toBe(5);
    expect(rating?.updatedAtMs).toBeGreaterThan(rating?.createdAtMs ?? 0);
    expect(docToAppRatingRecord("bad", { username: "mina", rating: 9 })).toBeNull();
    expect(feedbackInitials("Alice Martin", "alice")).toBe("AM");
    expect(feedbackInitials(null, "bob")).toBe("B");
  });
});

describe("separated app rating & feedback translations, rules, and gating", () => {
  const keys = [
    "Rate Tinki",
    "App ratings",
    "Written feedback",
    "Show raters",
    "Hide raters",
    "Feedback",
    "Feedbacks",
    "Send feedback",
    "Send another",
    "Thanks for your feedback!",
    "No feedbacks yet",
    "No ratings yet",
    "Newest",
    "Oldest",
    "Highest rated",
    "Lowest rated",
    "Clear filters",
    "Remove rating",
    "Removing…",
    "Your rating was removed",
    "Couldn't remove your rating",
    "Send this feedback?",
    "Review your message before sending it to the Tinki team.",
    "Confirm & send",
    "Reply",
    "Reply from",
    "Reply from Tinki team",
    "Tinki team",
    "Reply to",
    "Your reply",
    "Edit reply",
    "Delete reply",
    "Send reply",
    "Update reply",
    "Write a reply first",
    "Reply must be 600 characters or fewer",
    "Write a reply (only this user will see it as a notification)…",
    "Reply sent",
    "Couldn't send reply",
    "Reply deleted",
    "Couldn't delete reply",
    "Feedback & Review",
    "Share your rating and written feedback with the Tinki team.",
    "App rating",
    "Open Feedbacks",
    "Each user can leave one editable star rating from Feedback & Review.",
    "When users submit feedback from Feedback & Review, their messages will show up here.",
    ...FEEDBACK_CATEGORIES.map((c) => FEEDBACK_CATEGORY_LABELS[c]),
    ...Object.values(FEEDBACK_RATING_LABELS),
  ];

  for (const [lang, dict] of [
    ["ar", AR],
    ["fr", FR],
    ["es", ES],
    ["de", DE],
  ] as const) {
    it(`covers all rating and feedback keys in ${lang}`, () => {
      for (const key of keys) {
        expect(dict[key], `missing ${lang} translation for "${key}"`).toBeTruthy();
      }
    });
  }

  it("validates, excerpts, and parses private feedback replies", () => {
    expect(validateFeedbackReplyInput("   ").ok).toBe(false);
    expect(validateFeedbackReplyInput("a".repeat(601)).ok).toBe(false);
    expect(validateFeedbackReplyInput("  Thanks! Fixed now.  ")).toEqual({
      ok: true,
      message: "Thanks! Fixed now.",
    });

    const longMsg = "hello   world\n".repeat(30);
    const excerpt = makeFeedbackExcerpt(longMsg);
    expect(excerpt.length).toBeLessThanOrEqual(FEEDBACK_EXCERPT_MAX);
    expect(excerpt.endsWith("…")).toBe(true);

    const parsed = docToFeedbackReplyRecord("fb-1", {
      feedback_id: "fb-1",
      recipient_id: "user-42",
      recipient_username: "amina",
      sender_id: "admin-1",
      sender_username: "abdessamed",
      feedback_excerpt: "Great app!",
      message: "Thank you so much!",
      created_at: "2026-12-27T12:00:00Z",
      updated_at: "2026-12-27T12:05:00Z",
    });
    expect(parsed?.recipientId).toBe("user-42");
    expect(parsed?.senderUsername).toBe("abdessamed");
    expect(parsed?.message).toBe("Thank you so much!");
    expect(docToFeedbackReplyRecord("bad", { message: "hi" })).toBeNull();
  });

  it("enforces single editable rating per user keyed by UID and rating-free feedbacks", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    expect(rules).toContain("function isValidAppRating(data, userId)");
    expect(rules).toContain(`match /${APP_RATINGS_COLLECTION}/{userId}`);
    expect(rules).toContain(`match /${FEEDBACK_COLLECTION}/{feedbackId}`);
    expect(rules).toContain(`match /${FEEDBACK_REPLIES_COLLECTION}/{feedbackId}`);
    expect(rules).toContain("function isValidFeedbackReply(data, feedbackId)");
    expect(rules).toMatch(
      /match \/app_ratings\/\{userId\}[\s\S]*allow update: if isVerifiedUser\(\)[\s\S]*incoming\(\)\.created_at == existing\(\)\.created_at/,
    );
    expect(rules).toMatch(
      /match \/app_ratings\/\{userId\}[\s\S]*allow delete:[\s\S]*isOwner\(userId\)/,
    );
    expect(rules).toMatch(
      /match \/feedback_replies\/\{feedbackId\}[\s\S]*allow list: if isFeedbackAdmin\(\)[\s\S]*resource\.data\.recipient_id == request\.auth\.uid/,
    );
    expect(rules).toMatch(
      /match \/feedback_replies\/\{feedbackId\}[\s\S]*allow create:[\s\S]*isFeedbackAdmin\(\)[\s\S]*incoming\(\)\.recipient_id == get\(/,
    );
    expect(rules).toMatch(/function isValidFeedback\(data, feedbackId\)[\s\S]*?return[\s\S]*?\}/);
    const feedbackFn =
      rules.match(/function isValidFeedback\(data, feedbackId\) \{[\s\S]*?\n {4}\}/)?.[0] ?? "";
    expect(feedbackFn).not.toContain("'rating'");

    const blueprint = JSON.parse(
      readFileSync(resolve(process.cwd(), "firebase-blueprint.json"), "utf8"),
    ) as { entities: Record<string, { required?: string[] }>; firestore: Record<string, unknown> };
    expect(blueprint.entities["AppRating"]).toBeDefined();
    expect(blueprint.entities["FeedbackReply"]).toBeDefined();
    expect(blueprint.firestore[`/${APP_RATINGS_COLLECTION}/{userId}`]).toBeDefined();
    expect(blueprint.firestore[`/${FEEDBACK_REPLIES_COLLECTION}/{feedbackId}`]).toBeDefined();
    expect(blueprint.entities["Feedback"]?.required).not.toContain("rating");
  });

  it("serves AppRatingCard and FeedbackSettingsSection from /dashboard/feedback instead of Settings", () => {
    const settings = readFileSync(
      resolve(process.cwd(), "src/routes/dashboard.settings.tsx"),
      "utf8",
    );
    expect(settings).not.toContain("<AppRatingCard");
    expect(settings).not.toContain("<FeedbackSettingsSection");

    const feedbackPage = readFileSync(
      resolve(process.cwd(), "src/routes/dashboard.feedback.tsx"),
      "utf8",
    );
    expect(feedbackPage).toContain("<AppRatingCard");
    expect(feedbackPage).toContain("<FeedbackSettingsSection");
    expect(feedbackPage).toContain("isFeedbackAdmin(profile)");

    const sidebar = readFileSync(
      resolve(process.cwd(), "src/components/dashboard/DashboardSidebar.tsx"),
      "utf8",
    );
    expect(sidebar).toContain('"/dashboard/feedback"');
    expect(sidebar).toContain('"/dashboard/feedbacks"');

    const feedbacksApi = readFileSync(resolve(process.cwd(), "src/lib/feedbacks.ts"), "utf8");
    expect(feedbacksApi).toContain("export async function deleteMyAppRating");
    expect(feedbacksApi).toContain("export async function saveFeedbackReply");
    expect(feedbacksApi).toContain("export async function deleteFeedbackReply");

    const notificationsApi = readFileSync(
      resolve(process.cwd(), "src/lib/notifications.ts"),
      "utf8",
    );
    expect(notificationsApi).toContain('where("recipient_id", "==", userId)');
    expect(notificationsApi).toContain("FEEDBACK_REPLIES_COLLECTION");
    expect(notificationsApi).toContain('title: "Reply from Tinki team"');
    expect(notificationsApi).not.toContain("Reply from @${rec.senderUsername}");

    const notificationCenter = readFileSync(
      resolve(process.cwd(), "src/components/dashboard/NotificationCenter.tsx"),
      "utf8",
    );
    expect(notificationCenter).toContain('t("Reply from Tinki team")');

    const ratingCard = readFileSync(
      resolve(process.cwd(), "src/components/dashboard/AppRatingCard.tsx"),
      "utf8",
    );
    expect(ratingCard).toContain("app-rating-remove-btn");
    expect(ratingCard).toContain("deleteMyAppRating");

    const feedbackForm = readFileSync(
      resolve(process.cwd(), "src/components/dashboard/FeedbackSettingsSection.tsx"),
      "utf8",
    );
    expect(feedbackForm).not.toContain("Star");
    expect(feedbackForm).toContain("feedback-confirm-dialog");
    expect(feedbackForm).toContain("feedback-confirm-cancel-btn");
    expect(feedbackForm).toContain("feedback-confirm-send-btn");

    const feedbacksPage = readFileSync(
      resolve(process.cwd(), "src/routes/dashboard.feedbacks.tsx"),
      "utf8",
    );
    expect(feedbacksPage).toContain("feedback-reply-btn-");
    expect(feedbacksPage).toContain("feedback-reply-send-btn-");
    expect(feedbacksPage).toContain("markFeedbacksSeen");
    expect(sidebar).toContain("sidebar-feedbacks-new-badge");
    expect(sidebar).toContain("useAdminFeedbackBadge");
  });

  it("counts new feedbacks strictly after the read watermark and secures feedback_read_states", () => {
    expect(normalizeFeedbackReadState("admin-1", null)).toEqual({
      userId: "admin-1",
      lastSeenAt: 0,
    });
    expect(normalizeFeedbackReadState("admin-1", { last_seen_at: 2500.9 })).toEqual({
      userId: "admin-1",
      lastSeenAt: 2500,
    });
    expect(normalizeFeedbackReadState("admin-1", { last_seen_at: -50 })).toEqual({
      userId: "admin-1",
      lastSeenAt: 0,
    });

    expect(countNewFeedbacks([], 0)).toBe(0);
    expect(countNewFeedbacks(SAMPLE_FEEDBACKS, 0)).toBe(3);
    expect(countNewFeedbacks(SAMPLE_FEEDBACKS, 2000)).toBe(2);
    expect(countNewFeedbacks(SAMPLE_FEEDBACKS, 3000)).toBe(1);
    expect(countNewFeedbacks(SAMPLE_FEEDBACKS, 4000)).toBe(0);

    expect(computeFeedbacksSeenAt(SAMPLE_FEEDBACKS, 1000, 3500)).toBe(4000);
    expect(computeFeedbacksSeenAt(SAMPLE_FEEDBACKS, 5000, 3500)).toBe(5000);
    expect(computeFeedbacksSeenAt([], 1000, 6000)).toBe(6000);

    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    expect(rules).toContain("function isValidFeedbackReadState(data, userId)");
    expect(rules).toContain(`match /${FEEDBACK_READ_STATES_COLLECTION}/{userId}`);
    expect(rules).toMatch(
      /match \/feedback_read_states\/\{userId\}[\s\S]*allow get: if isValidId\(userId\) && isOwner\(userId\);/,
    );
    expect(rules).toMatch(
      /match \/feedback_read_states\/\{userId\}[\s\S]*allow create:[\s\S]*isFeedbackAdmin\(\)/,
    );

    const blueprint = JSON.parse(
      readFileSync(resolve(process.cwd(), "firebase-blueprint.json"), "utf8"),
    ) as { entities: Record<string, unknown>; firestore: Record<string, unknown> };
    expect(blueprint.entities["FeedbackReadState"]).toBeDefined();
    expect(blueprint.firestore[`/${FEEDBACK_READ_STATES_COLLECTION}/{userId}`]).toBeDefined();
  });
});
