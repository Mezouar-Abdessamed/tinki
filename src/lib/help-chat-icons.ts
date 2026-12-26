export const HELP_CHAT_ICON_IDS = [
  "tinki-help",
  "tinki-bot",
  "help-bubble",
  "bot",
  "sparkle",
  "chat",
  "heart",
  "compass",
  "lifebuoy",
  "wand",
] as const;

export type HelpChatIconId = (typeof HELP_CHAT_ICON_IDS)[number];

export interface HelpChatIconOption {
  id: HelpChatIconId;
  label: string;
}

export const DEFAULT_HELP_CHAT_ICON: HelpChatIconId = "tinki-help";

export const HELP_CHAT_ICON_OPTIONS: readonly HelpChatIconOption[] = [
  { id: "tinki-help", label: "Tinki Help" },
  { id: "tinki-bot", label: "Tinki Bot" },
  { id: "help-bubble", label: "Classic" },
  { id: "bot", label: "Bot" },
  { id: "sparkle", label: "Spark" },
  { id: "chat", label: "Chat" },
  { id: "heart", label: "Friendly" },
  { id: "compass", label: "Guide" },
  { id: "lifebuoy", label: "Support" },
  { id: "wand", label: "Helper" },
];

export const HELP_CHAT_ICON_STORAGE_PREFIX = "tinki_help_chat_icon:";
export const HELP_CHAT_ICON_CHANGE_EVENT = "tinki:help-chat-icon-change";

const ICON_ID_SET = new Set<string>(HELP_CHAT_ICON_IDS);

export function normalizeHelpChatIconId(raw: unknown): HelpChatIconId {
  if (typeof raw === "string" && ICON_ID_SET.has(raw)) {
    return raw as HelpChatIconId;
  }
  return DEFAULT_HELP_CHAT_ICON;
}

export function getHelpChatIconLabel(iconId: HelpChatIconId): string {
  return (
    HELP_CHAT_ICON_OPTIONS.find((option) => option.id === iconId)?.label ??
    HELP_CHAT_ICON_OPTIONS[0]!.label
  );
}

export function getHelpChatIconStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === "string" ? userId.trim() : "";
  return `${HELP_CHAT_ICON_STORAGE_PREFIX}${cleanId || "default"}`;
}

export interface StoredHelpChatIconState {
  iconId: HelpChatIconId;
  hasChosen: boolean;
}

export function readStoredHelpChatIcon(
  storage: Pick<Storage, "getItem"> | null | undefined,
  userId?: string | null,
): StoredHelpChatIconState {
  if (!storage) {
    return { iconId: DEFAULT_HELP_CHAT_ICON, hasChosen: false };
  }
  try {
    const raw = storage.getItem(getHelpChatIconStorageKey(userId));
    if (typeof raw === "string" && ICON_ID_SET.has(raw)) {
      return { iconId: raw as HelpChatIconId, hasChosen: true };
    }
    return { iconId: DEFAULT_HELP_CHAT_ICON, hasChosen: false };
  } catch {
    return { iconId: DEFAULT_HELP_CHAT_ICON, hasChosen: false };
  }
}

export function writeStoredHelpChatIcon(
  storage: Pick<Storage, "setItem"> | null | undefined,
  iconId: HelpChatIconId,
  userId?: string | null,
): HelpChatIconId {
  const normalized = normalizeHelpChatIconId(iconId);
  if (storage) {
    try {
      storage.setItem(getHelpChatIconStorageKey(userId), normalized);
    } catch {
      /* ignore storage quota / privacy mode errors */
    }
  }
  return normalized;
}

export const HELP_CHAT_NAME_MAX_LENGTH = 32;
export const HELP_CHAT_NAME_STORAGE_PREFIX = "tinki_help_chat_name:";
export const HELP_CHAT_NAME_CHANGE_EVENT = "tinki:help-chat-name-change";

export function normalizeHelpChatName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, HELP_CHAT_NAME_MAX_LENGTH);
}

export function getHelpChatNameStorageKey(userId?: string | null): string {
  const cleanId = typeof userId === "string" ? userId.trim() : "";
  return `${HELP_CHAT_NAME_STORAGE_PREFIX}${cleanId || "default"}`;
}

export function readStoredHelpChatName(
  storage: Pick<Storage, "getItem"> | null | undefined,
  userId?: string | null,
): string {
  if (!storage) return "";
  try {
    return normalizeHelpChatName(storage.getItem(getHelpChatNameStorageKey(userId)));
  } catch {
    return "";
  }
}

export function writeStoredHelpChatName(
  storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined,
  name: string,
  userId?: string | null,
): string {
  const normalized = normalizeHelpChatName(name);
  if (storage) {
    try {
      const key = getHelpChatNameStorageKey(userId);
      if (normalized) {
        storage.setItem(key, normalized);
      } else {
        storage.removeItem(key);
      }
    } catch {
      /* ignore storage quota / privacy mode errors */
    }
  }
  return normalized;
}
