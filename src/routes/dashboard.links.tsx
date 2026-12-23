import { createFileRoute } from "@tanstack/react-router";

import { MyLinksManager } from "@/components/dashboard/MyLinksManager";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/links")({
  head: () => ({
    meta: [
      { title: "My Links — Tinki" },
      {
        name: "description",
        content: "Organize your social profiles, contact details, and custom links in one place.",
      },
      { property: "og:title", content: "My Links — Tinki" },
      {
        property: "og:description",
        content: "Organize your social profiles, contact details, and custom links in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyLinksPage,
});

function MyLinksPage() {
  const { profile, refetch } = useMyProfile();
  if (!profile) return null;

  return <MyLinksManager profile={profile} onProfileSaved={() => void refetch()} />;
}
