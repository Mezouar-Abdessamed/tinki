const UUID_MEDIA_FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]+$/i;

export interface CachedMediaFile {
  bytes: Buffer;
  contentType: string;
}

interface CacheEntry {
  value: CachedMediaFile;
  expiresAt: number;
  byteLength: number;
}

export interface MediaByteCacheOptions {
  maxTotalBytes?: number;
  maxEntryBytes?: number;
  ttlMs?: number;
}

export type ParsedByteRange =
  { kind: "partial"; start: number; end: number } | { kind: "unsatisfiable" };

/**
 * Uploaded media uses random UUID filenames that are never overwritten, so browsers can
 * cache them immutably for a year without revalidating on every profile visit.
 * Non-UUID names still receive short private caching with background revalidation.
 */
export function buildMediaCacheControl(filename: string): string {
  if (UUID_MEDIA_FILENAME_RE.test(filename)) {
    return "private, max-age=31536000, immutable";
  }
  return "private, max-age=300, stale-while-revalidate=3600";
}

/**
 * Parses a single HTTP `Range: bytes=...` header against a known total byte length.
 * Multi-range or malformed headers return `null` so the caller serves a full `200` body.
 */
export function parseByteRangeHeader(
  rangeHeader: string | null | undefined,
  totalLength: number,
): ParsedByteRange | null {
  if (!rangeHeader || totalLength <= 0) return null;
  const trimmed = rangeHeader.trim();
  if (!/^bytes=/i.test(trimmed)) return null;
  const spec = trimmed.slice(6).trim();
  // Ignore multi-range requests (e.g. "bytes=0-10, 20-30") per RFC fallback to 200 OK.
  if (!spec || spec.includes(",")) return null;

  const dashIndex = spec.indexOf("-");
  if (dashIndex === -1) return null;

  const startStr = spec.slice(0, dashIndex).trim();
  const endStr = spec.slice(dashIndex + 1).trim();

  if (startStr === "" && endStr === "") return null;

  if (startStr === "") {
    if (!/^\d+$/.test(endStr)) return null;
    const suffixLength = Number.parseInt(endStr, 10);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return { kind: "unsatisfiable" };
    }
    const start = Math.max(0, totalLength - suffixLength);
    return { kind: "partial", start, end: totalLength - 1 };
  }

  if (!/^\d+$/.test(startStr)) return null;
  const start = Number.parseInt(startStr, 10);
  if (!Number.isSafeInteger(start) || start >= totalLength) {
    return { kind: "unsatisfiable" };
  }

  if (endStr === "") {
    return { kind: "partial", start, end: totalLength - 1 };
  }

  if (!/^\d+$/.test(endStr)) return null;
  const parsedEnd = Number.parseInt(endStr, 10);
  if (!Number.isSafeInteger(parsedEnd) || parsedEnd < start) {
    return null;
  }

  return {
    kind: "partial",
    start,
    end: Math.min(parsedEnd, totalLength - 1),
  };
}

export class MediaByteCache {
  private readonly maxTotalBytes: number;
  private readonly maxEntryBytes: number;
  private readonly ttlMs: number;
  private readonly entries = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Promise<CachedMediaFile | null>>();
  private totalBytes = 0;

  constructor(options: MediaByteCacheOptions = {}) {
    this.maxTotalBytes = options.maxTotalBytes ?? 64 * 1024 * 1024;
    this.maxEntryBytes = options.maxEntryBytes ?? 6 * 1024 * 1024;
    this.ttlMs = options.ttlMs ?? 15 * 60 * 1000;
  }

  get(key: string, now = Date.now()): CachedMediaFile | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      this.totalBytes = Math.max(0, this.totalBytes - entry.byteLength);
      return null;
    }
    // Refresh MRU position
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: CachedMediaFile, now = Date.now()): void {
    const byteLength = value.bytes.byteLength;
    if (byteLength === 0 || byteLength > this.maxEntryBytes || byteLength > this.maxTotalBytes) {
      return;
    }

    const existing = this.entries.get(key);
    if (existing) {
      this.entries.delete(key);
      this.totalBytes = Math.max(0, this.totalBytes - existing.byteLength);
    }

    // Evict expired entries first, then LRU entries until within budget.
    for (const [candidateKey, candidate] of this.entries) {
      if (candidate.expiresAt <= now) {
        this.entries.delete(candidateKey);
        this.totalBytes = Math.max(0, this.totalBytes - candidate.byteLength);
      }
    }

    while (this.totalBytes + byteLength > this.maxTotalBytes && this.entries.size > 0) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      const oldest = this.entries.get(oldestKey);
      this.entries.delete(oldestKey);
      if (oldest) {
        this.totalBytes = Math.max(0, this.totalBytes - oldest.byteLength);
      }
    }

    this.entries.set(key, {
      value,
      byteLength,
      expiresAt: now + this.ttlMs,
    });
    this.totalBytes += byteLength;
  }

  async getOrLoad(
    key: string,
    loader: () => Promise<CachedMediaFile | null>,
    now = Date.now(),
  ): Promise<CachedMediaFile | null> {
    const cached = this.get(key, now);
    if (cached) return cached;

    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const loadPromise = loader()
      .then((result) => {
        if (result) {
          this.set(key, result, Date.now());
        }
        return result;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, loadPromise);
    return loadPromise;
  }

  delete(key: string): void {
    const existing = this.entries.get(key);
    if (!existing) return;
    this.entries.delete(key);
    this.totalBytes = Math.max(0, this.totalBytes - existing.byteLength);
  }

  deleteByUser(userId: string): void {
    if (!userId) return;
    for (const [key, entry] of this.entries) {
      if (key.split("/")[1] === userId) {
        this.entries.delete(key);
        this.totalBytes = Math.max(0, this.totalBytes - entry.byteLength);
      }
    }
  }

  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
    this.totalBytes = 0;
  }

  stats(): { entryCount: number; totalBytes: number } {
    return { entryCount: this.entries.size, totalBytes: this.totalBytes };
  }
}

export const defaultMediaCache = new MediaByteCache();

export function invalidateMediaCacheForUser(userId: string): void {
  defaultMediaCache.deleteByUser(userId);
}

export function resetMediaCacheForTests(): void {
  defaultMediaCache.clear();
}
