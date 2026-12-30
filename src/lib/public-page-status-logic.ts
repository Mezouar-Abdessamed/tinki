export const PUBLIC_PAGE_STATUS_COLLECTION = "public_page_status";

export const MAX_DISABLE_DURATION_MS = 5 * 365 * 24 * 60 * 60 * 1000;

export type DisableDurationPreset = "indefinite" | "1h" | "24h" | "7d" | "custom";

export interface PublicPageStatus {
  enabled: boolean;
  /** Epoch ms when the page automatically becomes visible again, or null for until re-enabled. */
  disabledUntil: number | null;
}

export const DEFAULT_PUBLIC_PAGE_STATUS: PublicPageStatus = {
  enabled: true,
  disabledUntil: null,
};

function sanitizeDisabledUntil(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  return Math.floor(raw);
}

export function normalizePublicPageStatus(
  raw: Record<string, unknown> | null | undefined,
): PublicPageStatus {
  if (!raw) return DEFAULT_PUBLIC_PAGE_STATUS;
  const enabled = raw["enabled"] !== false;
  if (enabled) {
    return DEFAULT_PUBLIC_PAGE_STATUS;
  }
  return {
    enabled: false,
    disabledUntil: sanitizeDisabledUntil(raw["disabled_until"] ?? raw["disabledUntil"]),
  };
}

/**
 * Returns true when visitors should be blocked from viewing the public page.
 * If a custom expiration timestamp has already passed, the page automatically resumes.
 */
export function isPublicPageCurrentlyDisabled(
  status: PublicPageStatus | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!status || status.enabled !== false) return false;
  if (status.disabledUntil === null) return true;
  return status.disabledUntil > nowMs;
}

export const MAX_TIMEOUT_DELAY_MS = 2_147_483_647;

/**
 * Normalizes a stored status against `nowMs`, automatically returning the enabled
 * default once a scheduled disable timestamp has passed.
 */
export function getEffectivePublicPageStatus(
  status: PublicPageStatus | null | undefined,
  nowMs = Date.now(),
): PublicPageStatus {
  if (!isPublicPageCurrentlyDisabled(status, nowMs)) {
    return DEFAULT_PUBLIC_PAGE_STATUS;
  }
  return {
    enabled: false,
    disabledUntil: status?.disabledUntil ?? null,
  };
}

/**
 * Returns the clamped timeout delay (ms) until a timed disable expires,
 * `0` if it has already expired, or `null` when no future expiry is scheduled.
 */
export function getNextPublicPageStatusExpiryDelayMs(
  status: PublicPageStatus | null | undefined,
  nowMs = Date.now(),
): number | null {
  if (!status || status.enabled !== false || status.disabledUntil === null) return null;
  const remaining = status.disabledUntil - nowMs;
  if (remaining <= 0) return 0;
  return Math.min(remaining, MAX_TIMEOUT_DELAY_MS);
}

export function computeDisabledUntilMs(
  preset: DisableDurationPreset,
  customLocalDateTime?: string,
  nowMs = Date.now(),
): { ok: true; disabledUntil: number | null } | { ok: false; error: string } {
  if (preset === "indefinite") {
    return { ok: true, disabledUntil: null };
  }
  if (preset === "1h") {
    return { ok: true, disabledUntil: nowMs + 60 * 60 * 1000 };
  }
  if (preset === "24h") {
    return { ok: true, disabledUntil: nowMs + 24 * 60 * 60 * 1000 };
  }
  if (preset === "7d") {
    return { ok: true, disabledUntil: nowMs + 7 * 24 * 60 * 60 * 1000 };
  }

  const trimmed = (customLocalDateTime ?? "").trim();
  if (!trimmed) {
    return { ok: false, error: "Choose a future date and time" };
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) {
    return { ok: false, error: "Choose a valid date and time" };
  }
  if (parsed <= nowMs + 30_000) {
    return { ok: false, error: "Choose a date and time in the future" };
  }
  if (parsed > nowMs + MAX_DISABLE_DURATION_MS) {
    return { ok: false, error: "Choose a date within the next 5 years" };
  }
  return { ok: true, disabledUntil: Math.floor(parsed) };
}

export function formatDisabledUntilLabel(disabledUntilMs: number, locale = "en"): string {
  if (!Number.isFinite(disabledUntilMs) || disabledUntilMs <= 0) return "";
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(disabledUntilMs));
  } catch {
    return new Date(disabledUntilMs).toISOString().slice(0, 16).replace("T", " ");
  }
}

export function toLocalDateTimeInputValue(ms: number): string {
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
