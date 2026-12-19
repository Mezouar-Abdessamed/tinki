import { describe, expect, it } from "vitest";
import { getAvatarUrl, getCoverUrl } from "../src/lib/profiles";
import { handleApiOrMediaRequest } from "../src/server/api-router.server";
import { validAvatarGif } from "../src/lib/avatar-gif";

describe("Legacy profile media", () => {
  it("keeps short IDs and escapes filenames without allowing traversal", async () => {
    expect(await getAvatarUrl("uid/_old name#1.jpg")).toBe(
      "/media/avatars/uid/_old%20name%231.jpg",
    );
    expect(await getCoverUrl("uid/-banner.webp")).toBe("/media/covers/uid/-banner.webp");
    for (const path of [
      "../a",
      "uid/..",
      "uid/a/b",
      "uid/.x",
      "uid/file.meta.json",
      "uid/a\\b",
      "https://example.test/file",
    ]) {
      expect(await getCoverUrl(path)).toBeNull();
      expect(await getAvatarUrl(path)).toBeNull();
    }
  });
  const gif = Buffer.from(
    "47494638396101020100800000000000ffffff2c00000000010001000002024401003b",
    "hex",
  );
  const jpeg = Buffer.alloc(3 * 1024 * 1024 + 1);
  jpeg.set([255, 216, 255, 224]);
  const png = Buffer.alloc(5 * 1024 * 1024 + 1);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  it("rejects a 513px GIF for new avatars", () => expect(validAvatarGif(gif)).toBe(false));
  it.each([
    ["avatars", "image/gif", gif, 200],
    ["avatars", "image/jpeg", jpeg, 200],
    ["covers", "image/png", png, 200],
    ["covers", "image/webp", Buffer.from("RIFF0000WEBPVP8 "), 200],
    ["avatars", "image/png", gif, 404],
    ["avatars", "image/png", Buffer.from("<svg/>"), 404],
  ] as const)(
    "serves %s %s through the existing signature checks",
    async (bucket, type, bytes, status) => {
      const size = 450000;
      const firestoreFetch: typeof fetch = async (url) => {
        const chunk = String(url).match(/\/chunks\/(\d+)/);
        const i = Number(chunk?.[1]);
        return Response.json({
          fields: chunk
            ? { data: { stringValue: bytes.subarray(i * size, (i + 1) * size).toString("base64") } }
            : {
                chunk_count: { integerValue: String(Math.ceil(bytes.length / size)) },
                content_type: { stringValue: type },
              },
        });
      };
      const res = await handleApiOrMediaRequest(
        new Request("http://localhost/media/" + bucket + "/uid/old%20photo"),
        { useLocalStore: false, firestoreFetch },
      );
      expect(res?.status).toBe(status);
      if (status === 200) expect((await res!.arrayBuffer()).byteLength).toBe(bytes.length);
    },
  );
});
