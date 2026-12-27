import { Outlet, createFileRoute, useNavigate, redirect } from "@tanstack/react-router";
import { useEffect } from "react";

import { AccountHelpChat } from "@/components/dashboard/AccountHelpChat";
import { ClaimUsernameForm } from "@/components/dashboard/ClaimUsernameForm";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { NotificationCenter } from "@/components/dashboard/NotificationCenter";
import { requiresInitialPasswordSetup } from "@/lib/account-helpers";
import { markOwnerBrowser } from "@/lib/analytics";
import { authApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { isFeedbackAdmin } from "@/lib/feedbacks-logic";
import { signOutFirebaseGoogle } from "@/lib/firebase-auth";
import { useMyProfile } from "@/hooks/use-my-profile";

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  beforeLoad: async () => {
    const { auth } = await import("@/lib/firebase");
    await auth.authStateReady();
    if (!auth.currentUser) throw redirect({ to: "/login", replace: true });
  },
  head: () => ({
    meta: [
      { title: "Dashboard — Tinki" },
      { name: "description", content: "Manage your Tinki profile and links" },
      { property: "og:title", content: "Dashboard — Tinki" },
      { property: "og:description", content: "Manage your Tinki profile and links" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardLayout,
});

function DashboardLayout() {
  const navigate = useNavigate();
  const { session, user, loading } = useAuth();
  const { userId, profile, isLoading, refetch } = useMyProfile();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login" });
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!loading && user?.id && profile?.id && user.id === profile.id) {
      markOwnerBrowser(profile.id);
    }
  }, [loading, user?.id, profile?.id]);

  async function logout() {
    await Promise.all([authApi.signOut(), signOutFirebaseGoogle()]);
    navigate({ to: "/" });
  }

  if (loading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  // Social accounts without an email password or profile claim their username and password here.
  const requireInitialPassword = requiresInitialPasswordSetup(user);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-background lg:flex-row">
      <DashboardSidebar onLogout={logout} isFeedbackAdmin={isFeedbackAdmin(profile)} />
      <main className="min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-8 sm:pt-7 lg:px-12 lg:pt-4 lg:pb-24">
        <div className="mx-auto w-full min-w-0 max-w-6xl">
          <div className="hidden items-center justify-end pb-3 lg:flex">
            <NotificationCenter className="sidebar-glass-icon-btn h-10 w-10 rounded-xl" />
          </div>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading your page…</p>
          ) : !profile ? (
            <ClaimUsernameForm
              userId={userId}
              requirePassword={requireInitialPassword}
              onDone={() => void refetch()}
            />
          ) : (
            <Outlet />
          )}
        </div>
      </main>
      <AccountHelpChat />
    </div>
  );
}
