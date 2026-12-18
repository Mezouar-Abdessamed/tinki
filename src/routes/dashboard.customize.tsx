import { createFileRoute } from "@tanstack/react-router";

import { ProfileAppearanceEditor } from "@/components/dashboard/ProfileAppearanceEditor";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/customize")({
  head: () => ({
    meta: [
      { title: "Customize Profile — Tinki" },
      {
        name: "description",
        content: "Customize the colors of your public Tinki profile page and card",
      },
      { property: "og:title", content: "Customize Profile — Tinki" },
      {
        property: "og:description",
        content: "Customize the colors of your public Tinki profile page and card",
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
    <div className="space-y-8">
      <header className="border-b border-border pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Customize profile
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose how your public page looks to visitors
        </p>
      </header>
      <ProfileAppearanceEditor
        profile={profile}
        avatarUrl={avatarUrl}
        onSaved={() => void refetch()}
      />
    </div>
  );
}
