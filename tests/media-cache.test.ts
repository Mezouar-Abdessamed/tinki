import { afterEach, describe, expect, it, vi } from "vitest";

import { handleApiOrMediaRequest, resetApiRateLimits } from "../src/server/api-router.server";
import {
  mediaDocIdFromPath,
  readMediaFromFirestoreRest,
} from "../src/server/firestore-public-rest.server";
import {
  MediaByteCache,
  buildMediaCacheControl,
  defaultMediaCache,
  invalidateMediaCacheForUser,
  parseByteRangeHeader,
  resetMediaCacheForTests,
} from "../src/server/media-cache.server";

const PNG_BYTES = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

function firestoreDocResponse(fields: Record<string, unknown>, status = 200): Response {
  const encodedFields: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(fields)) {
    if (typeof val === "string") {
      encodedFields[key] = { stringValue: val };
    } else if (typeof val === "number" && Number.isInteger(val)) {
      encodedFields[key] = { integerValue: String(val) };
    } else if (typeof val === "boolean") {
      encodedFields[key] = { booleanValue: val };
    }
  }
  return new Response(JSON.stringify({ fields: encodedFields }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function createMediaFirestoreMock(
  chunks: Buffer[],
  contentType = "image/png",
  bucket = "avatars",
  objectPath = "user_1/550e8400-e29b-41d4-a716-446655440000.png",
) {
  const docId = mediaDocIdFromPath(bucket, objectPath)!;
  const calls: string[] = [];

  const fetchMock: typeof fetch = vi.fn(async (input) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);

    if (
      url.endsWith(
        `/documents/media_objects/${encodeURIComponent(docId)}?key=` + url.split("?key=")[1],
      )
    ) {
      return firestoreDocResponse({
        chunk_count: chunks.length,
        content_type: contentType,
      });
    }

    const chunkMatch = /\/chunks\/(\d+)\?/.exec(url);
    if (chunkMatch) {
      const idx = Number(chunkMatch[1]);
      const buf = chunks[idx];
      if (!buf) return new Response("Not found", { status: 404 });
      return firestoreDocResponse({ data: buf.toString("base64") });
    }

    return new Response("Not found", { status: 404 });
  });

  return { fetchMock, calls, docId };
}

