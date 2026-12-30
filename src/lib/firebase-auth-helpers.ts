import type { AuthSession } from "@/lib/api-client";

const FIREBASE_AUTH_HOSTS = new Map<string, "identitytoolkit" | "securetoken">([
  ["https://identitytoolkit.googleapis.com", "identitytoolkit"],
  ["https://securetoken.googleapis.com", "securetoken"],
]);

const PROXY_ALLOWED_PATHS: Record<"identitytoolkit" | "securetoken", ReadonlySet<string>> = {
  identitytoolkit: new Set([
    "/v1/projects",
    "/v1/accounts:signInWithPassword",
    "/v1/accounts:signInWithIdp",
    "/v1/accounts:createAuthUri",
    "/v1/accounts:lookup",
    "/v1/accounts:update",
    "/v1/accounts:resetPassword",
  ]),
  securetoken: new Set(["/v1/token"]),
};

export const OAUTH_REDIRECT_PENDING_KEY = "tinki_oauth_redirect_pending";

export type FirebaseUserLike = {
  uid: string;
  email?: string | null;
  providerData?: ReadonlyArray<{ providerId?: string | null }> | null;
};

export function extractFirebaseProviderNames(
  providerData?: ReadonlyArray<{ providerId?: string | null }> | null,
): string[] {
  return [
    ...new Set(
      (providerData ?? [])
        .map((p) =>
          p.providerId === "password"
            ? "email"
            : p.providerId === "google.com"
              ? "google"
              : p.providerId === "apple.com"
                ? "apple"
                : (p.providerId ?? ""),
        )
        .filter(Boolean),
    ),
  ];
}

export function buildSessionFromFirebaseUser(fbUser: FirebaseUserLike): AuthSession {
  const firebaseProviders = extractFirebaseProviderNames(fbUser.providerData);
  return {
    user: {
      id: fbUser.uid,
      email: (fbUser.email ?? "").trim().toLowerCase(),
      user_metadata: {},
      identities: (firebaseProviders.length > 0 ? firebaseProviders : ["google"]).map(
        (provider) => ({ provider }),
      ),
    },
  };
}

export function mergeSessionWithFirebaseUser(
  session: AuthSession,
  fbUser: FirebaseUserLike,
): AuthSession {
  const firebaseProviders = extractFirebaseProviderNames(fbUser.providerData);
  const existingProviders = session.user.identities.map((item) => item.provider);
  const mergedProviders = [...new Set([...existingProviders, ...firebaseProviders])];
  const needsProviderSync =
    mergedProviders.length !== existingProviders.length ||
    mergedProviders.some((p, i) => existingProviders[i] !== p);

  if (session.user.id === fbUser.uid && !needsProviderSync) {
    return session;
  }

  return {
    ...session,
    user: {
      ...session.user,
      id: fbUser.uid,
      identities: mergedProviders.map((provider) => ({ provider })),
    },
  };
}

export function hasPendingOAuthRedirect(
  storage?: Pick<Storage, "getItem"> | null,
  search = "",
): boolean {
  try {
    if (storage?.getItem(OAUTH_REDIRECT_PENDING_KEY) === "1") {
      return true;
    }
  } catch {
    /* ignore storage errors */
  }
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    return params.has("state") && params.has("code");
  } catch {
    return false;
  }
}

export function toFirebaseProxyUrl(inputUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(inputUrl);
  } catch {
    return null;
  }

  const service = FIREBASE_AUTH_HOSTS.get(parsed.origin);
  if (!service) return null;
  if (!PROXY_ALLOWED_PATHS[service].has(parsed.pathname)) return null;

  return `/api/firebase-proxy/${service}${parsed.pathname}${parsed.search}`;
}

export function buildEmailVerificationContinueUrl(
  origin: string,
  email: string,
  username?: string,
): string {
  const url = new URL("/verify-email", origin);
  url.searchParams.set("email", email);
  if (username) {
    url.searchParams.set("username", username);
  }
  return url.toString();
}

export type MappedFirebaseAuthError = {
  message: string;
  isCancelled: boolean;
  isNetworkError: boolean;
};

// Mirror Firebase's exact-domain and subdomain matching, not substring matching.
export function isFirebaseAuthorizedDomain(hostname: string, domains: unknown): boolean | null {
  if (!Array.isArray(domains) || !domains.every((domain) => typeof domain === "string")) {
    return null;
  }
  const host = hostname.toLowerCase();
  return domains.some((domain: string) => {
    const allowed = domain.toLowerCase();
    return host === allowed || host.endsWith(`.${allowed}`);
  });
}

const IOS_IN_APP_BROWSER_RE =
  /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|TikTok|BytedanceWebview|musical_ly|ByteLocale|Snapchat|Twitter|LinkedInApp|Line\/|WhatsApp|Telegram|Pinterest|Reddit|Discord|GSA\/|Outlook-iOS/i;

const IOS_NAMED_BROWSER_RE = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|Brave|Safari\//i;

export function isIosDevice(userAgent = "", maxTouchPoints = 0, platform = ""): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true;
  if (/Macintosh/i.test(userAgent) && /Mobile/i.test(userAgent)) return true;
  return platform === "MacIntel" && maxTouchPoints > 1;
}

