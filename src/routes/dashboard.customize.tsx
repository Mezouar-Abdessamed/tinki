import { createFileRoute } from "@tanstack/react-router";

import { ProfileAppearanceEditor } from "@/components/dashboard/ProfileAppearanceEditor";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/customize")({
  head: () => ({
    meta: [
      { title: "Customize Profile — Tinki" },
      {
        name: "description",
        content:
          "Style your public page with themes, cover media, gradients, looping video, fonts, and icon colors.",
      },
      { property: "og:title", content: "Customize Profile — Tinki" },
      {
        property: "og:description",
        content:
          "Style your public page with themes, cover media, gradients, looping video, fonts, and icon colors.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CustomizeProfilePage,
});

function CustomizeProfilePage() {
  const { profile, avatarUrl, refetch } = useMyProfile();
  if (!profile) return null;

  return (
    <ProfileAppearanceEditor
      profile={profile}
      avatarUrl={avatarUrl}
      onSaved={() => void refetch()}
      header={
        <header className="border-b border-border pb-6">
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            Customize profile
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Shape the colors, typography, and background behind your card.
          </p>
        </header>
      }
    />
  );
}
