import { createFileRoute } from "@tanstack/react-router";

import { ProfilePreview } from "@/components/dashboard/ProfilePreview";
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

  return (
    <div className="min-w-0 space-y-8">
      <header className="text-foreground">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          My Profile
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          Exactly what visitors see, plus everything you need to share it
        </p>
      </header>

      <ProfilePreview profile={profile} avatarUrl={avatarUrl} owner />
    </div>
  );
}
