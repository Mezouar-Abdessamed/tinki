import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ExpandingLabel } from "@/components/ExpandingButton";
import { Button } from "@/components/ui/button";
import { splitProfileDisplayUrl } from "@/lib/profiles";

/** Displays a public profile link on one line while keeping `/username` visible. */
export function PublicLinkDisplay({
  url,
  username,
  className = "",
}: {
  url: string;
  username: string;
  className?: string;
}) {
  const { host, path } = splitProfileDisplayUrl(url, username);
  return (
    <span
      dir="ltr"
      title={url}
      className={`flex min-w-0 items-center font-mono text-xs sm:text-sm ${className}`}
    >
      {host ? <span className="min-w-0 truncate text-muted-foreground">{host}</span> : null}
      <span className="shrink-0 font-medium text-foreground">{path}</span>
    </span>
  );
}

export function ShareProfileCard({
  url,
  shareUrl,
  username,
}: {
  url: string;
  shareUrl?: string;
  username: string;
}) {
  const [copied, setCopied] = useState(false);
  const linkToShare = shareUrl ?? url;

  async function copy(silent = false) {
    await navigator.clipboard.writeText(linkToShare);
    setCopied(true);
    if (!silent) toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    const shareData = {
      title: `@${username} on Tinki`,
      text: `All my links and socials in one place`,
      url: linkToShare,
    };
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // The visitor dismissed the share sheet — nothing to report.
        return;
      }
    }
    try {
      await copy(true);
      toast.success("Sharing isn't available here, so the link was copied instead");
    } catch {
      toast.error("Couldn't share the link");
    }
  }

  return (
    <section className="dash-card tactile-card min-w-0 overflow-hidden border p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-tight">Your Link</h2>
      <div className="dash-card-inner mt-3 flex w-full items-center border px-4 py-2">
        <PublicLinkDisplay url={url} username={username} className="w-full" />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          size="sm"
          className="group/expand min-w-[7.5rem] flex-1 gap-0 whitespace-nowrap sm:flex-none"
          onClick={() => {
            copy().catch(() => toast.error("Couldn't copy the link"));
          }}
        >
          {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
          <ExpandingLabel expanded className="ms-2">
            {copied ? "Link copied!" : "Copy Link"}
          </ExpandingLabel>
        </Button>
        <Button
          variant="tonal"
          size="sm"
          className="min-w-[7.5rem] flex-1 sm:flex-none"
          onClick={() => void share()}
        >
          <Share2 className="me-2 h-4 w-4" />
          Share Link
        </Button>
        <Button
          asChild
          variant="secondary"
          size="sm"
          className="min-w-[7.5rem] flex-1 sm:flex-none"
        >
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="me-2 h-4 w-4" />
            Open page
          </a>
        </Button>
      </div>
    </section>
  );
}
