import { useState } from "react";

import { buildOgImageVersionToken, OG_RENDER_VERSION } from "@/lib/og-image-logic";
import { DEFAULT_PUBLIC_APP_ORIGIN, splitProfileDisplayUrl } from "@/lib/profiles";

interface LinkPreviewCardProps {
  url: string;
  username: string;
  displayName?: string | null;
  bio?: string | null;
  updatedAt?: string | null;
  previewVersion?: number | null;
}

export function LinkPreviewCard({
  url,
  username,
  displayName,
  bio,
  updatedAt,
  previewVersion,
}: LinkPreviewCardProps) {
  const [failed, setFailed] = useState(false);
  const { host } = splitProfileDisplayUrl(url, username);
  const cleanHost = host || DEFAULT_PUBLIC_APP_ORIGIN.replace(/^https?:\/\//, "");
  const versionToken =
    typeof previewVersion === "number" && Number.isFinite(previewVersion) && previewVersion > 0
      ? `${OG_RENDER_VERSION}-${Math.floor(previewVersion)}`
      : buildOgImageVersionToken(updatedAt);
  const previewSrc = `/api/og/${encodeURIComponent(username.trim().toLowerCase())}.jpg?v=${versionToken}`;
  const cardTitle = displayName?.trim()
    ? `${displayName.trim()} (@${username}) — Tinki`
    : `@${username} — Tinki`;
  const trimmedBio = bio?.trim() ?? "";
  const cardDescription =
    trimmedBio || `Find every social account of @${username} in one place, or scan their QR code.`;

  return (
    <section className="dash-card tactile-card min-w-0 overflow-hidden p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-tight">Link preview</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        How your link looks when shared on WhatsApp, Telegram, X, LinkedIn, or Discord.
      </p>

      <div className="dash-card-inner mt-4 overflow-hidden">
        <div className="relative aspect-[1200/630] w-full overflow-hidden bg-muted/40">
          {failed ? (
            <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
              Preview card unavailable right now
            </div>
          ) : (
            <img
              key={previewSrc}
              src={previewSrc}
              alt={`Share preview card for @${username}`}
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="space-y-1 bg-[color-mix(in_oklab,var(--dash-layer-2)_36%,var(--dash-layer-3))] px-4 py-3 text-start">
          <p className="truncate font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
            {cleanHost}
          </p>
          <p className="truncate text-sm font-semibold text-foreground">{cardTitle}</p>
          <p
            translate={trimmedBio ? "no" : undefined}
            data-no-i18n={trimmedBio ? "" : undefined}
            className="line-clamp-2 text-xs text-muted-foreground"
          >
            {cardDescription}
          </p>
        </div>
      </div>
    </section>
  );
}
