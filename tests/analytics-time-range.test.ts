import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  aggregateAnalyticsEvents,
  normalizeEventTimestamp,
  parseAnalyticsRange,
  type AnalyticsEventRecord,
} from "../src/lib/analytics-aggregate";
import { loadDictionary, translateStringForLang } from "../src/lib/i18n";
import { handleApiOrMediaRequest, resetApiRateLimits } from "../src/server/api-router.server";
import { getStore, resetSharedStoreForTests } from "../src/server/local-fallback-store.server";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("analytics time-range aggregation", () => {
  const nowMs = Date.parse("2026-12-22T12:00:00.000Z");

  const sampleEvents: AnalyticsEventRecord[] = [
    // Within 7 days (2 days ago)
    {
      event_type: "profile_view",
      visitor_id: "v-recent",
      country: "US",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - 2 * DAY_MS).toISOString(),
    },
    // Repeat view from v-recent within 7 days with a different country -> deduped
    {
      event_type: "profile_view",
      visitor_id: "v-recent",
      country: "GB",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - 1 * DAY_MS).toISOString(),
    },
    // Exactly at 7-day boundary -> included in 7d
    {
      event_type: "social_click",
      visitor_id: "v-recent",
      country: null,
      platform: "github",
      custom_link_id: null,
      created_at: new Date(nowMs - 7 * DAY_MS).toISOString(),
    },
    {
      event_type: "custom_link_click",
      visitor_id: "v-recent",
      country: null,
      platform: null,
      custom_link_id: "link-1",
      created_at: new Date(nowMs - 3 * DAY_MS).toISOString(),
    },
    // Outside 7 days, within 30 days (1ms before 7-day cutoff, and 20 days ago)
    {
      event_type: "profile_view",
      visitor_id: "v-month",
      country: "FR",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - 7 * DAY_MS - 1).toISOString(),
    },
    {
      event_type: "social_click",
      visitor_id: "v-month",
      country: null,
      platform: "x",
      custom_link_id: null,
      created_at: new Date(nowMs - 15 * DAY_MS).toISOString(),
    },
    {
      event_type: "custom_link_click",
      visitor_id: "v-month",
      country: null,
      platform: null,
      custom_link_id: "link-2",
      created_at: new Date(nowMs - 20 * DAY_MS).toISOString(),
    },
    // Exactly at 30-day boundary -> included in 30d
    {
      event_type: "profile_view",
      visitor_id: null,
      country: "DE",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - 30 * DAY_MS).toISOString(),
    },
    // Older than 30 days (90 days ago) -> only in "all"
    {
      event_type: "profile_view",
      visitor_id: "v-old",
      country: "DZ",
      platform: null,
      custom_link_id: null,
      created_at: new Date(nowMs - 90 * DAY_MS).toISOString(),
    },
    {
      event_type: "social_click",
      visitor_id: "v-old",
      country: null,
      platform: "github",
      custom_link_id: null,
      created_at: new Date(nowMs - 90 * DAY_MS).toISOString(),
    },
    {
      event_type: "custom_link_click",
      visitor_id: "v-old",
      country: null,
      platform: null,
      custom_link_id: "link-1",
      created_at: new Date(nowMs - 90 * DAY_MS).toISOString(),
    },
    // Missing timestamp -> excluded from 7d and 30d, included in "all"
    {
      event_type: "profile_view",
      visitor_id: "v-no-ts",
      country: "CA",
      platform: null,
      custom_link_id: null,
      created_at: null,
    },
  ];

  it("aggregates metrics and breakdowns for 7 days", () => {
    const result = aggregateAnalyticsEvents(sampleEvents, "7d", nowMs);
    expect(result).toEqual({
      views: 1,
      clicks: 1,
      socialClickVisitors: 1,
      byPlatform: { github: 1 },
      customLinkClicks: 1,
      customLinkClickVisitors: 1,
      byCustomLink: { "link-1": 1 },
      byCountry: { US: 1 },
    });
  });

  it("aggregates metrics and breakdowns for 30 days", () => {
    const result = aggregateAnalyticsEvents(sampleEvents, "30d", nowMs);
    expect(result).toEqual({
      views: 3,
      clicks: 2,
      socialClickVisitors: 2,
      byPlatform: { github: 1, x: 1 },
      customLinkClicks: 2,
      customLinkClickVisitors: 2,
      byCustomLink: { "link-1": 1, "link-2": 1 },
      byCountry: { US: 1, FR: 1, DE: 1 },
    });
  });

  it("aggregates metrics and breakdowns for all time including events without created_at", () => {
    const result = aggregateAnalyticsEvents(sampleEvents, "all", nowMs);
    expect(result).toEqual({
      views: 5,
      clicks: 3,
      socialClickVisitors: 3,
      byPlatform: { github: 2, x: 1 },
      customLinkClicks: 3,
      customLinkClickVisitors: 3,
      byCustomLink: { "link-1": 2, "link-2": 1 },
      byCountry: { US: 1, FR: 1, DE: 1, DZ: 1, CA: 1 },
    });
  });

  it("counts repeat clicks by the same visitor once, separates different visitors, ignores null visitor_id, and respects range", () => {
    const events: AnalyticsEventRecord[] = [
      // Same visitor v1 clicks two social platforms within 7d -> 2 clicks, 1 visitor
      {
        event_type: "social_click",
        visitor_id: "v1",
        country: null,
        platform: "github",
        custom_link_id: null,
        created_at: new Date(nowMs - 1 * DAY_MS).toISOString(),
      },
      {
        event_type: "social_click",
        visitor_id: "v1",
        country: null,
        platform: "x",
        custom_link_id: null,
        created_at: new Date(nowMs - 2 * DAY_MS).toISOString(),
      },
      // Anonymous social click (visitor_id: null) -> counts in clicks, NOT in socialClickVisitors
      {
        event_type: "social_click",
        visitor_id: null,
        country: null,
        platform: "instagram",
        custom_link_id: null,
        created_at: new Date(nowMs - 2 * DAY_MS).toISOString(),
      },
      // Different visitor v2 clicks social 12 days ago -> in 30d & all, not 7d
      {
        event_type: "social_click",
        visitor_id: "v2",
        country: null,
        platform: "github",
        custom_link_id: null,
        created_at: new Date(nowMs - 12 * DAY_MS).toISOString(),
      },
      // Same visitor v1 clicks custom links twice within 7d -> 2 clicks, 1 visitor
      {
        event_type: "custom_link_click",
        visitor_id: "v1",
        country: null,
        platform: null,
        custom_link_id: "l1",
        created_at: new Date(nowMs - 1 * DAY_MS).toISOString(),
      },
      {
        event_type: "custom_link_click",
        visitor_id: "v1",
        country: null,
        platform: null,
        custom_link_id: "l2",
        created_at: new Date(nowMs - 3 * DAY_MS).toISOString(),
      },
      // Visitor v3 clicks custom link 45 days ago -> only in all
      {
        event_type: "custom_link_click",
        visitor_id: "v3",
        country: null,
        platform: null,
        custom_link_id: "l1",
        created_at: new Date(nowMs - 45 * DAY_MS).toISOString(),
      },
    ];

    const r7 = aggregateAnalyticsEvents(events, "7d", nowMs);
    expect(r7.clicks).toBe(3);
    expect(r7.socialClickVisitors).toBe(1);
    expect(r7.customLinkClicks).toBe(2);
    expect(r7.customLinkClickVisitors).toBe(1);

    const r30 = aggregateAnalyticsEvents(events, "30d", nowMs);
    expect(r30.clicks).toBe(4);
    expect(r30.socialClickVisitors).toBe(2);
    expect(r30.customLinkClicks).toBe(2);
    expect(r30.customLinkClickVisitors).toBe(1);

    const rAll = aggregateAnalyticsEvents(events, "all", nowMs);
    expect(rAll.clicks).toBe(4);
    expect(rAll.socialClickVisitors).toBe(2);
    expect(rAll.customLinkClicks).toBe(3);
    expect(rAll.customLinkClickVisitors).toBe(2);
  });

  it("translates click visitor plural forms across fr, es, de, and ar", async () => {
    await Promise.all((["fr", "es", "de", "ar"] as const).map(loadDictionary));
    expect(translateStringForLang("from 1 visitor", "fr")).toBe("de 1 visiteur");
    expect(translateStringForLang("from 5 visitors", "fr")).toBe("de 5 visiteurs");
    expect(translateStringForLang("from 1 visitor", "es")).toBe("de 1 visitante");
    expect(translateStringForLang("from 5 visitors", "es")).toBe("de 5 visitantes");
    expect(translateStringForLang("from 1 visitor", "de")).toBe("von 1 Besucher");
    expect(translateStringForLang("from 5 visitors", "de")).toBe("von 5 Besuchern");
    expect(translateStringForLang("from 1 visitor", "ar")).toBe("من زائر واحد");
    expect(translateStringForLang("from 2 visitors", "ar")).toBe("من زائرَين");
    expect(translateStringForLang("from 5 visitors", "ar")).toBe("من 5 زوار");
    expect(translateStringForLang("from 12 visitors", "ar")).toBe("من 12 زائرًا");
    expect(translateStringForLang("from 100 visitors", "ar")).toBe("من 100 زائر");
  });

  it("normalizes string, number, Date, and Firestore Timestamp-like created_at values", () => {
    const iso = "2026-12-20T00:00:00.000Z";
    const ms = Date.parse(iso);
    expect(normalizeEventTimestamp(iso)).toBe(iso);
    expect(normalizeEventTimestamp(ms)).toBe(iso);
    expect(normalizeEventTimestamp(new Date(ms))).toBe(iso);
    expect(normalizeEventTimestamp({ toDate: () => new Date(ms) })).toBe(iso);
    expect(normalizeEventTimestamp({ seconds: Math.floor(ms / 1000), nanoseconds: 0 })).toBe(iso);
    expect(normalizeEventTimestamp("not-a-date")).toBeNull();
    expect(normalizeEventTimestamp(null)).toBeNull();
  });

  it("defaults invalid range query values to all", () => {
    expect(parseAnalyticsRange("7d")).toBe("7d");
    expect(parseAnalyticsRange("30d")).toBe("30d");
    expect(parseAnalyticsRange("all")).toBe("all");
    expect(parseAnalyticsRange("90d")).toBe("all");
    expect(parseAnalyticsRange(null)).toBe("all");
  });
});

