import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, MessageSquareQuote } from "lucide-react";

import { AppRatingCard } from "@/components/dashboard/AppRatingCard";
import { FeedbackSettingsSection } from "@/components/dashboard/FeedbackSettingsSection";
import { Button } from "@/components/ui/button";
import { useMyProfile } from "@/hooks/use-my-profile";
import { isFeedbackAdmin } from "@/lib/feedbacks-logic";
import { useLanguage } from "@/lib/i18n";

export const Route = createFileRoute("/dashboard/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback & Review — Tinki" },
      {
        name: "description",
        content: "Rate Tinki with stars and share written feedback with the team.",
      },
      { property: "og:title", content: "Feedback & Review — Tinki" },
      {
        property: "og:description",
        content: "Rate Tinki with stars and share written feedback with the team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeedbackAndReviewPage,
});

function FeedbackAndReviewPage() {
  const { profile, avatarUrl } = useMyProfile();
  const { t } = useLanguage();

  if (!profile) return null;

  if (isFeedbackAdmin(profile)) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <MessageSquareQuote className="mx-auto size-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 font-display text-xl font-semibold text-foreground">
          {t("Feedbacks")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("App ratings and written suggestions sent by Tinki users.")}
        </p>
        <Button asChild className="mt-6">
          <Link to="/dashboard/feedbacks">
            {t("Open Feedbacks")}
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="border-b border-border pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("Feedback & Review")}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {t("Share your rating and written feedback with the Tinki team.")}
        </p>
      </header>

      <section aria-labelledby="feedback-page-rating" className="space-y-3">
        <h2
          id="feedback-page-rating"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          {t("App rating")}
        </h2>
        <AppRatingCard profile={profile} />
      </section>

      <section aria-labelledby="feedback-page-message" className="space-y-3">
        <h2
          id="feedback-page-message"
          className="font-display text-base font-semibold tracking-tight text-foreground"
        >
          {t("Written feedback")}
        </h2>
        <FeedbackSettingsSection profile={profile} avatarUrl={avatarUrl} />
      </section>
    </div>
  );
}