describe("media cache, cache headers, and HTTP range helpers", () => {
  afterEach(() => {
    resetMediaCacheForTests();
    resetApiRateLimits();
  });

  it("builds immutable 1-year Cache-Control for UUID filenames and short private caching otherwise", () => {
    expect(buildMediaCacheControl("550e8400-e29b-41d4-a716-446655440000.png")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(buildMediaCacheControl("550E8400-E29B-41D4-A716-446655440000.MP4")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(buildMediaCacheControl("avatar.png")).toBe(
      "private, max-age=300, stale-while-revalidate=3600",
    );
    expect(buildMediaCacheControl("custom-bg-1.webp")).toBe(
      "private, max-age=300, stale-while-revalidate=3600",
    );
  });

  it("parses valid, suffix, clamped, unsatisfiable, and ignored HTTP Range headers", () => {
    expect(parseByteRangeHeader("bytes=0-3", 10)).toEqual({ kind: "partial", start: 0, end: 3 });
    expect(parseByteRangeHeader("bytes=2-", 10)).toEqual({ kind: "partial", start: 2, end: 9 });
    expect(parseByteRangeHeader("bytes=-4", 10)).toEqual({ kind: "partial", start: 6, end: 9 });
    expect(parseByteRangeHeader("bytes=-99", 10)).toEqual({ kind: "partial", start: 0, end: 9 });
    expect(parseByteRangeHeader("bytes=5-99", 10)).toEqual({ kind: "partial", start: 5, end: 9 });

    expect(parseByteRangeHeader("bytes=10-", 10)).toEqual({ kind: "unsatisfiable" });
    expect(parseByteRangeHeader("bytes=999-", 10)).toEqual({ kind: "unsatisfiable" });
    expect(parseByteRangeHeader("bytes=-0", 10)).toEqual({ kind: "unsatisfiable" });

    expect(parseByteRangeHeader("bytes=5-2", 10)).toBeNull();
    expect(parseByteRangeHeader("bytes=0-1, 2-3", 10)).toBeNull();
    expect(parseByteRangeHeader("items=0-3", 10)).toBeNull();
    expect(parseByteRangeHeader(null, 10)).toBeNull();
  });

  it("enforces LRU eviction, TTL expiration, maxEntryBytes, user invalidation, and single-flight loading", async () => {
    const cache = new MediaByteCache({
      maxTotalBytes: 10,
      maxEntryBytes: 6,
      ttlMs: 1000,
    });

    cache.set("avatars/u1/a.png", { bytes: Buffer.alloc(4, 1), contentType: "image/png" }, 100);
    cache.set("avatars/u2/b.png", { bytes: Buffer.alloc(4, 2), contentType: "image/png" }, 100);
    // Touch a.png so b.png becomes oldest
    expect(cache.get("avatars/u1/a.png", 200)).not.toBeNull();

    // Adding 4 bytes exceeds 10 bytes cap -> evicts b.png, retains a.png
    cache.set("covers/u1/c.png", { bytes: Buffer.alloc(4, 3), contentType: "image/png" }, 200);
    expect(cache.get("avatars/u2/b.png", 200)).toBeNull();
    expect(cache.get("avatars/u1/a.png", 200)).not.toBeNull();
    expect(cache.stats()).toEqual({ entryCount: 2, totalBytes: 8 });

    // Entry > maxEntryBytes is skipped cleanly
    cache.set("avatars/u3/huge.png", { bytes: Buffer.alloc(7, 9), contentType: "image/png" }, 200);
    expect(cache.get("avatars/u3/huge.png", 200)).toBeNull();
    expect(cache.stats().totalBytes).toBe(8);

    // TTL expiration
    expect(cache.get("avatars/u1/a.png", 1200)).toBeNull();

    // deleteByUser evicts only matching userId segment
    defaultMediaCache.set(
      "avatars/userA/u-userB-file.png",
      { bytes: Buffer.from("aaa"), contentType: "image/png" },
      100,
    );
    defaultMediaCache.set(
      "covers/userB/img.png",
      { bytes: Buffer.from("bbb"), contentType: "image/png" },
      100,
    );
    invalidateMediaCacheForUser("userB");
    expect(defaultMediaCache.get("covers/userB/img.png", 100)).toBeNull();
    expect(defaultMediaCache.get("avatars/userA/u-userB-file.png", 100)).not.toBeNull();

    // Single-flight coalescing: concurrent getOrLoad calls run loader once
    let loadCalls = 0;
    let releaseLoader!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseLoader = resolve;
    });

    const p1 = cache.getOrLoad("avatars/u9/same.png", async () => {
      loadCalls += 1;
      await gate;
      return { bytes: Buffer.from("ok"), contentType: "image/png" };
    });
    const p2 = cache.getOrLoad("avatars/u9/same.png", async () => {
      loadCalls += 1;
      return { bytes: Buffer.from("dup"), contentType: "image/png" };
    });
    releaseLoader();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(loadCalls).toBe(1);
    expect(r1?.bytes.toString()).toBe("ok");
    expect(r2?.bytes.toString()).toBe("ok");
  });

  it("reads single-chunk media in 1 parallel round trip and multi-chunk media sequentially after chunk 0", async () => {
    const objectPath = "user_1/550e8400-e29b-41d4-a716-446655440000.png";
    const singleMock = createMediaFirestoreMock([PNG_BYTES], "image/png", "avatars", objectPath);
    const cache = new MediaByteCache();

    const first = await readMediaFromFirestoreRest(
      "avatars",
      objectPath,
      singleMock.fetchMock,
      cache,
    );
    expect(first?.bytes).toEqual(PNG_BYTES);
    expect(first?.contentType).toBe("image/png");
    expect(singleMock.calls).toHaveLength(2);

    // Cache hit uses 0 Firestore requests
    const cached = await readMediaFromFirestoreRest(
      "avatars",
      objectPath,
      singleMock.fetchMock,
      cache,
    );
    expect(cached?.bytes).toEqual(PNG_BYTES);
    expect(singleMock.calls).toHaveLength(2);

    // Multi-chunk assembly: chunk 0 is fetched in parallel with meta, then chunks 1 and 2
    const chunk0 = Buffer.from("aaaa");
    const chunk1 = Buffer.from("bbbb");
    const chunk2 = Buffer.from("cccc");
    const multiPath = "user_1/660e8400-e29b-41d4-a716-446655440001.png";
    const multiMock = createMediaFirestoreMock(
      [chunk0, chunk1, chunk2],
      "image/png",
      "avatars",
      multiPath,
    );
    const assembled = await readMediaFromFirestoreRest(
      "avatars",
      multiPath,
      multiMock.fetchMock,
      cache,
    );
    expect(assembled?.bytes).toEqual(Buffer.concat([chunk0, chunk1, chunk2]));
    expect(multiMock.calls).toHaveLength(4);
  });

  it("serves /media/* from Firestore with immutable Cache-Control, 304 Vary, cache hits, and 206/416 byte ranges", async () => {
    const uuidName = "550e8400-e29b-41d4-a716-446655440000.png";
    const objectPath = `user_1/${uuidName}`;
    const mock = createMediaFirestoreMock([PNG_BYTES], "image/png", "avatars", objectPath);
    const mediaCache = new MediaByteCache();

    const firstRes = (await handleApiOrMediaRequest(
      new Request(`http://localhost:3000/media/avatars/${objectPath}`),
      {
        useLocalStore: false,
        firestoreFetch: mock.fetchMock,
        mediaCache,
      },
    ))!;

    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
    expect(firstRes.headers.get("vary")).toBe("Sec-Fetch-Dest, Sec-Fetch-Site");
    expect(firstRes.headers.get("accept-ranges")).toBe("bytes");
    expect(firstRes.headers.get("content-length")).toBe(String(PNG_BYTES.byteLength));
    expect(Buffer.from(await firstRes.arrayBuffer())).toEqual(PNG_BYTES);
    expect(mock.calls).toHaveLength(2);

    const etag = firstRes.headers.get("etag")!;
    expect(etag).toBeTruthy();

    // Second GET hits MediaByteCache with 0 additional Firestore requests
    const cachedRes = (await handleApiOrMediaRequest(
      new Request(`http://localhost:3000/media/avatars/${objectPath}`),
      {
        useLocalStore: false,
        firestoreFetch: mock.fetchMock,
        mediaCache,
      },
    ))!;
    expect(cachedRes.status).toBe(200);
    expect(Buffer.from(await cachedRes.arrayBuffer())).toEqual(PNG_BYTES);
    expect(mock.calls).toHaveLength(2);

    // If-None-Match returns 304 with Cache-Control and Vary headers
    const notModifiedRes = (await handleApiOrMediaRequest(
      new Request(`http://localhost:3000/media/avatars/${objectPath}`, {
        headers: { "if-none-match": etag },
      }),
      {
        useLocalStore: false,
        firestoreFetch: mock.fetchMock,
        mediaCache,
      },
    ))!;
    expect(notModifiedRes.status).toBe(304);
    expect(notModifiedRes.headers.get("cache-control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(notModifiedRes.headers.get("vary")).toBe("Sec-Fetch-Dest, Sec-Fetch-Site");
    expect(mock.calls).toHaveLength(2);

    // Range request returns 206 Partial Content from cached bytes
    const rangeRes = (await handleApiOrMediaRequest(
      new Request(`http://localhost:3000/media/avatars/${objectPath}`, {
        headers: { range: "bytes=0-3" },
      }),
      {
        useLocalStore: false,
        firestoreFetch: mock.fetchMock,
        mediaCache,
      },
    ))!;
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get("content-range")).toBe(`bytes 0-3/${PNG_BYTES.byteLength}`);
    expect(rangeRes.headers.get("content-length")).toBe("4");
    expect(Buffer.from(await rangeRes.arrayBuffer())).toEqual(PNG_BYTES.subarray(0, 4));
    expect(mock.calls).toHaveLength(2);

    // Unsatisfiable range returns 416 Range Not Satisfiable
    const badRangeRes = (await handleApiOrMediaRequest(
      new Request(`http://localhost:3000/media/avatars/${objectPath}`, {
        headers: { range: "bytes=999-" },
      }),
      {
        useLocalStore: false,
        firestoreFetch: mock.fetchMock,
        mediaCache,
      },
    ))!;
    expect(badRangeRes.status).toBe(416);
    expect(badRangeRes.headers.get("content-range")).toBe(`bytes */${PNG_BYTES.byteLength}`);
  });
});
