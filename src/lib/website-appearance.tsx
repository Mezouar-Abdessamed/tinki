import {
  useCallback,
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./auth";
import {
  cachedWebsiteTheme,
  rememberWebsiteTheme,
  defaultWebsiteTheme,
  type WebsiteTheme,
} from "./website-theme";

type Appearance = {
  saved: WebsiteTheme;
  active: WebsiteTheme;
  preview: (theme: WebsiteTheme | null) => void;
  saving: boolean;
  apply: (theme?: WebsiteTheme) => Promise<void>;
};

const AppearanceContext = createContext<Appearance | null>(null);
// The provider and its consumer share one context.
// eslint-disable-next-line react-refresh/only-export-components
export function useWebsiteAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error("WebsiteAppearanceProvider missing");
  return value;
}

export function WebsiteAppearanceProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const uid = user?.id;
  const client = useQueryClient();
  const [draft, setDraft] = useState<{ uid: string; theme: WebsiteTheme } | null>(null);
  const [pending, setPending] = useState<{ uid: string; theme: WebsiteTheme } | null>(null);
  const key = ["website-theme", uid] as const;
  const preference = useQuery({
    queryKey: key,
    enabled: !!uid,
    queryFn: async () => {
      if (!uid) return defaultWebsiteTheme;
      const { readWebsiteTheme } = await import("./firestore-repository");
      return readWebsiteTheme(uid);
    },
    retry: 1,
    refetchOnMount: "always",
  });
  const saved = preference.data ?? cachedWebsiteTheme(uid);
  const saving = !!pending && pending.uid === uid;
  const active = saving ? pending.theme : uid && draft?.uid === uid ? draft.theme : saved;
  useLayoutEffect(() => {
    if (loading) return;
    const root = document.documentElement;
    root.dataset["websiteTheme"] = active;
    root.classList.toggle("dark", active !== "soft-light");
    if (uid && preference.data) rememberWebsiteTheme(uid, preference.data);
  }, [loading, uid, active, preference.data]);

  const preview = useCallback(
    (theme: WebsiteTheme | null) => setDraft(uid && theme ? { uid, theme } : null),
    [uid],
  );
  async function apply(theme = active) {
    if (saving) return;
    setDraft(null);
    if (!uid) {
      rememberWebsiteTheme(uid, theme);
      client.setQueryData(key, theme);
      return;
    }
    setPending({ uid, theme });
    try {
      await client.cancelQueries({ queryKey: key });
      const { writeWebsiteTheme } = await import("./firestore-repository");
      await writeWebsiteTheme(uid, theme);
      rememberWebsiteTheme(uid, theme);
      client.setQueryData(key, theme);
      client.removeQueries({ queryKey: ["website-theme", undefined], exact: true });
    } finally {
      setPending(null);
    }
  }
  return (
    <AppearanceContext.Provider value={{ saved, active, preview, apply, saving }}>
      {children}
    </AppearanceContext.Provider>
  );
}
