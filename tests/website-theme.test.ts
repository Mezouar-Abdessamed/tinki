import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import {
  cachedWebsiteTheme,
  defaultWebsiteTheme,
  rememberWebsiteTheme,
  websiteTheme,
  websiteThemes,
  websiteThemeKey,
  websiteThemeBootstrap,
} from "../src/lib/website-theme";
import { personalizationSchema, clean } from "../src/lib/personalization";

afterEach(() => vi.unstubAllGlobals());
describe("Website appearance", () => {
  it("validates the five website palettes separately from profile customization", () => {
    const rules = readFileSync("firestore.rules", "utf8");
    expect(websiteThemes).toHaveLength(5);
    for (const { id } of websiteThemes) {
      expect(websiteTheme(id)).toBe(id);
      expect(rules).toContain("'" + id + "'");
      expect(personalizationSchema.safeParse({ ...clean, website_theme: id }).success).toBe(false);
    }
    for (const name of ["Midnight Bloom", "Minimal", null, {}, undefined, "bad"])
      expect(websiteTheme(name)).toBe("midnight-purple");
  });
  it("keeps account caches separate while remembering the browser palette for guests", () => {
    const map = new Map<string, string>();
    vi.stubGlobal("localStorage", { setItem: map.set.bind(map), getItem: map.get.bind(map) });
    rememberWebsiteTheme("alice", "soft-light");
    rememberWebsiteTheme("bob", "rosewood");
    expect(cachedWebsiteTheme("alice")).toBe("soft-light");
    expect(cachedWebsiteTheme("bob")).toBe("rosewood");
    expect(cachedWebsiteTheme("charlie")).toBe(defaultWebsiteTheme);
    expect(cachedWebsiteTheme()).toBe("rosewood");
    rememberWebsiteTheme(undefined, "obsidian");
    expect(cachedWebsiteTheme()).toBe("obsidian");
    expect(cachedWebsiteTheme("bob")).toBe("rosewood");
    map.set(websiteThemeKey, "invalid");
    expect(cachedWebsiteTheme()).toBe(defaultWebsiteTheme);
  });
  it("handles unavailable browser storage", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(() => rememberWebsiteTheme("alice", "obsidian")).not.toThrow();
    expect(cachedWebsiteTheme()).toBe(defaultWebsiteTheme);
    expect(websiteThemeBootstrap).toContain("soft-light");
  });
});

const data = vi.hoisted(() => ({ update: vi.fn(), get: vi.fn() }));
vi.mock("../src/lib/firebase", () => ({
  auth: { currentUser: { uid: "alice" } },
  db: {},
  app: {},
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, collection: string, id: string) => collection + "/" + id,
  getDoc: data.get,
  updateDoc: data.update,
  serverTimestamp: () => "now",
}));
describe("Website preference storage", () => {
  it("updates only private account appearance and restores it", async () => {
    const { readWebsiteTheme, writeWebsiteTheme } = await import("../src/lib/firestore-repository");
    data.get.mockResolvedValue({ exists: () => true, data: () => ({ website_theme: "obsidian" }) });
    expect(await readWebsiteTheme("alice")).toBe("obsidian");
    await writeWebsiteTheme("alice", "rosewood");
    expect(data.update).toHaveBeenCalledWith("accounts/alice", {
      website_theme: "rosewood",
      updated_at: "now",
    });
    await expect(writeWebsiteTheme("bob", "soft-light")).rejects.toThrow();
    await expect(readWebsiteTheme("bob")).rejects.toThrow();
    expect(data.update).toHaveBeenCalledTimes(1);
  });
});
