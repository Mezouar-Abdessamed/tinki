import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "vitest";

import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import { FR } from "../src/lib/i18n-fr";
import {
  APP_NOTIFICATIONS,
  computeDeleteAllState,
  computeDeleteOneState,
  computeMarkSeenState,
  countUnreadNotifications,
  formatUnreadBadgeCount,
  mergeNotifications,
  normalizeNotificationState,
  resolveVisibleNotifications,
  type AppNotificationSeed,
  type NotificationRecord,
} from "../src/lib/notifications-logic";

const SEEDS: AppNotificationSeed[] = [
  {
    id: "n-1",
    title: "New themes released",
    message: "Fresh background gradients are available in Customize profile.",
    category: "update",
    createdAt: "2026-12-20T10:00:00Z",
  },
  {
    id: "n-2",
    title: "Upload notice",
    message: "Image uploads were briefly slower earlier today and are now back to normal.",
    category: "issue",
    createdAt: "2026-12-21T08:00:00Z",
  },
];

describe("Notification Center pure state & Firestore rules invariants", () => {
  it("shows unread dot initially, clears it when seen, and re-shows it for newer notifications", () => {
    const all = mergeNotifications(SEEDS, []);
    assert.equal(all.length, 2);
    assert.equal(all[0]?.id, "n-2");

    const initial = normalizeNotificationState("user-1");
    const visibleInitial = resolveVisibleNotifications(all, initial);
    assert.equal(visibleInitial.length, 2);
    assert.equal(countUnreadNotifications(visibleInitial), 2);

    const seenState = computeMarkSeenState(visibleInitial, initial);
    const visibleAfterSeen = resolveVisibleNotifications(all, seenState);
    assert.equal(visibleAfterSeen.length, 2);
    assert.equal(countUnreadNotifications(visibleAfterSeen), 0);

    // Push a newer announcement (e.g. outage or release)
    const remoteUpdate: NotificationRecord = {
      id: "n-3",
      title: "Scheduled maintenance complete",
      message: "All links and analytics are operating normally.",
      category: "update",
      createdAtMs: Date.parse("2026-12-21T12:30:00Z"),
      active: true,
      source: "firestore",
    };
    const mergedWithNew = mergeNotifications(SEEDS, [remoteUpdate]);
    const visibleWithNew = resolveVisibleNotifications(mergedWithNew, seenState);
    assert.equal(visibleWithNew.length, 3);
    assert.equal(countUnreadNotifications(visibleWithNew), 1);
    assert.equal(visibleWithNew[0]?.id, "n-3");
    assert.equal(visibleWithNew[0]?.isUnread, true);
  });

  it("supports deleting a single notification and Delete all while preserving future notifications", () => {
    const all = mergeNotifications(SEEDS, []);
    const initial = normalizeNotificationState("user-1");

    const afterDeleteOne = computeDeleteOneState("n-2", all[0]!.createdAtMs, initial);
    const visibleAfterOne = resolveVisibleNotifications(all, afterDeleteOne);
    assert.equal(visibleAfterOne.length, 1);
    assert.equal(visibleAfterOne[0]?.id, "n-1");

    const afterDeleteAll = computeDeleteAllState(all, afterDeleteOne);
    const visibleAfterAll = resolveVisibleNotifications(all, afterDeleteAll);
    assert.equal(visibleAfterAll.length, 0);
    assert.equal(countUnreadNotifications(visibleAfterAll), 0);
    assert.equal(afterDeleteAll.deletedIds.length, 0);

    // A future notification pushed after Delete all must appear unread with red dot
    const futureSeed: AppNotificationSeed = {
      id: "n-4",
      title: "Important service notice",
      message: "We fixed the Safari QR preview flicker.",
      category: "issue",
      createdAt: "2026-12-22T09:00:00Z",
    };
    const mergedFuture = mergeNotifications([...SEEDS, futureSeed], []);
    const visibleFuture = resolveVisibleNotifications(mergedFuture, afterDeleteAll);
    assert.equal(visibleFuture.length, 1);
    assert.equal(visibleFuture[0]?.id, "n-4");
    assert.equal(countUnreadNotifications(visibleFuture), 1);
  });

  it("caps tracked IDs to 50 to match Firestore security rule bounds", () => {
    let state = normalizeNotificationState("user-1");
    for (let i = 1; i <= 65; i += 1) {
      state = computeDeleteOneState(`item-${i}`, i * 1000, state);
    }
    assert.equal(state.deletedIds.length, 50);
    assert.equal(state.seenIds.length, 50);
    assert.equal(state.deletedIds[0], "item-16");
    assert.equal(state.deletedIds[49], "item-65");
  });

  it("keeps notification UI outside the sidebar navigation list and enforces owner-only rules", () => {
    const sidebarSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/dashboard/DashboardSidebar.tsx"),
      "utf8",
    );
    assert.ok(!sidebarSource.includes("/dashboard/notifications"));

    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    assert.match(
      rules,
      /match \/notification_states\/\{userId\}[\s\S]*allow get:\s*if isValidId\(userId\) && isOwner\(userId\);/,
    );
    assert.match(rules, /match \/notification_states\/\{userId\}[\s\S]*allow list:\s*if false;/);
    assert.match(
      rules,
      /match \/notifications\/\{notificationId\}[\s\S]*allow create:\s*if isFeedbackAdmin\(\)[\s\S]*allow update, delete:\s*if false;/,
    );
  });

  it("formats unread badge counts cleanly and caps values above 99", () => {
    assert.equal(formatUnreadBadgeCount(0), "");
    assert.equal(formatUnreadBadgeCount(-3), "");
    assert.equal(formatUnreadBadgeCount(Number.NaN), "");
    assert.equal(formatUnreadBadgeCount(1), "1");
    assert.equal(formatUnreadBadgeCount(2), "2");
    assert.equal(formatUnreadBadgeCount(99), "99");
    assert.equal(formatUnreadBadgeCount(100), "99+");
    assert.equal(formatUnreadBadgeCount(142.8), "99+");
  });

  it("publishes recent feature announcements to all users with translations", () => {
    const merged = mergeNotifications(APP_NOTIFICATIONS, []);
    const publicOnly = merged.filter((item) => item.audience === "all");
    const expectedPublicIds = [
      "tinki-2026-12-31-dashboard-pages-update",
      "tinki-2026-12-31-sidebar-profile-circle",
      "tinki-2026-12-30-public-page-theme-language",
      "tinki-2026-12-30-public-page-visibility",
      "tinki-2026-12-30-push-notifications-settings",
      "tinki-2026-12-30-push-notifications",
      "tinki-2026-12-30-ui-improvements",
      "tinki-2026-12-26-profile-icon-packs",
      "tinki-2026-12-26-accent-colors",
      "tinki-2026-12-26-chatbot-settings",
      "tinki-2026-12-24-help-chat-live",
    ];
    for (let i = 0; i < expectedPublicIds.length; i += 1) {
      const item = publicOnly[i];
      assert.equal(item?.id, expectedPublicIds[i]);
      assert.equal(item?.active, true);
      const title = item?.title ?? "";
      const message = item?.message ?? "";
      assert.ok(title.length > 0 && message.length > 0);
      for (const dict of [FR, ES, DE, AR]) {
        assert.ok((dict[title]?.trim().length ?? 0) > 0, `Missing translation for "${title}"`);
        assert.ok((dict[message]?.trim().length ?? 0) > 0, `Missing translation for "${message}"`);
      }
    }

    const emptyState = normalizeNotificationState("user-1");
    const hiddenForNew = resolveVisibleNotifications(merged, emptyState);
    assert.ok(
      !hiddenForNew.some((item) => item.id === "tinki-2026-12-26-early-supporter-verified"),
    );
    assert.ok(!hiddenForNew.some((item) => item.id === "tinki-2026-12-27-verified-badge-colors"));

    const hiddenExplicitly = resolveVisibleNotifications(merged, emptyState, {
      isEarlySupporter: false,
      isVerified: false,
    });
    assert.ok(
      !hiddenExplicitly.some((item) => item.id === "tinki-2026-12-26-early-supporter-verified"),
    );
    assert.ok(
      !hiddenExplicitly.some((item) => item.id === "tinki-2026-12-27-verified-badge-colors"),
    );

    const shownForCurrent = resolveVisibleNotifications(merged, emptyState, {
      isEarlySupporter: true,
      isVerified: true,
    });
    const congrats = shownForCurrent.find(
      (item) => item.id === "tinki-2026-12-26-early-supporter-verified",
    );
    assert.ok(congrats, "Early supporters must receive the congratulations notification");
    for (const dict of [FR, ES, DE, AR]) {
      assert.ok(
        (dict[congrats.title]?.trim().length ?? 0) > 0,
        `Missing translation for "${congrats.title}"`,
      );
      assert.ok(
        (dict[congrats.message]?.trim().length ?? 0) > 0,
        `Missing translation for "${congrats.message}"`,
      );
    }

    const shownForVerifiedOnly = resolveVisibleNotifications(merged, emptyState, {
      isEarlySupporter: false,
      isVerified: true,
    });
    assert.ok(
      !shownForVerifiedOnly.some((item) => item.id === "tinki-2026-12-26-early-supporter-verified"),
    );
    const badgeColorNotice = shownForVerifiedOnly.find(
      (item) => item.id === "tinki-2026-12-27-verified-badge-colors",
    );
    assert.ok(badgeColorNotice, "Verified users must receive the badge color update notification");
    assert.equal(shownForCurrent[0]?.id, "tinki-2026-12-31-dashboard-pages-update");
    assert.equal(shownForCurrent[1]?.id, "tinki-2026-12-31-sidebar-profile-circle");
    assert.equal(shownForCurrent[2]?.id, "tinki-2026-12-30-public-page-theme-language");
    assert.equal(shownForCurrent[3]?.id, "tinki-2026-12-30-public-page-visibility");
    assert.equal(shownForCurrent[4]?.id, "tinki-2026-12-30-push-notifications-settings");
    assert.equal(shownForCurrent[5]?.id, "tinki-2026-12-30-push-notifications");
    assert.equal(shownForCurrent[6]?.id, "tinki-2026-12-30-ui-improvements");
    assert.equal(shownForCurrent[7]?.id, "tinki-2026-12-27-verified-badge-colors");
    for (const dict of [FR, ES, DE, AR]) {
      assert.ok(
        (dict[badgeColorNotice.title]?.trim().length ?? 0) > 0,
        `Missing translation for "${badgeColorNotice.title}"`,
      );
      assert.ok(
        (dict[badgeColorNotice.message]?.trim().length ?? 0) > 0,
        `Missing translation for "${badgeColorNotice.message}"`,
      );
    }

    const nonAdminIds = [
      "tinki-2026-12-27-feedback-replies-guide",
      "tinki-2026-12-27-feedback-and-ratings",
    ];
    for (const id of nonAdminIds) {
      assert.ok(
        !hiddenForNew.some((item) => item.id === id),
        "non_admin notification must stay hidden while profile state is unknown/admin",
      );
    }

    const shownForRegularUser = resolveVisibleNotifications(merged, emptyState, {
      isEarlySupporter: false,
      isVerified: false,
      isNonAdminUser: true,
    });
    assert.equal(shownForRegularUser[0]?.id, "tinki-2026-12-31-dashboard-pages-update");
    assert.equal(shownForRegularUser[1]?.id, "tinki-2026-12-31-sidebar-profile-circle");
    assert.equal(shownForRegularUser[2]?.id, "tinki-2026-12-30-public-page-theme-language");
    assert.equal(shownForRegularUser[3]?.id, "tinki-2026-12-30-public-page-visibility");
    assert.equal(shownForRegularUser[4]?.id, "tinki-2026-12-30-push-notifications-settings");
    assert.equal(shownForRegularUser[5]?.id, "tinki-2026-12-30-push-notifications");
    assert.equal(shownForRegularUser[6]?.id, "tinki-2026-12-30-ui-improvements");
    assert.equal(shownForRegularUser[7]?.id, "tinki-2026-12-27-feedback-replies-guide");
    assert.equal(shownForRegularUser[8]?.id, "tinki-2026-12-27-feedback-and-ratings");
    for (const id of nonAdminIds) {
      const item = shownForRegularUser.find((n) => n.id === id);
      assert.ok(item, `Regular users must see "${id}"`);
      for (const dict of [FR, ES, DE, AR]) {
        assert.ok(
          (dict[item.title]?.trim().length ?? 0) > 0,
          `Missing translation for "${item.title}"`,
        );
        assert.ok(
          (dict[item.message]?.trim().length ?? 0) > 0,
          `Missing translation for "${item.message}"`,
        );
      }
    }

    const hiddenForAdmin = resolveVisibleNotifications(merged, emptyState, {
      isEarlySupporter: true,
      isVerified: true,
      isNonAdminUser: false,
    });
    for (const id of nonAdminIds) {
      assert.ok(!hiddenForAdmin.some((item) => item.id === id), `@abdessamed must not see "${id}"`);
    }
  });
});
