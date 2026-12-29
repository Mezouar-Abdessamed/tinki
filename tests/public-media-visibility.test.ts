import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

import { handleApiOrMediaRequest } from "../src/server/api-router.server";

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=",
  "base64",
);

function makeMediaFetchMock(): typeof fetch {
  return vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url.includes("/chunks/0")) {
      return new Response(
        JSON.stringify({
          fields: {
            index: { integerValue: "0" },
            data: { stringValue: TINY_PNG.toString("base64") },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({
        fields: {
          content_type: { stringValue: "image/png" },
          chunk_count: { integerValue: "1" },
          byte_length: { integerValue: String(TINY_PNG.byteLength) },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });
}

describe("public profile media visibility", () => {
  it("renders cover and avatar images visibly without gating them behind opacity-0", () => {
    const coverSource = readFileSync("src/components/CoverBanner.tsx", "utf8");
    const cardSource = readFileSync("src/components/ProfileCard.tsx", "utf8");
    expect(coverSource).not.toContain("opacity-0");
    expect(cardSource).not.toContain("opacity-0");
  });

  it("allows embedded /media image requests with same-host or stripped Referer while blocking documents and third-party hotlinks", async () => {
    const mediaUrl = "http://localhost:3000/media/avatars/user123456/avatar.png";
    const firestoreFetch = makeMediaFetchMock();

    const sameHostIframe = await handleApiOrMediaRequest(
      new Request(mediaUrl, {
        headers: {
          "sec-fetch-dest": "image",
          "sec-fetch-site": "cross-site",
          referer: "http://localhost:3000/yasser",
        },
      }),
      { useLocalStore: false, firestoreFetch, mediaCache: false },
    );
    expect(sameHostIframe?.status).toBe(200);

    const strippedRefererImage = await handleApiOrMediaRequest(
      new Request(mediaUrl, {
        headers: {
          "sec-fetch-dest": "image",
          "sec-fetch-site": "cross-site",
        },
      }),
      { useLocalStore: false, firestoreFetch, mediaCache: false },
    );
    expect(strippedRefererImage?.status).toBe(200);

    const thirdPartyHotlink = await handleApiOrMediaRequest(
      new Request(mediaUrl, {
        headers: {
          "sec-fetch-dest": "image",
          "sec-fetch-site": "cross-site",
          referer: "https://evil.example/page",
        },
      }),
      { useLocalStore: false, firestoreFetch, mediaCache: false },
    );
    expect(thirdPartyHotlink?.status).toBe(403);

    const directDocument = await handleApiOrMediaRequest(
      new Request(mediaUrl, {
        headers: {
          "sec-fetch-dest": "document",
          "sec-fetch-site": "none",
        },
      }),
      { useLocalStore: false, firestoreFetch, mediaCache: false },
    );
    expect(directDocument?.status).toBe(403);
  });
});
