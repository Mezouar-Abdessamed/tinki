export const DEFAULT_PUBLIC_APP_ORIGIN = "https://tinki-my.ai.studio";

export function profileDecorationQueryKey(userId: string | null | undefined) {
  return ["profile-decoration", userId ?? ""] as const;
}

export function verifiedBadgeColorQueryKey(userId: string | null | undefined) {
  return ["verified-badge-color", userId ?? ""] as const;
}

export function publicPageStatusQueryKey(userId: string | null | undefined) {
  return ["public-page-status", userId ?? ""] as const;
}
