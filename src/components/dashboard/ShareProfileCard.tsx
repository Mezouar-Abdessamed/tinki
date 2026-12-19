import { Check, Copy, Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ShareProfileCard({
  url,
  username,
  action,
}: {
  action: "share" | "link";
  url: string;
  username: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy(silent = false) {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    if (!silent) toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    const shareData = {
      title: `@${username} on Tinki`,
      text: `All my socials, one link`,
      url,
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

  if (action === "share")
    return (
      <Button variant="outline" size="icon" aria-label="Share Profile" onClick={() => void share()}>
        <Share2 />
      </Button>
    );
  return (
    <div className="profile-address min-w-0">
      <Link2 />
      <a
        className="min-w-0 truncate"
        dir="ltr"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
      >
        {url}
      </a>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Copy Link"
        onClick={() => copy().catch(() => toast.error("Couldn't copy the link"))}
      >
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}
