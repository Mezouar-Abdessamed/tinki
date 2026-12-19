import { createFileRoute } from "@tanstack/react-router";

import { ShareProfileCard } from "@/components/dashboard/ShareProfileCard";
import { ProfilePreview } from "@/components/dashboard/ProfilePreview";
import { QrCodeCard } from "@/components/dashboard/QrCodeCard";
import { SocialLinksReadonly } from "@/components/dashboard/SocialLinksReadonly";
import { profileUrl } from "@/lib/profiles";
import { qrSettingsFromProfile } from "@/lib/qr-settings";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/profile")({
  head: () => ({
    meta: [
      { title: "My Profile — Tinki" },
      {
        name: "description",
        content: "Preview your public page, copy your link, and get your QR code",
      },
      { property: "og:title", content: "My Profile — Tinki" },
      {
        property: "og:description",
        content: "Preview your public page, copy your link, and get your QR code",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyProfilePage,
});

function MyProfilePage() {
  const { profile, avatarUrl } = useMyProfile();
  if (!profile) return null;

  const url = profileUrl(profile.username);

  return (
    <div className="space-y-8">
      <header className="border-b border-border pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          My Profile
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Exactly what visitors see, plus everything you need to share it
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-6 lg:col-span-6">
          <ShareProfileCard url={url} username={profile.username} />
          <QrCodeCard
            url={url}
            username={profile.username}
            settings={qrSettingsFromProfile(profile)}
            avatar={{ url: avatarUrl, fallback: profile.display_name || profile.username }}
          />
          <SocialLinksReadonly profile={profile} />
        </div>

        <section className="min-w-0 space-y-3 lg:sticky lg:top-8 lg:col-span-6">
          <h2 className="font-display text-base font-semibold tracking-tight">Live Preview</h2>
          <ProfilePreview profile={profile} avatarUrl={avatarUrl} />
        </section>
      </div>
    </div>
  );
}