describe("GET /api/analytics fallback parity", () => {
  const prevDataDir = process.env["TINKI_DATA_DIR"];
  const prevEnableLocal = process.env["ENABLE_LOCAL_STORE"];
  const prevNodeEnv = process.env["NODE_ENV"];
  let tmpDir: string;
  let ownerId: string;
  let linkId: string;
  let cookie: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tinki-analytics-range-"));
    process.env["TINKI_DATA_DIR"] = tmpDir;
    process.env["ENABLE_LOCAL_STORE"] = "true";
    process.env["NODE_ENV"] = "test";
    resetSharedStoreForTests();

    const store = getStore();
    const signup = await store.signUp({
      email: "range-owner@example.com",
      password: "Password123!",
      username: "rangeowner",
    });
    ownerId = signup.user.id;
    linkId = store.createCustomLink(ownerId, {
      name: "My Link",
      url: "https://example.com",
    }).id;

    const nowMs = Date.parse("2026-12-22T12:00:00.000Z");
    store.recordEvent(
      null,
      {
        profile_id: ownerId,
        event_type: "profile_view",
        visitor_id: "11111111-1111-4111-8111-111111111111",
        country: "US",
      },
      nowMs - 2 * DAY_MS,
    );
    store.recordEvent(
      null,
      {
        profile_id: ownerId,
        event_type: "social_click",
        visitor_id: "11111111-1111-4111-8111-111111111111",
        platform: "github",
      },
      nowMs - 12 * DAY_MS,
    );
    store.recordEvent(
      null,
      {
        profile_id: ownerId,
        event_type: "custom_link_click",
        visitor_id: "22222222-2222-4222-8222-222222222222",
        custom_link_id: linkId,
      },
      nowMs - 45 * DAY_MS,
    );
    await store.flush();

    const loginRes = await handleApiOrMediaRequest(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "range-owner@example.com",
          password: "Password123!",
        }),
      }),
    );
    const setCookie = loginRes?.headers.get("set-cookie") ?? "";
    cookie = setCookie.split(";")[0] ?? "";
  });

  beforeEach(() => {
    process.env["ENABLE_LOCAL_STORE"] = "true";
    process.env["NODE_ENV"] = "test";
    resetApiRateLimits();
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

  it("returns events and matches shared aggregation for 7d, 30d, and all", async () => {
    const nowMs = Date.parse("2026-12-22T12:00:00.000Z");

    const fetchRange = async (range?: string) => {
      const suffix = range ? `&range=${range}` : "";
      const res = await handleApiOrMediaRequest(
        new Request(`http://localhost:3000/api/analytics?profileId=${ownerId}${suffix}`, {
          method: "GET",
          headers: { cookie },
        }),
        { nowMs: () => nowMs },
      );
      expect(res?.status).toBe(200);
      return (await res?.json()) as {
        views: number;
        clicks: number;
        socialClickVisitors: number;
        byPlatform: Record<string, number>;
        customLinkClicks: number;
        customLinkClickVisitors: number;
        byCustomLink: Record<string, number>;
        byCountry: Record<string, number>;
        events: AnalyticsEventRecord[];
      };
    };

    const allRes = await fetchRange();
    const d30Res = await fetchRange("30d");
    const d7Res = await fetchRange("7d");

    expect(allRes.events).toHaveLength(3);
    expect(d7Res.events).toHaveLength(3);

    const expectedAll = aggregateAnalyticsEvents(allRes.events, "all", nowMs);
    const expected30 = aggregateAnalyticsEvents(allRes.events, "30d", nowMs);
    const expected7 = aggregateAnalyticsEvents(allRes.events, "7d", nowMs);

    expect({
      views: allRes.views,
      clicks: allRes.clicks,
      socialClickVisitors: allRes.socialClickVisitors,
      byPlatform: allRes.byPlatform,
      customLinkClicks: allRes.customLinkClicks,
      customLinkClickVisitors: allRes.customLinkClickVisitors,
      byCustomLink: allRes.byCustomLink,
      byCountry: allRes.byCountry,
    }).toEqual(expectedAll);
    expect(allRes.views).toBe(1);
    expect(allRes.clicks).toBe(1);
    expect(allRes.socialClickVisitors).toBe(1);
    expect(allRes.customLinkClicks).toBe(1);
    expect(allRes.customLinkClickVisitors).toBe(1);

    expect({
      views: d30Res.views,
      clicks: d30Res.clicks,
      socialClickVisitors: d30Res.socialClickVisitors,
      byPlatform: d30Res.byPlatform,
      customLinkClicks: d30Res.customLinkClicks,
      customLinkClickVisitors: d30Res.customLinkClickVisitors,
      byCustomLink: d30Res.byCustomLink,
      byCountry: d30Res.byCountry,
    }).toEqual(expected30);
    expect(d30Res.views).toBe(1);
    expect(d30Res.clicks).toBe(1);
    expect(d30Res.socialClickVisitors).toBe(1);
    expect(d30Res.customLinkClicks).toBe(0);
    expect(d30Res.customLinkClickVisitors).toBe(0);

    expect({
      views: d7Res.views,
      clicks: d7Res.clicks,
      socialClickVisitors: d7Res.socialClickVisitors,
      byPlatform: d7Res.byPlatform,
      customLinkClicks: d7Res.customLinkClicks,
      customLinkClickVisitors: d7Res.customLinkClickVisitors,
      byCustomLink: d7Res.byCustomLink,
      byCountry: d7Res.byCountry,
    }).toEqual(expected7);
    expect(d7Res.views).toBe(1);
    expect(d7Res.clicks).toBe(0);
    expect(d7Res.socialClickVisitors).toBe(0);
    expect(d7Res.customLinkClicks).toBe(0);
    expect(d7Res.customLinkClickVisitors).toBe(0);
    expect(d7Res.byCountry).toEqual({ US: 1 });
  });
});
