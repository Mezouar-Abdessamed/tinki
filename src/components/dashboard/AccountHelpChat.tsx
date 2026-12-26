import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  LayoutGrid,
  Palette,
  QrCode,
  RotateCcw,
  Settings,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";

import {
  HelpChatIconGraphic,
  HelpChatIconGrid,
  useHelpChatIcon,
  useHelpChatName,
} from "@/components/dashboard/HelpChatIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import {
  extractHelpRouteLinks,
  parseFormattedBlocks,
  parseInlineSegments,
  parseSseBuffer,
} from "@/lib/help-chat-format";
import {
  getHelpChatIconLabel,
  HELP_CHAT_NAME_MAX_LENGTH,
  type HelpChatIconId,
} from "@/lib/help-chat-icons";
import { useLanguage } from "@/lib/i18n";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_SENT = 12;

const STARTER_SUGGESTIONS = [
  {
    label: "Change background",
    question: "How do I change my background?",
    icon: Palette,
  },
  {
    label: "Customize QR",
    question: "How do I customize my QR code?",
    icon: QrCode,
  },
  {
    label: "Dashboard",
    question: "What does the Dashboard page show?",
    icon: LayoutGrid,
  },
  {
    label: "Delete account",
    question: "How do I delete my account?",
    icon: Trash2,
  },
] as const;

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function InlineText({ text }: { text: string }) {
  const segments = parseInlineSegments(text);
  return (
    <>
      {segments.map((segment, index) => {
        if (segment.type === "bold") {
          return (
            <strong key={index} className="font-semibold text-foreground">
              {segment.value}
            </strong>
          );
        }
        if (segment.type === "code") {
          return (
            <code
              key={index}
              dir="ltr"
              className="mx-0.5 inline-block rounded-md border border-border/60 bg-surface px-1.5 py-0 font-mono text-[11.5px] leading-5 text-foreground align-baseline"
            >
              {segment.value}
            </code>
          );
        }
        return <span key={index}>{segment.value}</span>;
      })}
    </>
  );
}

const WAITING_STAGE_MESSAGES = [
  "Reading your question…",
  "Writing the answer…",
  "Still working, one moment…",
] as const;

const SCROLL_BOTTOM_THRESHOLD_PX = 48;

function StreamingCursor() {
  return (
    <span
      aria-hidden="true"
      data-testid="help-chat-cursor"
      className="ms-0.5 inline-block h-[1em] w-[2px] translate-y-[0.15em] rounded-full bg-current align-baseline animate-pulse motion-reduce:animate-none"
    />
  );
}

