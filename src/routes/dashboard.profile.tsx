import { createFileRoute } from "@tanstack/react-router";

import { LinkPreviewCard } from "@/components/dashboard/LinkPreviewCard";
import { ShareProfileCard } from "@/components/dashboard/ShareProfileCard";
import { FittedProfilePreview } from "@/components/dashboard/FittedProfilePreview";
import { QrCodeCard } from "@/components/dashboard/QrCodeCard";
import { SocialLinksReadonly } from "@/components/dashboard/SocialLinksReadonly";
import { qrSettingsFromProfile } from "@/lib/qr-settings";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useProfileShareUrl } from "@/hooks/use-profile-share-url";

export const Route = createFileRoute("/dashboard/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Tinki" },
      {
        name: "description",
        content: "Preview your live page, copy your share link, and download your QR code.",
      },
      { property: "og:title", content: "My Profile — Tinki" },
      {
        property: "og:description",
        content: "Preview your live page, copy your share link, and download your QR code.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyProfilePage,
});

function MyProfilePage() {
  const { profile, avatarUrl } = useMyProfile();
  const { url, shareUrl, version } = useProfileShareUrl(profile);
  if (!profile) return null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <header className="min-w-0 border-b border-border pb-6 lg:col-start-1 lg:row-start-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          My Profile
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This is what visitors see — copy your link or share your QR code straight from here.
        </p>
      </header>

      <section
        aria-label="Live preview"
        className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-5rem)]"
      >
        <h2 className="shrink-0 font-display text-base font-semibold tracking-tight">
          Live Preview
        </h2>
        <FittedProfilePreview
          profile={profile}
          avatarUrl={avatarUrl}
          className="h-[460px] sm:h-[540px] lg:h-auto lg:min-h-0 lg:flex-1"
        />
      </section>

      <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
        <ShareProfileCard url={url} shareUrl={shareUrl} username={profile.username} />
        <LinkPreviewCard
          url={url}
          username={profile.username}
          displayName={profile.display_name}
          bio={profile.bio}
          updatedAt={profile.updated_at}
          previewVersion={version}
        />
        <QrCodeCard
          url={url}
          username={profile.username}
          settings={qrSettingsFromProfile(profile)}
          avatar={{ url: avatarUrl, fallback: profile.display_name || profile.username }}
        />
        <SocialLinksReadonly profile={profile} />
      </div>
    </div>
  );
}
