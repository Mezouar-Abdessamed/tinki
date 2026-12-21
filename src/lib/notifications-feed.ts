export type NotificationCategory = "update" | "issue" | "info";

export interface AppNotificationSeed {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  /** ISO-8601 timestamp representing when this notification was published. */
  createdAt: string;
  active?: boolean;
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
];
