import type { QueryClient } from "@tanstack/react-query";
import {
  Outlet,
  createFileRoute,
  useNavigate,
  redirect,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { DashboardRouteSkeleton, DashboardShellSkeleton } from "@/components/PageSkeletons";
import { ThemeToggle } from "@/components/ThemeToggle";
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
import { unsubscribeFromWebPush } from "@/lib/web-push-client";
import { ensureProfileFontsLoaded } from "@/lib/font-loading";
import { useMyProfile } from "@/hooks/use-my-profile";

type DashboardAuthHandle = { currentUser: { uid: string } | null };

let cachedAuth: DashboardAuthHandle | null = null;
let authReadyPromise: Promise<DashboardAuthHandle> | null = null;
const profilePrefetchInFlight = new Map<string, Promise<void>>();

async function ensureDashboardAuth(): Promise<DashboardAuthHandle> {
  if (cachedAuth) return cachedAuth;
  if (!authReadyPromise) {
    authReadyPromise = import("@/lib/firebase")
      .then(async ({ auth }) => {
        await auth.authStateReady();
        cachedAuth = auth;
        return auth;
      })
      .catch((error) => {
        authReadyPromise = null;
        throw error;
      });
  }
  return authReadyPromise;
}

const DASHBOARD_QUERY_STALE_MS = 5 * 60_000;

function isQueryFresh(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  staleTimeMs = DASHBOARD_QUERY_STALE_MS,
): boolean {
  const state = queryClient.getQueryState(queryKey);
  if (!state || state.data === undefined || state.isInvalidated) return false;
  return Date.now() - state.dataUpdatedAt < staleTimeMs;
}

function prefetchDashboardData(queryClient: QueryClient, uid: string, pathname: string): void {
  if (!uid) return;
  if (!isQueryFresh(queryClient, ["my-profile", uid]) && !profilePrefetchInFlight.has(uid)) {
    const task = import("@/lib/profiles")
      .then(async ({ fetchMyProfile, getAvatarUrl }) => {
        const existing = await fetchMyProfile(uid);
        if (!existing) return;
        queryClient.setQueryData(["my-profile", uid], existing);
        if (existing.avatar_path && !isQueryFresh(queryClient, ["avatar", existing.avatar_path])) {
          void queryClient.prefetchQuery({
            queryKey: ["avatar", existing.avatar_path],
            queryFn: () => getAvatarUrl(existing.avatar_path),
            staleTime: DASHBOARD_QUERY_STALE_MS,
          });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        profilePrefetchInFlight.delete(uid);
      });
    profilePrefetchInFlight.set(uid, task);
  }

  if (
    (pathname === "/dashboard" || pathname === "/dashboard/") &&
    !isQueryFresh(queryClient, ["analytics", uid])
  ) {
    void queryClient.prefetchQuery({
      queryKey: ["analytics", uid],
      queryFn: () => import("@/lib/analytics").then((m) => m.fetchMyAnalyticsEvents(uid)),
      staleTime: DASHBOARD_QUERY_STALE_MS,
    });
  }

  if (!isQueryFresh(queryClient, ["social-link-settings", uid])) {
    void queryClient.prefetchQuery({
      queryKey: ["social-link-settings", uid],
      queryFn: () =>
        import("@/lib/social-link-settings").then((m) => m.fetchSocialLinkSettings(uid)),
      staleTime: DASHBOARD_QUERY_STALE_MS,
    });
  }
}

export const Route = createFileRoute("/dashboard")({
  ssr: false,
  beforeLoad: ({ context, location }) => {
    if (cachedAuth) {
      if (!cachedAuth.currentUser) throw redirect({ to: "/login", replace: true });
      prefetchDashboardData(context.queryClient, cachedAuth.currentUser.uid, location.pathname);
      return;
    }
    return ensureDashboardAuth().then((auth) => {
      if (!auth.currentUser) throw redirect({ to: "/login", replace: true });
      prefetchDashboardData(context.queryClient, auth.currentUser.uid, location.pathname);
    });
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
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { session, user, loading } = useAuth();
  const { userId, profile, avatarUrl, isLoading, refetch } = useMyProfile();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/login" });
  }, [loading, session, navigate]);

  useEffect(() => {
    ensureProfileFontsLoaded();
  }, []);

  useEffect(() => {
    if (!loading && user?.id && profile?.id && user.id === profile.id) {
      markOwnerBrowser(profile.id);
    }
  }, [loading, user?.id, profile?.id]);

  async function logout() {
    await unsubscribeFromWebPush().catch(() => undefined);
    await Promise.all([authApi.signOut(), signOutFirebaseGoogle()]);
    navigate({ to: "/" });
  }

  if (loading || !session) {
    return <DashboardShellSkeleton pathname={pathname} />;
  }

  // Social accounts without an email password or profile claim their username and password here.
  const requireInitialPassword = requiresInitialPasswordSetup(user);

  return (
    <div className="dash-shell flex min-h-dvh w-full flex-col overflow-x-clip lg:flex-row">
      <DashboardSidebar
        onLogout={logout}
        userId={userId}
        isFeedbackAdmin={isFeedbackAdmin(profile)}
        avatarUrl={avatarUrl}
        displayName={profile?.display_name ?? null}
        username={profile?.username ?? null}
      />
      <main className="min-w-0 flex-1 px-4 pt-5 pb-20 sm:px-8 sm:pt-7 lg:px-12 lg:pt-4 lg:pb-12">
        <div className="mx-auto w-full min-w-0 max-w-6xl">
          <div className="hidden items-center justify-end gap-2 pb-3 lg:flex">
            <NotificationCenter className="sidebar-glass-icon-btn h-10 w-10 rounded-lg" />
            <ThemeToggle className="sidebar-glass-icon-btn h-10 w-10 rounded-lg" />
          </div>
          {isLoading ? (
            <DashboardRouteSkeleton pathname={pathname} />
          ) : !profile ? (
            <div className="page-transition">
              <ClaimUsernameForm
                userId={userId}
                requirePassword={requireInitialPassword}
                onDone={() => void refetch()}
              />
            </div>
          ) : (
            <div key={pathname} className="page-transition">
              <Outlet />
            </div>
          )}
        </div>
      </main>
      <AccountHelpChat />
    </div>
  );
}
