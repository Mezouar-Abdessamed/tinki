import { createFileRoute } from "@tanstack/react-router";

import { DeleteAccountSection } from "@/components/dashboard/DeleteAccountSection";
import { ProfilePreview } from "@/components/dashboard/ProfilePreview";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/account")({
  head: () => ({
    meta: [
      { title: "Account & Deletion — Tinki" },
      { name: "description", content: "Review your public page and delete your account" },
      { property: "og:title", content: "Account & Deletion — Tinki" },
      {
        property: "og:description",
        content: "Review your public page and delete your account",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { profile, avatarUrl } = useMyProfile();
  if (!profile) return null;

  return (
    <div className="space-y-8">
      <header className="border-b border-border pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Account &amp; Deletion
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This is what disappears if you delete your account
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-6">
          <DeleteAccountSection username={profile.username} />
        </div>

        <section className="min-w-0 space-y-3 lg:col-span-6">
          <h2 className="font-display text-base font-semibold tracking-tight">Live Preview</h2>
          <ProfilePreview profile={profile} avatarUrl={avatarUrl} />
        </section>
      </div>
    </div>
  );
}
