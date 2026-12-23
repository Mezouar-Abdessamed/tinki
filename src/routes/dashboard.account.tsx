import { createFileRoute } from "@tanstack/react-router";

import { DeleteAccountSection } from "@/components/dashboard/DeleteAccountSection";
import { FittedProfilePreview } from "@/components/dashboard/FittedProfilePreview";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard/account")({
  head: () => ({
    meta: [
      { title: "Account & Deletion — Tinki" },
      {
        name: "description",
        content: "Review your live page and permanently delete your account and data.",
      },
      { property: "og:title", content: "Account & Deletion — Tinki" },
      {
        property: "og:description",
        content: "Review your live page and permanently delete your account and data.",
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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <header className="min-w-0 border-b border-border pb-6 lg:col-start-1 lg:row-start-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          Account &amp; Deletion
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Everything shown here is permanently removed if you delete your account.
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

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <DeleteAccountSection username={profile.username} />
      </div>
    </div>
  );
}
