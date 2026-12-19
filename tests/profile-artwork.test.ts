import { readFileSync, readdirSync, existsSync } from "node:fs";
import { it, expect } from "vitest";
import { validAvatarGif } from "../src/lib/avatar-gif";
import { packs, iconUrl, preferences, clean } from "../src/lib/personalization";
it("maps every original PNG to one stable, byte-identical icon", () => {
  for (const [name, count] of Object.entries(packs)) {
    const folder = "design-inputs/Icon-Pack/" + name;
    const originals = new Set<string>();
    // Source files are optional on CI. The deployed library must always be complete.
    if (existsSync(folder))
      for (const f of readdirSync(folder))
        if (f.endsWith(".png")) originals.add(readFileSync(folder + "/" + f).toString("base64"));
    for (let id = 1; id <= count; id++) {
      const image = readFileSync("public" + iconUrl(name + ":" + id));
      expect(image.readUInt32BE(16)).toBe(128);
      expect(image.readUInt32BE(20)).toBe(128);
      originals.delete(image.toString("base64"));
    }
    expect(originals.size).toBe(0);
  }
  expect(preferences(undefined)).toEqual(clean);
  expect(preferences({ ...clean, pattern: "bad" })).toEqual(clean);
});
it("accepts bounded GIF frames and rejects truncation, oversized screens and trailing data", () => {
  const header = "47494638396101000100800000000000ffffff";
  const frame = "21f904000a0000002c0000000001000100000202440100";
  const gif = Buffer.from(header + frame + frame + "3b", "hex");
  expect(validAvatarGif(gif)).toBe(true);
  expect(validAvatarGif(gif.subarray(0, -1))).toBe(false);
  expect(validAvatarGif(Buffer.concat([gif, gif]))).toBe(false);
  expect(validAvatarGif(Buffer.from(header + frame.repeat(121) + "3b", "hex"))).toBe(false);
  gif.writeUInt16LE(513, 6);
  expect(validAvatarGif(gif)).toBe(false);
});
