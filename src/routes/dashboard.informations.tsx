import { createFileRoute, redirect } from "@tanstack/react-router";

import { ProfileDetailsForm } from "@/components/dashboard/ProfileDetailsForm";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard/informations")({
  validateSearch: (search: Record<string, unknown>): { tab?: "profile" | "security" } =>
    search["tab"] === "security" || search["tab"] === "profile" ? { tab: search["tab"] } : {},
  beforeLoad: ({ search }) => {
    if (search.tab === "security") {
      throw redirect({ to: "/dashboard/account", replace: true });
    }
  },
  head: () => ({
    meta: [
      { title: "Edit Profile — Tinki" },
      {
        name: "description",
        content: "Update your avatar, cover framing, name, and bio.",
      },
      { property: "og:title", content: "Edit Profile — Tinki" },
      {
        property: "og:description",
        content: "Update your avatar, cover framing, name, and bio.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InformationsPage,
});

function InformationsPage() {
  const { profile, avatarUrl, refetch } = useMyProfile();
  const { t } = useLanguage();
  if (!profile) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="pb-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("Edit Profile")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Update your avatar, cover framing, name, and bio.")}
        </p>
      </header>

      <ProfileDetailsForm profile={profile} avatarUrl={avatarUrl} onSaved={refetch} />
    </div>
  );
}
