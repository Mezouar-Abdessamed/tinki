import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { authApi, subscribeAuth, type AuthSession, type AuthUser } from "@/lib/api-client";

type AuthState = {
  session: AuthSession | null;
  user: AuthUser | null;
  loading: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, user: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let unsubscribeFb: (() => void) | null = null;
    const unsubscribeApi = subscribeAuth((nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setLoading(false);
    });

    (async () => {
      try {
        const [{ onAuthStateChanged }, firebaseAuth] = await Promise.all([
          import("firebase/auth"),
          import("@/lib/firebase-auth"),
        ]);
        if (!active) return;

        const fbAuth = firebaseAuth.getFirebaseAuth();
        let initialized = false;
        let lastSyncedUid: string | null = null;

        if (fbAuth.currentUser) {
          lastSyncedUid = fbAuth.currentUser.uid;
          setSession(firebaseAuth.buildSessionFromFirebaseUser(fbAuth.currentUser));
          setLoading(false);
          void firebaseAuth.syncSessionFromFirebaseUser(fbAuth.currentUser);
        }

        const serverSessionPromise = fbAuth.currentUser
          ? Promise.resolve<AuthSession | null>(null)
          : authApi.getSession().catch(() => null);

        unsubscribeFb = onAuthStateChanged(fbAuth, (fbUser) => {
          if (!active) return;
          if (fbUser) {
            if (!initialized && fbUser.uid === lastSyncedUid) {
              return;
            }
            lastSyncedUid = fbUser.uid;
            setSession(firebaseAuth.buildSessionFromFirebaseUser(fbUser));
            setLoading(false);
            void firebaseAuth.syncSessionFromFirebaseUser(fbUser);
          } else if (initialized) {
            lastSyncedUid = null;
            void authApi
              .getSession()
              .then((serverSession) => {
                if (!active) return;
                setSession(serverSession);
              })
              .catch(() => {
                /* keep existing state */
              })
              .finally(() => {
                if (active) setLoading(false);
              });
          }
        });

        await fbAuth.authStateReady();
        const redirectSession = await firebaseAuth
          .completeGoogleRedirectIfPending()
          .catch(() => null);
        if (redirectSession) {
          lastSyncedUid = redirectSession.user.id;
          if (active) {
            setSession(redirectSession);
            setLoading(false);
          }
          initialized = true;
          return;
        }

        const currentFbUser = fbAuth.currentUser;
        if (currentFbUser) {
          if (lastSyncedUid !== currentFbUser.uid) {
            lastSyncedUid = currentFbUser.uid;
            if (active) {
              setSession(firebaseAuth.buildSessionFromFirebaseUser(currentFbUser));
              setLoading(false);
            }
            void firebaseAuth.syncSessionFromFirebaseUser(currentFbUser);
          } else if (active) {
            setLoading(false);
          }
          initialized = true;
          return;
        }

        const serverSession = await serverSessionPromise;
        if (active) {
          setSession(serverSession);
          setLoading(false);
        }
        initialized = true;
      } catch {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      unsubscribeApi();
      unsubscribeFb?.();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({ session, user: session?.user ?? null, loading }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
