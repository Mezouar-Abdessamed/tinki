import { createFileRoute } from "@tanstack/react-router";

import { AccountSecurity } from "@/components/dashboard/AccountSecurity";
import { DeleteAccountSection } from "@/components/dashboard/DeleteAccountSection";
import { FittedProfilePreview } from "@/components/dashboard/FittedProfilePreview";
import { useMyProfile } from "@/hooks/use-my-profile";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard/account")({
  head: () => ({
    meta: [
      { title: "Account & Security — Tinki" },
      {
        name: "description",
        content: "Manage your email, sign-in methods, password, and account deletion.",
      },
      { property: "og:title", content: "Account & Security — Tinki" },
      {
        property: "og:description",
        content: "Manage your email, sign-in methods, password, and account deletion.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { profile, avatarUrl } = useMyProfile();
  const { t } = useLanguage();
  if (!profile) return null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <header className="min-w-0 pb-2 lg:col-start-1 lg:row-start-1">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("Account & Security")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Manage your email, sign-in methods, password, and account deletion.")}
        </p>
      </header>

      <section
        aria-label="Live preview"
        className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-5rem)]"
      >
        <h2 className="shrink-0 font-display text-base font-semibold tracking-tight">
          {t("Live Preview")}
        </h2>
        <FittedProfilePreview
          profile={profile}
          avatarUrl={avatarUrl}
          className="h-[460px] sm:h-[540px] lg:h-auto lg:min-h-0 lg:flex-1"
        />
      </section>

      <div className="min-w-0 space-y-6 lg:col-start-1 lg:row-start-2">
        <AccountSecurity />
        <div id="delete-account">
          <DeleteAccountSection username={profile.username} />
        </div>
      </div>
    </div>
  );
}
