import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowUpRight,
  ChevronRight,
  MessageCircleQuestion,
  RotateCcw,
  SendHorizontal,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  extractHelpRouteLinks,
  parseFormattedBlocks,
  parseInlineSegments,
} from "@/lib/help-chat-format";
import { useLanguage } from "@/lib/i18n";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_SENT = 12;

const STARTER_QUESTIONS = [
  "How do I change my background?",
  "How do I delete my account?",
  "What does the Dashboard page show?",
  "How do I customize my QR code?",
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

function AssistantMessageBody({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  const { t } = useLanguage();
  const blocks = parseFormattedBlocks(text);
  const routeLinks = extractHelpRouteLinks(text);

  return (
    <div className="space-y-2.5">
      <div dir="auto" translate="no" className="space-y-2 text-start leading-relaxed">
        {blocks.map((block, index) => {
          if (block.type === "ul") {
            return (
              <ul key={index} className="list-disc space-y-1 ps-4">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>
                    <InlineText text={item} />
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
                  </li>
                ))}
              </ol>
            );
          }
          return (
            <p key={index}>
              <InlineText text={block.text} />
            </p>
          );
        })}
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
  const { lang, t } = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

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
    if (!open || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, messages, sending, error]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }, [draft, open]);

  async function sendQuestion(rawText: string, options?: { isRetry?: boolean }) {
    const clean = rawText.trim();
    if (!clean || sending) return;

    setError(null);
    setLastFailedPrompt(null);

    const nextMessages = options?.isRetry
      ? messages
      : [...messages, { id: makeId(), role: "user" as const, text: clean }];

    if (!options?.isRetry) {
      setMessages(nextMessages);
      setDraft("");
    }
    setSending(true);

    try {
      const headers = await getAuthHeaders();
      const response = await fetch("/api/help-chat", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({
          messages: nextMessages.slice(-MAX_HISTORY_SENT).map(({ role, text }) => ({ role, text })),
          lang,
        }),
      });

      const body = (await response.json().catch(() => ({}))) as {
        reply?: unknown;
        error?: unknown;
        code?: unknown;
      };

      if (!response.ok || typeof body.reply !== "string" || !body.reply.trim()) {
        const isDailyLimit = body.code === "daily_limit_reached";
        const message = isDailyLimit
          ? t(
              "You've reached your daily limit of 50 help chat messages. Please try again tomorrow.",
            )
          : typeof body.error === "string" && body.error.trim()
            ? t(body.error)
            : t("Couldn't reach the help assistant right now. Please try again.");
        setError(message);
        setLastFailedPrompt(isDailyLimit ? null : clean);
        return;
      }

      setMessages((current) => [
        ...current,
        { id: makeId(), role: "assistant", text: (body.reply as string).trim() },
      ]);
    } catch {
      setError(t("Couldn't reach the help assistant right now. Please try again."));
      setLastFailedPrompt(clean);
    } finally {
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
    setMessages([]);
    setDraft("");
    setError(null);
    setLastFailedPrompt(null);
    inputRef.current?.focus();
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
            className="fixed bottom-20 end-4 z-50 flex h-[min(34rem,calc(100dvh-6.75rem))] w-[min(24.5rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl shadow-slate-950/12 sm:end-5 dark:shadow-black/45"
          >
            {/* Header */}
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <MessageCircleQuestion className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="truncate font-display text-sm font-semibold tracking-tight text-foreground"
                  >
                    {t("Tinki Help")}
                  </h2>
                  <p className="truncate text-xs text-muted-foreground">
                    {t("Questions about using Tinki")}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {messages.length > 0 && (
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
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setOpen(false);
                    launcherRef.current?.focus();
                  }}
                  aria-label={t("Close help chat")}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </header>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 py-4"
            >
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col justify-between gap-5">
                  <div className="space-y-1.5 pt-2">
                    <p className="font-display text-base font-semibold tracking-tight text-foreground">
                      {t("How can I help with Tinki?")}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {t(
                        "Ask about your dashboard, links, page background, QR code, settings, or account.",
                      )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      {t("Quick questions")}
                    </p>
                    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                      {STARTER_QUESTIONS.map((question) => (
                        <button
                          key={question}
                          type="button"
                          onClick={() => void sendQuestion(t(question))}
                          disabled={sending}
                          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-start text-sm text-foreground transition-colors duration-150 hover:bg-secondary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50"
                        >
                          <span className="min-w-0 flex-1">{t(question)}</span>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-muted-foreground rtl:rotate-180"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      data-role={message.role}
                      className={
                        message.role === "user"
                          ? "max-w-[85%] self-end rounded-2xl rounded-ee-md bg-primary px-3.5 py-2.5 text-sm leading-relaxed text-primary-foreground whitespace-pre-wrap break-words"
                          : "max-w-[92%] self-start rounded-2xl rounded-es-md bg-secondary/80 px-3.5 py-2.5 text-sm text-foreground break-words"
                      }
                    >
                      {message.role === "assistant" ? (
                        <AssistantMessageBody
                          text={message.text}
                          onNavigate={() => setOpen(false)}
                        />
                      ) : (
                        <span dir="auto" translate="no" className="block text-start">
                          {message.text}
                        </span>
                      )}
                    </div>
                  ))}

                  {sending && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex w-fit items-center gap-1.5 self-start rounded-2xl rounded-es-md bg-secondary/80 px-3.5 py-3 text-muted-foreground"
                    >
                      <span className="sr-only">{t("Thinking…")}</span>
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-pulse motion-reduce:animate-none" />
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-pulse [animation-delay:150ms] motion-reduce:animate-none" />
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70 animate-pulse [animation-delay:300ms] motion-reduce:animate-none" />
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
                            onClick={() => void sendQuestion(lastFailedPrompt, { isRetry: true })}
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

            {/* Composer */}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendQuestion(draft);
              }}
              className="shrink-0 border-t border-border bg-surface p-3"
            >
              <div className="flex items-end gap-2 rounded-xl border border-border bg-background p-1.5 ps-3 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/25">
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={MAX_MESSAGE_LENGTH}
                  rows={1}
                  placeholder={t("Ask how to use Tinki…")}
                  aria-label={t("Ask how to use Tinki")}
                  className="max-h-28 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-sm leading-6 text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <Button
                  type="submit"
                  size="icon"
                  disabled={sending || !draft.trim()}
                  aria-label={t("Send message")}
                  data-testid="help-chat-send"
                  className="h-9 w-9 shrink-0 rounded-lg"
                >
                  <SendHorizontal className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">
                {t("Only answers questions about Tinki.")}
              </p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Fixed Launcher Icon */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={open ? t("Close help chat") : t("Open help chat")}
        data-testid="help-chat-launcher"
        className="fixed bottom-4 end-4 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl border border-primary/20 bg-primary text-primary-foreground shadow-lg shadow-slate-950/15 transition-[transform,filter,box-shadow] duration-150 ease-[cubic-bezier(0.2,0,0,1)] hover:brightness-105 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:bottom-5 sm:end-5 dark:shadow-black/45"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
    </>
  );
}
