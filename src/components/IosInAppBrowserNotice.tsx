import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { isCurrentIosInAppBrowser } from "@/lib/firebase-auth";
import { useLanguage } from "@/lib/i18n";

function copyCurrentUrl(): boolean {
  if (typeof window === "undefined") return false;
  const url = window.location.href;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = url;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, url.length);
    const copied = document.execCommand("copy");
    document.body.removeChild(textarea);
    if (copied) return true;
  } catch {
    /* fall through to Clipboard API */
  }
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(url).catch(() => undefined);
    return true;
  }
  return false;
}

export function IosInAppBrowserNotice() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setVisible(isCurrentIosInAppBrowser());
  }, []);

  if (!visible) return null;

  function handleCopy() {
    if (copyCurrentUrl()) {
      setCopied(true);
      toast.success(t("Link copied — paste it into Safari to sign in with Google"));
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error(t("Couldn't copy link. Tap the menu and choose Open in Safari"));
    }
  }

  return (
    <div
      role="note"
      className="mt-3 rounded-lg bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-400/10 dark:text-amber-200"
    >
      <div className="flex items-start gap-2">
        <ExternalLink className="mt-1 size-3.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <p>
            {t(
              "Google blocks sign-in inside in-app browsers. Open this page in Safari to continue with Google.",
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-8 gap-2 rounded-md bg-background/80 px-3 text-xs"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            <span>{t(copied ? "Link copied" : "Copy link for Safari")}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
