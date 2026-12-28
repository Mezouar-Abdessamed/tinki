import { createServerFn } from "@tanstack/react-start";

import { normalizeOgUsername } from "@/lib/og-image-logic";
import { DEFAULT_PUBLIC_APP_ORIGIN, type Profile } from "@/lib/profiles";
import {
  buildFallbackPublicProfileMeta,
  buildLoadedPublicProfileMeta,
  normalizeRestProfileRecord,
  type PublicProfileOgMeta,
} from "@/lib/public-profile-bundle";
import { normalizeSocialLinkSettings } from "@/lib/social-link-settings";

export type { PublicProfileBundle, PublicProfileOgMeta } from "@/lib/public-profile-bundle";

function resolveRequestOrigin(request: Request | undefined): string {
  const envAppUrl = process.env["APP_URL"]?.trim().replace(/\/+$/, "");
  if (envAppUrl) return envAppUrl;
  if (!request) return DEFAULT_PUBLIC_APP_ORIGIN;

  try {
    const url = new URL(request.url);
    const forwardedHost = (request.headers.get("x-forwarded-host") ?? "").split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host")?.trim() || url.host;
    const forwardedProto = (request.headers.get("x-forwarded-proto") ?? "")
      .split(",")[0]
      ?.trim()
      .toLowerCase();
    const protocol = forwardedProto || url.protocol.replace(/:$/, "") || "https";
    return `${protocol}://${host}`.replace(/\/+$/, "");
  } catch {
    return DEFAULT_PUBLIC_APP_ORIGIN;
  }
}

export const fetchPublicProfileOgMeta = createServerFn({ method: "GET" })
  .inputValidator((input: { username: string }) => ({
    username: typeof input?.username === "string" ? input.username : "",
  }))
  .handler(async ({ data }): Promise<PublicProfileOgMeta> => {
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const requestOrigin = resolveRequestOrigin(request);
    const clean = normalizeOgUsername(data.username);

    if (!clean) {
      return buildFallbackPublicProfileMeta(data.username, requestOrigin, "not_found");
    }

    try {
      if (
        process.env["NODE_ENV"] !== "production" &&
        process.env["ENABLE_LOCAL_STORE"] === "true"
      ) {
        const { getStore, isLocalStoreEnabled } =
          await import("@/server/local-fallback-store.server");
        if (isLocalStoreEnabled()) {
          const store = getStore();
          const localProfile = store.getProfileByUsername(clean);
          if (!localProfile) {
            return buildFallbackPublicProfileMeta(clean, requestOrigin, "not_found");
          }
          const profile = normalizeRestProfileRecord(
            localProfile.id,
            localProfile as unknown as Record<string, unknown>,
          ) as Profile & { verified: boolean };
          const customLinks = store.listCustomLinks(localProfile.id, true);
          const rawSocialSettings = store.listSocialLinkSettings(localProfile.id);
          return buildLoadedPublicProfileMeta(
            {
              profile,
              customLinks,
              socialLinkSettings: normalizeSocialLinkSettings(localProfile.id, rawSocialSettings),
              decoration: { iconId: null, iconColor: null },
              verifiedBadgeColor: null,
            },
            rawSocialSettings,
            requestOrigin,
          );
        }
      }

      const { fetchPublicProfileBundleRest } =
        await import("@/server/firestore-public-rest.server");
      const fetched = await fetchPublicProfileBundleRest(clean);
      if (!fetched) {
        return buildFallbackPublicProfileMeta(clean, requestOrigin, "not_found");
      }

      return buildLoadedPublicProfileMeta(fetched.bundle, fetched.rawSocialSettings, requestOrigin);
    } catch {
      return buildFallbackPublicProfileMeta(clean, requestOrigin, "error");
    }
  });
