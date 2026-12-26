import { describe, expect, it } from "vitest";

import {
  DEFAULT_HELP_CHAT_ICON,
  getHelpChatIconLabel,
  getHelpChatIconStorageKey,
  getHelpChatNameStorageKey,
  HELP_CHAT_ICON_IDS,
  HELP_CHAT_ICON_OPTIONS,
  HELP_CHAT_NAME_MAX_LENGTH,
  normalizeHelpChatIconId,
  normalizeHelpChatName,
  readStoredHelpChatIcon,
  readStoredHelpChatName,
  writeStoredHelpChatIcon,
  writeStoredHelpChatName,
} from "../src/lib/help-chat-icons";
import { AR } from "../src/lib/i18n-ar";
import { DE } from "../src/lib/i18n-de";
import { ES } from "../src/lib/i18n-es";
import { FR } from "../src/lib/i18n-fr";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe("help chat icon pack", () => {
  it("exposes 10 unique icon options with Tinki Help as default", () => {
    expect(HELP_CHAT_ICON_OPTIONS).toHaveLength(10);
    expect(new Set(HELP_CHAT_ICON_IDS).size).toBe(10);
    expect(DEFAULT_HELP_CHAT_ICON).toBe("tinki-help");
    expect(HELP_CHAT_ICON_IDS).toContain(DEFAULT_HELP_CHAT_ICON);
    expect(HELP_CHAT_ICON_IDS).toContain("tinki-bot");
    expect(getHelpChatIconLabel("sparkle")).toBe("Spark");
    expect(getHelpChatIconLabel("tinki-bot")).toBe("Tinki Bot");
    expect(getHelpChatIconLabel(DEFAULT_HELP_CHAT_ICON)).toBe("Tinki Help");
  });

  it("normalizes invalid values to the default icon", () => {
    expect(normalizeHelpChatIconId("bot")).toBe("bot");
    expect(normalizeHelpChatIconId("nonexistent")).toBe(DEFAULT_HELP_CHAT_ICON);
    expect(normalizeHelpChatIconId(null)).toBe(DEFAULT_HELP_CHAT_ICON);
    expect(normalizeHelpChatIconId(42)).toBe(DEFAULT_HELP_CHAT_ICON);
  });

  it("persists choices per user and distinguishes first-time users", () => {
    const storage = createMemoryStorage();
    expect(getHelpChatIconStorageKey("user-1")).toBe("tinki_help_chat_icon:user-1");
    expect(getHelpChatIconStorageKey("")).toBe("tinki_help_chat_icon:default");

    expect(readStoredHelpChatIcon(storage, "user-1")).toEqual({
      iconId: DEFAULT_HELP_CHAT_ICON,
      hasChosen: false,
    });

    writeStoredHelpChatIcon(storage, "compass", "user-1");
    expect(readStoredHelpChatIcon(storage, "user-1")).toEqual({
      iconId: "compass",
      hasChosen: true,
    });
    expect(readStoredHelpChatIcon(storage, "user-2")).toEqual({
      iconId: DEFAULT_HELP_CHAT_ICON,
      hasChosen: false,
    });

    // Invalid stored value behaves as unchosen default
    storage.setItem(getHelpChatIconStorageKey("user-3"), "corrupt-id");
    expect(readStoredHelpChatIcon(storage, "user-3")).toEqual({
      iconId: DEFAULT_HELP_CHAT_ICON,
      hasChosen: false,
    });
  });

  it("translates all icon labels and popup strings across FR, ES, DE, and AR", () => {
    const keys = [
      ...HELP_CHAT_ICON_OPTIONS.map((option) => option.label),
      "Help chat",
      "Help chat icon",
      "Choose the icon shown for your help assistant",
      "Chatbot settings",
      "Chatbot name",
      "Leave blank to use the default name.",
      "Reset",
      "Chatbot settings saved",
      "Save changes",
      "Back to chat",
      "Choose your chatbot icon",
      "Change your chatbot icon",
      "Pick a look for your help assistant. You can change this anytime in Chatbot settings.",
      "Pick a look for your help assistant. Your choice updates everywhere right away.",
      "Keep default",
      "Use this icon",
      "Save icon",
      "Cancel",
      "Chatbot icon updated",
    ];
    for (const dict of [FR, ES, DE, AR]) {
      for (const key of keys) {
        expect(dict[key]?.trim().length, `Missing translation for "${key}"`).toBeGreaterThan(0);
      }
    }
  });

  it("normalizes and persists custom chatbot names per user", () => {
    const storage = createMemoryStorage();
    expect(getHelpChatNameStorageKey("user-1")).toBe("tinki_help_chat_name:user-1");
    expect(getHelpChatNameStorageKey("")).toBe("tinki_help_chat_name:default");

    expect(normalizeHelpChatName("  My   Helper  ")).toBe("My Helper");
    expect(normalizeHelpChatName("   ")).toBe("");
    expect(normalizeHelpChatName(null)).toBe("");
    expect(normalizeHelpChatName("a".repeat(HELP_CHAT_NAME_MAX_LENGTH + 10))).toHaveLength(
      HELP_CHAT_NAME_MAX_LENGTH,
    );

    expect(readStoredHelpChatName(storage, "user-1")).toBe("");
    expect(writeStoredHelpChatName(storage, "  Atlas  ", "user-1")).toBe("Atlas");
    expect(readStoredHelpChatName(storage, "user-1")).toBe("Atlas");
    expect(readStoredHelpChatName(storage, "user-2")).toBe("");

    // Clearing removes the stored override
    expect(writeStoredHelpChatName(storage, "   ", "user-1")).toBe("");
    expect(storage.getItem(getHelpChatNameStorageKey("user-1"))).toBeNull();
    expect(readStoredHelpChatName(storage, "user-1")).toBe("");
  });
});