function AssistantMessageBody({
  text,
  streaming,
  onNavigate,
}: {
  text: string;
  streaming?: boolean;
  onNavigate: () => void;
}) {
  const { t } = useLanguage();
  const blocks = parseFormattedBlocks(text);
  const routeLinks = streaming ? [] : extractHelpRouteLinks(text);

  return (
    <div className="space-y-2.5">
      <div dir="auto" translate="no" className="space-y-2 text-start leading-relaxed">
        {blocks.map((block, index) => {
          const isLastBlock = index === blocks.length - 1;
          if (block.type === "ul") {
            return (
              <ul key={index} className="list-disc space-y-1 ps-4">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>
                    <InlineText text={item} />
                    {streaming && isLastBlock && itemIdx === block.items.length - 1 && (
                      <StreamingCursor />
                    )}
                  </li>
                ))}
              </ul>
            );
          }
          if (block.type === "ol") {
            return (
              <ol key={index} className="list-decimal space-y-1 ps-4 tabular-nums">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>
                    <InlineText text={item} />
                    {streaming && isLastBlock && itemIdx === block.items.length - 1 && (
                      <StreamingCursor />
                    )}
                  </li>
                ))}
              </ol>
            );
          }
          return (
            <p key={index} className="whitespace-pre-line">
              <InlineText text={block.text} />
              {streaming && isLastBlock && <StreamingCursor />}
            </p>
          );
        })}
        {streaming && blocks.length === 0 && <StreamingCursor />}
      </div>

      {routeLinks.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-border/70 pt-2">
          {routeLinks.map((route) => (
            <Link
              key={route.to}
              to={route.to}
              onClick={onNavigate}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{t(route.label)}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  try {
    const { auth } = await import("@/lib/firebase");
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // Local session cookies still authenticate requests when Firebase auth is unavailable.
  }
  return headers;
}

export function AccountHelpChat() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { iconId, setIcon } = useHelpChatIcon(user?.id);
  const { customName, setName } = useHelpChatName(user?.id);
  const displayName = customName || t("Tinki Help");
  const prefersReducedMotion = useReducedMotion();
  const titleId = useId();
  const nameInputId = useId();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftIconId, setDraftIconId] = useState<HelpChatIconId>(iconId);
  const [draftName, setDraftName] = useState(customName);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [waitingStage, setWaitingStage] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isAtBottomRef = useRef(true);
  const failedAssistantIdRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const waitingForFirstChunk = sending && streamingMessageId === null;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!waitingForFirstChunk) {
      setWaitingStage(0);
      return;
    }
    setWaitingStage(0);
    const writingTimer = window.setTimeout(() => setWaitingStage(1), 2000);
    const stillWorkingTimer = window.setTimeout(() => setWaitingStage(2), 8000);
    return () => {
      window.clearTimeout(writingTimer);
      window.clearTimeout(stillWorkingTimer);
    };
  }, [waitingForFirstChunk]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !scrollRef.current || !isAtBottomRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, messages, sending, streamingMessageId, waitingStage, error]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const maxHeight = 120; // 5 lines * 24px line-height
    el.style.height = "auto";
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft, open]);

  function handleMessagesScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < SCROLL_BOTTOM_THRESHOLD_PX;
    isAtBottomRef.current = atBottom;
    setIsAtBottom(atBottom);
  }

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  async function handleCopyReply(messageId: string, text: string) {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }
    if (!copied) return;
    setCopiedMessageId(messageId);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedMessageId((current) => (current === messageId ? null : current));
      copyTimerRef.current = null;
    }, 1800);
  }

  function applyApiError(payload: { error?: unknown; code?: unknown }, retryPrompt: string) {
    const isDailyLimit = payload.code === "daily_limit_reached";
    const message = isDailyLimit
      ? t("You've reached your daily limit of 50 help chat messages. Please try again tomorrow.")
      : typeof payload.error === "string" && payload.error.trim()
        ? t(payload.error)
        : t("Couldn't reach the help assistant right now. Please try again.");
    setError(message);
    setLastFailedPrompt(isDailyLimit ? null : retryPrompt);
  }

  function handleStop() {
    abortRef.current?.abort();
    inputRef.current?.focus();
  }

  async function sendQuestion(rawText: string, options?: { isRetry?: boolean }) {
    const clean = rawText.trim();
    if (!clean || sending) return;

    setError(null);
    setLastFailedPrompt(null);

    const priorFailedId = options?.isRetry ? failedAssistantIdRef.current : null;
    failedAssistantIdRef.current = null;

    const baseMessages = priorFailedId
      ? messages.filter((message) => message.id !== priorFailedId)
      : messages;

    const nextMessages = options?.isRetry
      ? baseMessages
      : [...baseMessages, { id: makeId(), role: "user" as const, text: clean }];

    isAtBottomRef.current = true;
    setIsAtBottom(true);
    setMessages(nextMessages);
    if (!options?.isRetry) {
      setDraft("");
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    setStreamingMessageId(null);

    let assistantId: string | null = null;
    let receivedText = "";

    const appendDelta = (chunk: string) => {
      if (!chunk) return;
      if (!assistantId) {
        assistantId = makeId();
        receivedText = chunk;
        setStreamingMessageId(assistantId);
        const createdId = assistantId;
        setMessages((current) => [...current, { id: createdId, role: "assistant", text: chunk }]);
      } else {
        receivedText += chunk;
        const targetId = assistantId;
        setMessages((current) =>
          current.map((message) =>
            message.id === targetId ? { ...message, text: message.text + chunk } : message,
          ),
        );
      }
    };

    try {
      const headers = await getAuthHeaders();
      if (controller.signal.aborted) return;

      const response = await fetch("/api/help-chat", {
        method: "POST",
        headers,
        credentials: "include",
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextMessages.slice(-MAX_HISTORY_SENT).map(({ role, text }) => ({ role, text })),
          lang,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: unknown;
          code?: unknown;
        };
        applyApiError(body, clean);
        return;
      }

      const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
      if (contentType.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let sawErrorEvent = false;

        const processEvents = (events: ReturnType<typeof parseSseBuffer>["events"]) => {
          for (const sse of events) {
            let parsed: { text?: unknown; error?: unknown; code?: unknown } = {};
            try {
              parsed = JSON.parse(sse.data) as { text?: unknown; error?: unknown; code?: unknown };
            } catch {
              continue;
            }
            if (sse.event === "delta" && typeof parsed.text === "string") {
              appendDelta(parsed.text);
            } else if (sse.event === "error") {
              sawErrorEvent = true;
              if (assistantId) {
                failedAssistantIdRef.current = assistantId;
              }
              applyApiError(parsed, clean);
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsedChunk = parseSseBuffer(buffer);
          buffer = parsedChunk.rest;
          processEvents(parsedChunk.events);
          if (sawErrorEvent) {
            await reader.cancel().catch(() => {});
            break;
          }
        }

        if (!sawErrorEvent) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            const trailing = parseSseBuffer(`${buffer}\n\n`);
            processEvents(trailing.events);
          }
        }

        if (!sawErrorEvent && !receivedText.trim() && !controller.signal.aborted) {
          if (assistantId) {
            failedAssistantIdRef.current = assistantId;
          }
          setError(t("Couldn't reach the help assistant right now. Please try again."));
          setLastFailedPrompt(clean);
        }
        return;
      }

      const body = (await response.json().catch(() => ({}))) as {
        reply?: unknown;
        error?: unknown;
        code?: unknown;
      };

      if (typeof body.reply !== "string" || !body.reply.trim()) {
        applyApiError(body, clean);
        return;
      }

      appendDelta(body.reply.trim());
    } catch (caught) {
      if (
        controller.signal.aborted ||
        (caught instanceof DOMException && caught.name === "AbortError")
      ) {
        return;
      }
      if (assistantId) {
        failedAssistantIdRef.current = assistantId;
      }
      setError(t("Couldn't reach the help assistant right now. Please try again."));
      setLastFailedPrompt(clean);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setStreamingMessageId(null);
      setSending(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion(draft);
    }
  }

  function handleReset() {
    abortRef.current?.abort();
    abortRef.current = null;
    failedAssistantIdRef.current = null;
    isAtBottomRef.current = true;
    setIsAtBottom(true);
    setCopiedMessageId(null);
    setStreamingMessageId(null);
    setSending(false);
    setMessages([]);
    setDraft("");
    setError(null);
    setLastFailedPrompt(null);
    inputRef.current?.focus();
  }

  function handleOpenSettings() {
    setDraftIconId(iconId);
    setDraftName(customName);
    setSettingsOpen(true);
  }

  function handleCloseSettings() {
    setSettingsOpen(false);
    window.setTimeout(() => settingsBtnRef.current?.focus(), 0);
  }

  function handleSaveSettings() {
    setIcon(draftIconId);
    setName(draftName);
    toast.success(t("Chatbot settings saved"));
    handleCloseSettings();
  }

  function handleClosePanel() {
    setSettingsOpen(false);
    setOpen(false);
    launcherRef.current?.focus();
  }

  const transition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.16, ease: [0.2, 0, 0, 1] as const };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-modal="false"
            aria-labelledby={titleId}
            data-testid="help-chat-panel"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={transition}
            className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-surface sm:inset-auto sm:bottom-20 sm:end-5 sm:h-[min(75dvh,44rem)] sm:w-[25rem] sm:rounded-2xl sm:border sm:border-border sm:shadow-xl sm:shadow-slate-950/12 dark:sm:shadow-black/45"
          >
            {/* Header */}
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3">
              {settingsOpen ? (
                <div className="flex min-w-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
                    onClick={handleCloseSettings}
                    aria-label={t("Back to chat")}
                    title={t("Back to chat")}
                    data-testid="help-chat-settings-back"
                  >
                    <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                  </Button>
                  <div className="min-w-0">
                    <h2
                      id={titleId}
                      className="truncate font-display text-sm font-semibold tracking-tight text-foreground"
                    >
                      {t("Chatbot settings")}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("Chatbot name")} &middot; {t("Help chat icon")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <HelpChatIconGraphic iconId={iconId} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id={titleId}
                      dir="auto"
                      className="truncate font-display text-sm font-semibold tracking-tight text-foreground"
                    >
                      {displayName}
                    </h2>
                    <p className="truncate text-xs text-muted-foreground">
                      {t("Questions about using Tinki")}
                    </p>
                  </div>
                </div>
              )}
              <div className="flex shrink-0 items-center gap-1">
                {!settingsOpen && messages.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground"
                    onClick={handleReset}
                    aria-label={t("Start a new conversation")}
                    title={t("New chat")}
                  >
                    <RotateCcw className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                  </Button>
                )}
                {!settingsOpen && (
                  <Button
                    ref={settingsBtnRef}
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground"
                    onClick={handleOpenSettings}
                    aria-label={t("Chatbot settings")}
                    title={t("Chatbot settings")}
                    data-testid="help-chat-settings-trigger"
                  >
                    <Settings className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground"
                  onClick={handleClosePanel}
                  aria-label={t("Close help chat")}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </header>

            {settingsOpen ? (
              <motion.form
                key="chatbot-settings"
                data-testid="help-chat-settings-view"
                onSubmit={(event) => {
                  event.preventDefault();
                  handleSaveSettings();
                }}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={transition}
                className="flex min-h-0 flex-1 flex-col"
              >
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
                  <div className="flex items-center gap-3.5 border-b border-border px-4 py-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm shadow-slate-950/15 dark:shadow-black/40">
                      <HelpChatIconGraphic iconId={draftIconId} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p
                        dir="auto"
                        data-testid="help-chat-name-preview"
                        className="truncate font-display text-sm font-semibold tracking-tight text-foreground"
                      >
                        {draftName.trim() || t("Tinki Help")}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {t(getHelpChatIconLabel(draftIconId))}
                      </p>
                    </div>
                  </div>

                  <div className="border-b border-border px-4 py-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label htmlFor={nameInputId} className="text-xs font-medium text-foreground">
                        {t("Chatbot name")}
                      </label>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {draftName.length}/{HELP_CHAT_NAME_MAX_LENGTH}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        id={nameInputId}
                        value={draftName}
                        onChange={(event) => setDraftName(event.target.value)}
                        maxLength={HELP_CHAT_NAME_MAX_LENGTH}
                        dir="auto"
                        placeholder={t("Tinki Help")}
                        data-testid="help-chat-name-input"
                        className="h-10 bg-background text-sm"
                      />
                      {draftName.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDraftName("")}
                          data-testid="help-chat-name-reset"
                          className="h-10 shrink-0 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {t("Reset")}
                        </Button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      {t("Leave blank to use the default name.")}
                    </p>
                  </div>

                  <div className="px-4 py-4">
                    <p className="mb-3 text-xs font-medium text-foreground">
                      {t("Change your chatbot icon")}
                    </p>
                    <HelpChatIconGrid
                      value={draftIconId}
                      onChange={setDraftIconId}
                      className="grid-cols-2 gap-2.5 sm:grid-cols-2"
                    />
                  </div>
                </div>

                <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:pb-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleCloseSettings}
                    data-testid="help-chat-settings-cancel"
                  >
                    {t("Cancel")}
                  </Button>
                  <Button type="submit" data-testid="help-chat-settings-save">
                    {t("Save changes")}
                  </Button>
                </footer>
              </motion.form>
            ) : (
              <>
                {/* Messages */}
                <div className="relative flex min-h-0 flex-1 flex-col">
                  <div
                    ref={scrollRef}
                    onScroll={handleMessagesScroll}
                    className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-4 py-5"
                  >
                    {messages.length === 0 ? (
                      <div className="flex flex-col gap-3">
                        <div
                          data-role="assistant"
                          data-testid="help-chat-greeting"
                          className="max-w-[92%] self-start rounded-2xl rounded-es-md border border-primary/15 bg-primary/10 px-3.5 py-2.5 text-sm leading-relaxed text-foreground dark:border-primary/25 dark:bg-primary/15"
                        >
                          <p className="font-semibold text-start text-foreground">
                            {t("Hello 👋")}
                          </p>
                          <p className="mt-0.5 text-start text-foreground/90">
                            {t("Pick a suggestion or type your question.")}
                          </p>
                        </div>

                        <div
                          data-testid="help-chat-suggestions"
                          className="grid w-full grid-cols-2 gap-2 self-start"
                        >
                          {STARTER_SUGGESTIONS.map(({ label, question, icon: Icon }) => (
                            <button
                              key={question}
                              type="button"
                              onClick={() => void sendQuestion(t(question))}
                              disabled={sending}
                              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-start gap-2 rounded-full border border-primary/40 bg-transparent px-3 py-2 text-start text-xs font-medium leading-tight text-primary transition-colors duration-150 hover:border-primary/70 hover:bg-primary/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 dark:border-primary/45 dark:hover:bg-primary/15"
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="min-w-0 break-words">{t(label)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((message) => {
                          const isStreaming = message.id === streamingMessageId;
                          const isCopied = copiedMessageId === message.id;

                          if (message.role === "user") {
                            return (
                              <div
                                key={message.id}
                                data-role="user"
                                className="max-w-[85%] self-end rounded-2xl rounded-ee-sm border border-primary/15 bg-primary/10 px-3.5 py-2.5 text-sm leading-relaxed text-foreground whitespace-pre-wrap break-words dark:border-primary/25 dark:bg-primary/20"
                              >
                                <span dir="auto" translate="no" className="block text-start">
                                  {message.text}
                                </span>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={message.id}
                              data-role="assistant"
                              className="flex w-full flex-col items-start gap-2 text-[14.5px] leading-[1.65] text-foreground break-words"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <HelpChatIconGraphic iconId={iconId} className="h-3.5 w-3.5" />
                              </span>
                              <div className="w-full min-w-0">
                                <AssistantMessageBody
                                  text={message.text}
                                  streaming={isStreaming}
                                  onNavigate={() => setOpen(false)}
                                />
                              </div>
                              {!isStreaming && message.text.trim().length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopyReply(message.id, message.text)}
                                  aria-label={isCopied ? t("Copied") : t("Copy reply")}
                                  title={isCopied ? t("Copied") : t("Copy reply")}
                                  data-testid="help-chat-copy"
                                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check
                                        className="h-3.5 w-3.5 text-primary"
                                        aria-hidden="true"
                                      />
                                      <span className="text-primary">{t("Copied")}</span>
                                    </>
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              )}
                            </div>
                          );
                        })}

                        {waitingForFirstChunk && (
                          <div
                            role="status"
                            aria-live="polite"
                            data-testid="help-chat-waiting"
                            className="flex w-full flex-col items-start gap-2"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <HelpChatIconGraphic iconId={iconId} className="h-3.5 w-3.5" />
                            </span>
                            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                              <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                                <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:0ms] motion-reduce:animate-none" />
                                <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:150ms] motion-reduce:animate-none" />
                                <span className="h-1.5 w-1.5 rounded-full bg-primary/70 animate-bounce [animation-delay:300ms] motion-reduce:animate-none" />
                              </span>
                              <span className="text-start leading-snug">
                                {t(WAITING_STAGE_MESSAGES[waitingStage])}
                              </span>
                            </div>
                          </div>
                        )}

                        {error && (
                          <div
                            role="alert"
                            data-testid="help-chat-error"
                            className="flex items-start gap-2.5 rounded-xl border border-destructive/35 bg-destructive/8 px-3 py-2.5 text-xs text-destructive"
                          >
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                            <div className="min-w-0 flex-1 space-y-2">
                              <p className="leading-relaxed">{error}</p>
                              {lastFailedPrompt && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void sendQuestion(lastFailedPrompt, { isRetry: true })
                                  }
                                  disabled={sending}
                                  className="cursor-pointer font-medium underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {t("Try again")}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {messages.length > 0 && !isAtBottom && (
                    <button
                      type="button"
                      onClick={scrollToBottom}
                      aria-label={t("Scroll to bottom")}
                      title={t("Scroll to bottom")}
                      data-testid="help-chat-scroll-bottom"
                      className="absolute bottom-3 start-1/2 z-10 flex h-8 w-8 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-foreground shadow-md shadow-slate-950/10 transition-colors duration-150 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rtl:translate-x-1/2 dark:shadow-black/40"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void sendQuestion(draft);
                  }}
                  className="shrink-0 bg-surface px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:pb-3"
                >
                  <div
                    onClick={(event) => {
                      if ((event.target as HTMLElement).closest("button")) return;
                      inputRef.current?.focus();
                    }}
                    className="flex cursor-text flex-col gap-2 rounded-2xl border border-border bg-background px-3.5 pb-2 pt-3 shadow-sm shadow-slate-950/[0.04] transition-[border-color,box-shadow] duration-150 focus-within:border-primary/45 focus-within:ring-2 focus-within:ring-ring/20 motion-reduce:transition-none dark:bg-secondary/40 dark:shadow-black/25 dark:focus-within:border-primary/50"
                  >
                    <textarea
                      ref={inputRef}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={handleKeyDown}
                      maxLength={MAX_MESSAGE_LENGTH}
                      dir="auto"
                      rows={1}
                      placeholder={t("Ask how to use Tinki…")}
                      aria-label={t("Ask how to use Tinki")}
                      className="max-h-[120px] min-h-6 w-full resize-none overflow-y-hidden bg-transparent text-sm leading-6 text-foreground placeholder:text-muted-foreground focus:outline-none"
                    />
                    <div className="flex items-center justify-end">
                      {sending ? (
                        <Button
                          type="button"
                          size="icon"
                          onClick={handleStop}
                          aria-label={t("Stop generating")}
                          title={t("Stop")}
                          data-testid="help-chat-stop"
                          className="h-8 w-8 shrink-0 rounded-full bg-foreground text-background transition-transform duration-150 hover:bg-foreground/90 active:scale-95 motion-reduce:transition-none"
                        >
                          <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          size="icon"
                          disabled={!draft.trim()}
                          aria-label={t("Send message")}
                          data-testid="help-chat-send"
                          className={
                            draft.trim()
                              ? "h-8 w-8 shrink-0 rounded-full bg-primary text-primary-foreground shadow-sm transition-[transform,filter,background-color,color] duration-150 hover:brightness-105 active:scale-95 motion-reduce:transition-none"
                              : "h-8 w-8 shrink-0 cursor-not-allowed rounded-full bg-muted text-muted-foreground opacity-70 shadow-none"
                          }
                        >
                          <ArrowUp className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
                    {t("Only answers questions about Tinki.")}
                  </p>
                </form>
              </>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Fixed Launcher Icon */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => {
          setOpen((current) => {
            if (current) setSettingsOpen(false);
            return !current;
          });
        }}
        aria-expanded={open}
        aria-label={open ? t("Close help chat") : t("Open help chat")}
        title={displayName}
        data-testid="help-chat-launcher"
        className="fixed bottom-4 end-4 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border border-primary/20 bg-primary text-primary-foreground shadow-lg shadow-slate-950/15 transition-[transform,filter,box-shadow] duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:brightness-105 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:bottom-5 sm:end-5 dark:shadow-black/45"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <HelpChatIconGraphic iconId={iconId} className="h-5 w-5" />
        )}
      </button>
    </>
  );
}
