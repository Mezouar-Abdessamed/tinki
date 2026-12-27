/**
 * Immutable snapshot cutoff (2026-12-26T20:00:00Z) marking the moment the
 * founding-community verified badge grant was issued. Because `profiles.created_at`
 * is server-stamped (`request.time`) and locked against updates in
 * `firestore.rules`, every profile created strictly before this timestamp is
 * guaranteed to be an existing user, while new signups after this moment
 * receive neither the badge nor the congratulations notice.
 */
export const EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO = "2026-12-26T20:00:00Z";
export const EARLY_SUPPORTER_VERIFIED_CUTOFF_MS = Date.parse(EARLY_SUPPORTER_VERIFIED_CUTOFF_ISO);

export const EARLY_SUPPORTER_NOTIFICATION_ID = "tinki-2026-12-26-early-supporter-verified";

export function parseProfileCreatedAtMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  if (value && typeof value === "object") {
    const withTimestamp = value as { toMillis?: unknown; toDate?: unknown; seconds?: unknown };
    if (typeof withTimestamp.toMillis === "function") {
      const ms = (withTimestamp.toMillis as () => number)();
      if (Number.isFinite(ms) && ms > 0) return Math.floor(ms);
    }
    if (typeof withTimestamp.toDate === "function") {
      const date = (withTimestamp.toDate as () => Date)();
      const ms = date instanceof Date ? date.getTime() : Number.NaN;
      if (Number.isFinite(ms) && ms > 0) return Math.floor(ms);
    }
    if (typeof withTimestamp.seconds === "number" && Number.isFinite(withTimestamp.seconds)) {
      const ms = Math.floor(withTimestamp.seconds * 1000);
      if (ms > 0) return ms;
    }
  }
  return null;
}

export function isEarlySupporterProfile(createdAt: unknown): boolean {
  const createdMs = parseProfileCreatedAtMs(createdAt);
  return createdMs !== null && createdMs < EARLY_SUPPORTER_VERIFIED_CUTOFF_MS;
}

export function isProfileVerified(profile: {
  username?: string | null;
  verified?: boolean | null;
  created_at?: unknown;
}): boolean {
  if (profile.username === "abdessamed") return true;
  if (profile.verified === true) return true;
  return isEarlySupporterProfile(profile.created_at);
}
