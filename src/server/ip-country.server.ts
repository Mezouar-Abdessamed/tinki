import net from "node:net";

const IGNORED_GEO_COUNTRY_CODES = new Set(["XX", "T1", "ZZ", "--"]);

export const GEO_COUNTRY_HEADERS = [
  "cf-ipcountry",
  "x-vercel-ip-country",
  "x-appengine-country",
  "cloudfront-viewer-country",
  "x-country-code",
  "x-client-geo-region",
  "x-geo-country",
] as const;

export function normalizeCountryCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const candidate = raw.split(",")[0]?.trim().toUpperCase() ?? "";
  if (!candidate || IGNORED_GEO_COUNTRY_CODES.has(candidate)) return null;
  return /^[A-Z]{2}$/.test(candidate) ? candidate : null;
}

export function extractCountryFromHeaders(headers: Headers): string | null {
  for (const headerName of GEO_COUNTRY_HEADERS) {
    const code = normalizeCountryCode(headers.get(headerName));
    if (code) return code;
  }
  return null;
}

function isPublicIpv4(ip: string): boolean {
  const parts = ip.split(".").map((segment) => Number(segment));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b, c] = parts as [number, number, number, number];

  if (a === 0) return false; // 0.0.0.0/8
  if (a === 10) return false; // 10.0.0.0/8 (RFC 1918)
  if (a === 100 && b >= 64 && b <= 127) return false; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return false; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return false; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return false; // 172.16.0.0/12 (RFC 1918)
  if (a === 192 && b === 0 && c === 0) return false; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return false; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return false; // 192.168.0.0/16 (RFC 1918)
  if (a === 198 && (b === 18 || b === 19)) return false; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && c === 100) return false; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && c === 113) return false; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return false; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved/broadcast

  return true;
}

function isPublicIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return false;
  if (/^0*:0*:0*:0*:0*:0*:0*:[01]$/.test(lower)) return false;
  if (lower.startsWith("fc") || lower.startsWith("fd")) return false; // fc00::/7 (ULA)
  if (/^fe[89ab]/.test(lower)) return false; // fe80::/10 (link-local)
  if (lower.startsWith("ff")) return false; // ff00::/8 (multicast)
  if (lower.startsWith("2001:db8:") || lower === "2001:db8::") return false; // 2001:db8::/32 (docs)
  if (lower.startsWith("2001:0db8:")) return false;
  if (lower.startsWith("::ffff:")) return false;
  return true;
}

/**
 * Normalizes an IP address (unwrapping IPv4-mapped IPv6 literals) and returns it
 * only when it is a valid, globally routable public IP address.
 */
export function normalizePublicIp(rawIp: string | null | undefined): string | null {
  if (typeof rawIp !== "string") return null;
  let candidate = rawIp.trim();
  if (!candidate || candidate.length > 128) return null;

  const zoneIdx = candidate.indexOf("%");
  if (zoneIdx !== -1) {
    candidate = candidate.slice(0, zoneIdx);
  }

  if (candidate.toLowerCase().startsWith("::ffff:")) {
    const mapped = candidate.slice(7);
    if (net.isIPv4(mapped)) {
      candidate = mapped;
    }
  }

  const version = net.isIP(candidate);
  if (version === 4) {
    return isPublicIpv4(candidate) ? candidate : null;
  }
  if (version === 6) {
    return isPublicIpv6(candidate) ? candidate : null;
  }
  return null;
}

const HIT_TTL_MS = 6 * 60 * 60 * 1000;
const MISS_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 5000;
const LOOKUP_TIMEOUT_MS = 1500;

type CacheEntry = {
  country: string | null;
  expiresAt: number;
};

export class IpCountryResolver {
  private cache = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<string | null>>();

  constructor(
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  clear(): void {
    this.cache.clear();
    this.inFlight.clear();
  }

  async resolve(rawIp: string): Promise<string | null> {
    const publicIp = normalizePublicIp(rawIp);
    if (!publicIp) return null;

    const now = this.nowMs();
    const cached = this.cache.get(publicIp);
    if (cached && cached.expiresAt > now) {
      return cached.country;
    }
    if (cached) {
      this.cache.delete(publicIp);
    }

    const pending = this.inFlight.get(publicIp);
    if (pending) {
      return pending;
    }

    const lookupPromise = this.fetchCountryForPublicIp(publicIp)
      .then((country) => {
        this.setCache(publicIp, country, this.nowMs());
        return country;
      })
      .finally(() => {
        this.inFlight.delete(publicIp);
      });

    this.inFlight.set(publicIp, lookupPromise);
    return lookupPromise;
  }

  private setCache(ip: string, country: string | null, now: number): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      for (const [key, entry] of this.cache) {
        if (entry.expiresAt <= now) {
          this.cache.delete(key);
        }
      }
      if (this.cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey !== undefined) {
          this.cache.delete(oldestKey);
        }
      }
    }
    this.cache.set(ip, {
      country,
      expiresAt: now + (country ? HIT_TTL_MS : MISS_TTL_MS),
    });
  }

  private async fetchCountryForPublicIp(publicIp: string): Promise<string | null> {
    const encodedIp = encodeURIComponent(publicIp);
    const providers: string[] = [
      `https://api.country.is/${encodedIp}`,
      `https://get.geojs.io/v1/ip/country/${encodedIp}.json`,
    ];

    for (const endpoint of providers) {
      try {
        const res = await this.fetchImpl(endpoint, {
          method: "GET",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
        });
        if (!res.ok) continue;
        const body = (await res.json()) as { country?: unknown; country_code?: unknown };
        const code = normalizeCountryCode(body.country ?? body.country_code);
        if (code) return code;
      } catch {
        /* try next provider or degrade gracefully to null */
      }
    }

    return null;
  }
}

const defaultIpCountryResolver = new IpCountryResolver();

export function resetIpCountryCache(): void {
  defaultIpCountryResolver.clear();
}

export async function resolveCountryFromIp(rawIp: string): Promise<string | null> {
  return defaultIpCountryResolver.resolve(rawIp);
}
