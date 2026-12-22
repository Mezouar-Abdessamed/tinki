import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  IpCountryResolver,
  extractCountryFromHeaders,
  normalizeCountryCode,
  normalizePublicIp,
} from "../src/server/ip-country.server";
import {
  HourlyViewDeduplicator,
  SlidingWindowRateLimiter,
  handleApiOrMediaRequest,
} from "../src/server/api-router.server";
import { getStore, resetSharedStoreForTests } from "../src/server/local-fallback-store.server";

describe("server-side IP & header country resolution", () => {
  const prevDataDir = process.env["TINKI_DATA_DIR"];
  const prevEnableLocal = process.env["ENABLE_LOCAL_STORE"];
  const prevNodeEnv = process.env["NODE_ENV"];
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tinki-ip-country-"));
    process.env["TINKI_DATA_DIR"] = tmpDir;
    process.env["ENABLE_LOCAL_STORE"] = "true";
    process.env["NODE_ENV"] = "test";
    resetSharedStoreForTests();
  });

  afterAll(() => {
    resetSharedStoreForTests();
    if (prevDataDir === undefined) delete process.env["TINKI_DATA_DIR"];
    else process.env["TINKI_DATA_DIR"] = prevDataDir;
    if (prevEnableLocal === undefined) delete process.env["ENABLE_LOCAL_STORE"];
    else process.env["ENABLE_LOCAL_STORE"] = prevEnableLocal;
    if (prevNodeEnv === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = prevNodeEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
  it("accepts globally routable IPs (including ::ffff: mapped IPv4) and rejects private/reserved IPs", () => {
    expect(normalizePublicIp("8.8.8.8")).toBe("8.8.8.8");
    expect(normalizePublicIp("::ffff:41.107.12.5")).toBe("41.107.12.5");
    expect(normalizePublicIp("2606:4700:4700::1111")).toBe("2606:4700:4700::1111");

    for (const privateOrReserved of [
      "127.0.0.1",
      "10.0.0.5",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "192.0.2.1",
      "198.51.100.1",
      "203.0.113.5",
      "224.0.0.1",
      "::1",
      "::",
      "fe80::1%eth0",
      "fc00::1",
      "fd12:3456::1",
      "2001:db8::1",
      "::ffff:127.0.0.1",
      "::ffff:10.0.0.1",
      "not-an-ip",
      "",
    ]) {
      expect(normalizePublicIp(privateOrReserved)).toBeNull();
    }
  });

  it("extracts valid ISO-3166 alpha-2 codes from platform geo headers including x-client-geo-region", () => {
    expect(extractCountryFromHeaders(new Headers({ "x-client-geo-region": "dz" }))).toBe("DZ");
    expect(extractCountryFromHeaders(new Headers({ "x-geo-country": "fr, us" }))).toBe("FR");
    expect(normalizeCountryCode("xx")).toBeNull();
    expect(normalizeCountryCode("T1")).toBeNull();
    expect(normalizeCountryCode("USA")).toBeNull();
  });

  it("caches resolved public IP countries, deduplicates concurrent lookups, falls back on failure, and skips private IPs", async () => {
    let now = 1_700_000_000_000;
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.startsWith("https://api.country.is/1.1.1.1")) {
        return new Response("upstream error", { status: 503 });
      }
      if (url.startsWith("https://get.geojs.io/v1/ip/country/1.1.1.1.json")) {
        return new Response(JSON.stringify({ country: "AU" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.startsWith("https://api.country.is/8.8.8.8")) {
        return new Response(JSON.stringify({ ip: "8.8.8.8", country: "US" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("error", { status: 500 });
    });

    const resolver = new IpCountryResolver(fetchMock as unknown as typeof fetch, () => now);

    // Private IP never triggers fetch
    expect(await resolver.resolve("127.0.0.1")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    // Concurrent calls for 8.8.8.8 share a single upstream request and cache for 6h
    const [r1, r2] = await Promise.all([resolver.resolve("8.8.8.8"), resolver.resolve("8.8.8.8")]);
    expect(r1).toBe("US");
    expect(r2).toBe("US");
    expect(calls).toEqual(["https://api.country.is/8.8.8.8"]);

    // Subsequent call within TTL hits cache
    now += 60_000;
    expect(await resolver.resolve("::ffff:8.8.8.8")).toBe("US");
    expect(calls).toHaveLength(1);

    // Primary 503 falls back cleanly to GeoJS
    expect(await resolver.resolve("1.1.1.1")).toBe("AU");
    expect(calls).toEqual([
      "https://api.country.is/8.8.8.8",
      "https://api.country.is/1.1.1.1",
      "https://get.geojs.io/v1/ip/country/1.1.1.1.json",
    ]);
  });

  it("uses server IP geo fallback on POST /api/events when proxy geo headers are absent while still ignoring client-supplied country", async () => {
    const profileId = "99999999-9999-4999-8999-999999999999";
    let capturedFields: Record<string, unknown> | undefined;

    const firestoreFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(`/documents/profiles/${profileId}`)) {
        return new Response(
          JSON.stringify({
            fields: { id: { stringValue: profileId }, username: { stringValue: "geoowner" } },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes(":commit")) {
        const payload = JSON.parse(String(init?.body ?? "{}")) as {
          writes?: Array<{ update?: { fields?: Record<string, unknown> } }>;
        };
        capturedFields = payload.writes?.[0]?.update?.fields;
        return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    };

    const resolveIpCountry = vi.fn(async (ip: string) => (ip === "41.107.12.5" ? "DZ" : null));

    const res = await handleApiOrMediaRequest(
      new Request("http://localhost:3000/api/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "41.107.12.5",
        },
        body: JSON.stringify({
          profile_id: profileId,
          event_type: "profile_view",
          visitor_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          country: "US", // client attempts to spoof US; server resolves DZ from 41.107.12.5
        }),
      }),
      {
        useLocalStore: false,
        firestoreFetch,
        resolveIpCountry,
        rateLimiter: new SlidingWindowRateLimiter(),
        viewDeduplicator: new HourlyViewDeduplicator(),
      },
    );

    expect(res?.status).toBe(201);
    expect(resolveIpCountry).toHaveBeenCalledWith("41.107.12.5");
    expect(capturedFields?.["country"]).toEqual({ stringValue: "DZ" });
  });

  it("counts a returning visitor's country once even if an earlier profile_view had country: null", async () => {
    const store = getStore();
    const owner = await store.signUp({
      email: "returning-country@example.com",
      password: "Password123!",
      username: "returningcountry",
    });

    const visitorId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    let clockMs = 1_900_000_000_000;

    // Visit 1: no geo header, no resolved IP country -> country: null
    const firstRes = await handleApiOrMediaRequest(
      new Request("http://localhost:3000/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profile_id: owner.user.id,
          event_type: "profile_view",
          visitor_id: visitorId,
        }),
      }),
      {
        useLocalStore: true,
        nowMs: () => clockMs,
        resolveIpCountry: async () => null,
        rateLimiter: new SlidingWindowRateLimiter(),
      },
    );
    expect(firstRes?.status).toBe(201);

    // Visit 2 (>1h later): same visitor now resolves to DZ
    clockMs += 61 * 60_000;
    const secondRes = await handleApiOrMediaRequest(
      new Request("http://localhost:3000/api/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "41.107.12.5",
        },
        body: JSON.stringify({
          profile_id: owner.user.id,
          event_type: "profile_view",
          visitor_id: visitorId,
        }),
      }),
      {
        useLocalStore: true,
        nowMs: () => clockMs,
        resolveIpCountry: async () => "DZ",
        rateLimiter: new SlidingWindowRateLimiter(),
      },
    );
    expect(secondRes?.status).toBe(201);

    const analytics = store.getAnalytics(owner.user.id, owner.user.id);
    expect(analytics.views).toBe(1);
    expect(analytics.byCountry).toEqual({ DZ: 1 });
  });

  it("ignores forged cf-ipcountry header when K_SERVICE is set", async () => {
    const prevKService = process.env["K_SERVICE"];
    process.env["K_SERVICE"] = "tinki-test";
    const profileId = "88888888-8888-4888-8888-888888888888";
    let capturedFields: Record<string, unknown> | undefined;

    const firestoreFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes(`/documents/profiles/${profileId}`)) {
        return new Response(
          JSON.stringify({
            fields: { id: { stringValue: profileId }, username: { stringValue: "cloudrunowner" } },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (url.includes(":commit")) {
        const payload = JSON.parse(String(init?.body ?? "{}")) as {
          writes?: Array<{ update?: { fields?: Record<string, unknown> } }>;
        };
        capturedFields = payload.writes?.[0]?.update?.fields;
        return new Response(JSON.stringify({ writeResults: [{}] }), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    };

    try {
      const res = await handleApiOrMediaRequest(
        new Request("http://localhost:3000/api/events", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "cf-ipcountry": "JP",
            "x-forwarded-for": "41.107.12.5",
          },
          body: JSON.stringify({
            profile_id: profileId,
            event_type: "profile_view",
            visitor_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          }),
        }),
        {
          useLocalStore: false,
          firestoreFetch,
          resolveIpCountry: async () => null,
          rateLimiter: new SlidingWindowRateLimiter(),
          viewDeduplicator: new HourlyViewDeduplicator(),
        },
      );

      expect(res?.status).toBe(201);
      expect(capturedFields?.["country"]).not.toEqual({ stringValue: "JP" });
      expect(capturedFields?.["country"]).toEqual({ nullValue: null });
    } finally {
      if (prevKService === undefined) delete process.env["K_SERVICE"];
      else process.env["K_SERVICE"] = prevKService;
    }
  });
});