export function isIosStandaloneMode(
  userAgent = "",
  navigatorStandalone = false,
  displayModeStandalone = false,
  maxTouchPoints = 0,
  platform = "",
): boolean {
  if (!isIosDevice(userAgent, maxTouchPoints, platform)) return false;
  return navigatorStandalone === true || displayModeStandalone === true;
}

export function isIosInAppBrowser(userAgent = "", maxTouchPoints = 0, platform = ""): boolean {
  if (!isIosDevice(userAgent, maxTouchPoints, platform)) return false;
  if (IOS_IN_APP_BROWSER_RE.test(userAgent)) return true;
  // Generic embedded WKWebView on iOS omits "Safari/" and known browser tokens.
  return /AppleWebKit/i.test(userAgent) && !IOS_NAMED_BROWSER_RE.test(userAgent);
}

export function extractFirebaseAuthErrorCode(error: unknown): string {
  return typeof error === "object" && error !== null && "code" in error
    ? String((error as { code: unknown }).code)
    : "";
}

export function shouldFallbackToGoogleRedirect(
  errorCode: string,
  isTopLevel: boolean,
  isIos = false,
): boolean {
  if (!isTopLevel || isIos) return false;
  return errorCode === "auth/network-request-failed";
}

export function mapFirebaseAuthError(
  error: unknown,
  providerLabel: "Google" | "Apple" | "Email" = "Google",
  options?: { isIos?: boolean },
): MappedFirebaseAuthError {
  const code = extractFirebaseAuthErrorCode(error);

  if (code === "auth/popup-blocked") {
    const isIos =
      options?.isIos !== undefined
        ? options.isIos
        : typeof navigator !== "undefined"
          ? isIosDevice(
              navigator.userAgent ?? "",
              navigator.maxTouchPoints ?? 0,
              navigator.platform ?? "",
            )
          : false;
    return {
      message: isIos
        ? "Pop-up was blocked. Allow pop-ups in Safari settings or open this page in Safari, or sign in with email instead"
        : "Pop-up was blocked. Allow pop-ups and try again, or sign in with email",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return {
      message:
        providerLabel === "Apple" ? "Apple sign-in was cancelled" : "Google sign-in was cancelled",
      isCancelled: true,
      isNetworkError: false,
    };
  }
  if (code === "auth/unauthorized-domain") {
    // Name the exact address: the editor preview, the shared preview and the
    // published site each run on a different hostname that must be authorized.
    const host = typeof window !== "undefined" ? window.location.hostname : "";
    return {
      message: host
        ? `${providerLabel} sign-in is not available on this address yet. The site owner needs to add ${host} to the authorized domains in Firebase Authentication`
        : `${providerLabel} sign-in is not available on this address yet. The site owner needs to authorize this domain in Firebase Authentication`,
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/operation-not-allowed") {
    if (providerLabel === "Apple") {
      return {
        message:
          "Apple sign-in is not enabled yet in Firebase Authentication. Enable the Apple provider in Firebase Console (with your Apple Services ID, Team ID, Key ID, and private key), or use Sign in with Google above.",
        isCancelled: false,
        isNetworkError: false,
      };
    }
    return {
      message:
        "Email/Password sign-up is not enabled yet in Firebase Authentication. Enable the Email/Password provider in Firebase Console, or use Sign in with Google below.",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/email-already-in-use") {
    return {
      message: "That email already has an account. Try logging in instead",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/invalid-email") {
    return {
      message: "Please enter a valid email address",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/weak-password") {
    return {
      message: "Password should be at least 8 characters",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/expired-action-code" || code === "auth/invalid-action-code") {
    return {
      message: "That confirmation link has expired or was already used. Request a new email below",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/network-request-failed") {
    return {
      message:
        "Could not reach authentication service. Check your connection or disable any script or tracker blocker for Google and Firebase, then try again",
      isCancelled: false,
      isNetworkError: true,
    };
  }
  if (code === "auth/web-storage-unsupported") {
    return {
      message:
        "Safari is blocking storage needed for Google sign-in. Open this page in a regular tab (not Private Browsing), or turn off Prevent Cross-Site Tracking in Settings → Safari",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/operation-not-supported-in-this-environment") {
    return {
      message:
        "Google sign-in is not supported in this browser view. Open this page in Safari and try again",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/internal-error") {
    return {
      message:
        "Sign-in could not finish. On iPhone, try opening this page in a regular Safari tab and turning off Prevent Cross-Site Tracking in Settings → Safari",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/too-many-requests") {
    return {
      message: "Too many attempts. Please wait a minute and try again",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/user-disabled") {
    return {
      message: "This account has been disabled",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (
    code === "auth/wrong-password" ||
    code === "auth/invalid-credential" ||
    code === "auth/invalid-login-credentials" ||
    code === "auth/user-not-found"
  ) {
    return {
      message: "Those details don't match an account",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/requires-recent-login") {
    return {
      message: "Please log in again before making this security change",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/user-mismatch") {
    return {
      message: "Signed-in account does not match. Please log in again",
      isCancelled: false,
      isNetworkError: false,
    };
  }
  if (code === "auth/account-exists-with-different-credential") {
    return {
      message: "An account already exists with this email using another sign-in method",
      isCancelled: false,
      isNetworkError: false,
    };
  }

  return {
    message:
      error instanceof Error && !error.message.startsWith("Firebase:")
        ? error.message
        : "Authentication didn't work. Please try again",
    isCancelled: false,
    isNetworkError: false,
  };
}
