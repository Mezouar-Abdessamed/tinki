import { FetchProvider, _castAuth } from "@firebase/auth/internal";
import { getApp, getApps } from "firebase/app";
import {
  GoogleAuthProvider,
  OAuthProvider,
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  verifyPasswordResetCode,
  type Auth,
  type User,
} from "firebase/auth";

import {
  ApiError,
  apiFetch,
  authApi,
  notifyAuthListeners,
  type AuthSession,
} from "@/lib/api-client";
import type { CustomLink, CustomLinkType } from "@/lib/custom-links";
import {
  checkUsernameAvailableFirestore,
  createCustomLinkFirestore,
  createProfileFirestore,
  fetchProfileByIdFirestore,
  getFirebaseClientAuth,
  saveSocialLinkSettingsFirestore,
  syncFirebaseAccountDoc,
  uploadMediaFirestore,
} from "@/lib/firestore-repository";
import {
  OAUTH_REDIRECT_PENDING_KEY,
  buildEmailVerificationContinueUrl,
  buildSessionFromFirebaseUser,
  extractFirebaseAuthErrorCode,
  hasPendingOAuthRedirect,
  isFirebaseAuthorizedDomain,
  isIosInAppBrowser,
  isIosStandaloneMode,
  mapFirebaseAuthError,
  mergeSessionWithFirebaseUser,
  shouldFallbackToGoogleRedirect,
  toFirebaseProxyUrl,
} from "@/lib/firebase-auth-helpers";
import type { Profile } from "@/lib/profiles";
import type { SocialLinkSetting } from "@/lib/social-link-settings";
import { saveFirebaseUser } from "@/lib/firebase-user";
import { clearAnalyticsCache } from "@/lib/analytics-cache";

export { buildSessionFromFirebaseUser };

const DIRECT_FETCH_TIMEOUT_MS = 6_000;
const PENDING_VERIFICATION_STORAGE_KEY = "tinki_pending_verification";
let fetchProviderConfigured = false;
let warmUpPromise: Promise<void> | null = null;
let googleDomainAuthorized: boolean | null = null;
let pendingRedirectCompletion: Promise<AuthSession | null> | null = null;
const migrationInFlight = new Map<string, Promise<void>>();
const syncedAccountUids = new Set<string>();

function createResilientFirebaseFetch(): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const proxyUrl = toFirebaseProxyUrl(rawUrl);

    if (!proxyUrl || typeof window === "undefined") {
      return fetch(input, init);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), DIRECT_FETCH_TIMEOUT_MS);
    const upstreamSignal = init?.signal;
    const onUpstreamAbort = () => controller.abort();
    if (upstreamSignal) {
      if (upstreamSignal.aborted) {
        controller.abort();
      } else {
        upstreamSignal.addEventListener("abort", onUpstreamAbort, { once: true });
      }
    }

    try {
      const response = await window.fetch(input, {
        ...init,
        signal: controller.signal,
      });
      if (response.status < 500) {
        return response;
      }
    } catch {
      /* direct Google Auth API call failed or timed out — fall back to same-origin proxy */
    } finally {
      window.clearTimeout(timeoutId);
      if (upstreamSignal) {
        upstreamSignal.removeEventListener("abort", onUpstreamAbort);
      }
    }

    const proxyInit: RequestInit = {
      credentials: "same-origin",
      ...(init?.method ? { method: init.method } : {}),
      ...(init?.headers ? { headers: init.headers } : {}),
      ...(init?.body !== undefined ? { body: init.body } : {}),
      ...(init?.signal ? { signal: init.signal } : {}),
    };
    return window.fetch(proxyUrl, proxyInit);
  };
}

function ensureFetchProviderConfigured() {
  if (fetchProviderConfigured || typeof window === "undefined") return;
  fetchProviderConfigured = true;
  FetchProvider.initialize(createResilientFirebaseFetch(), window.Headers, window.Response);
}

export function getFirebaseAuth(): Auth {
  ensureFetchProviderConfigured();
  return getFirebaseClientAuth();
}

function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return provider;
}

function createAppleProvider(): OAuthProvider {
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  return provider;
}

async function migrateMediaAssetToFirestore(
  bucket: "avatars" | "covers" | "backgrounds",
  rawPath: string | null | undefined,
  targetUid: string,
): Promise<string | null> {
  if (!rawPath) return null;
  if (rawPath.startsWith("/") || /^(https?:|blob:|data:)/i.test(rawPath)) {
    return rawPath;
  }
  const parts = rawPath.split("/");
  if (parts.length !== 2 || !parts[1]) return rawPath;
  const targetPath = `${targetUid}/${parts[1]}`;
  try {
    const res = await fetch(`/media/${bucket}/${rawPath}`, { credentials: "include" });
    if (!res.ok) return targetPath;
    const blob = await res.blob();
    if (blob.size > 0) {
      await uploadMediaFirestore(bucket, targetPath, blob, blob.type || "application/octet-stream");
    }
    return targetPath;
  } catch {
    return rawPath;
  }
}

async function migrateLegacyServerProfileIfMissing(
  fbUser: User,
  serverUserId: string,
  localStoreAvailable = false,
): Promise<void> {
  const existingFs = await fetchProfileByIdFirestore(fbUser.uid).catch(() => null);
  if (existingFs) {
    await syncFirebaseAccountDoc(fbUser, existingFs.username).catch(() => undefined);
    return;
  }

  await syncFirebaseAccountDoc(fbUser, null).catch(() => undefined);
  if (!localStoreAvailable) return;

  try {
    const { profile: legacyProfile } = await apiFetch<{ profile: Profile | null }>(
      "/api/profiles/me",
    );
    if (!legacyProfile || !legacyProfile.username) return;

    const migratedAvatar = await migrateMediaAssetToFirestore(
      "avatars",
      legacyProfile.avatar_path,
      fbUser.uid,
    );
    const migratedCover = await migrateMediaAssetToFirestore(
      "covers",
      legacyProfile.cover_photo_path,
      fbUser.uid,
    );
    const migratedBgImage = await migrateMediaAssetToFirestore(
      "backgrounds",
      legacyProfile.page_background_image_url,
      fbUser.uid,
    );
    const migratedBgVideo = await migrateMediaAssetToFirestore(
      "backgrounds",
      legacyProfile.page_background_video_url,
      fbUser.uid,
    );

    const created = await createProfileFirestore(legacyProfile.username, {
      ...legacyProfile,
      id: fbUser.uid,
      avatar_path: migratedAvatar,
      cover_photo_path: migratedCover,
      page_background_image_url: migratedBgImage,
      page_background_video_url: migratedBgVideo,
    });

    const sourceId = legacyProfile.id || serverUserId;
    const [{ links }, { settings }] = await Promise.all([
      apiFetch<{ links: CustomLink[] }>(
        `/api/profiles/${encodeURIComponent(sourceId)}/custom-links`,
      ).catch(() => ({ links: [] as CustomLink[] })),
      apiFetch<{ settings: SocialLinkSetting[] }>(
        `/api/profiles/${encodeURIComponent(sourceId)}/social-settings`,
      ).catch(() => ({ settings: [] as SocialLinkSetting[] })),
    ]);

    for (const link of links) {
      await createCustomLinkFirestore({
        name: link.name,
        url: link.url,
        icon: link.icon,
        link_type: (link.link_type as CustomLinkType) || "link",
        position: link.position,
        enabled: link.enabled,
      }).catch(() => undefined);
    }

    if (settings.length > 0) {
      await saveSocialLinkSettingsFirestore(
        settings.map((s) => ({
          ...s,
          profile_id: created.id,
        })),
      ).catch(() => undefined);
    }
  } catch {
    /* legacy migration is best-effort */
  }
}

function scheduleBackgroundFirebaseSync(
  fbUser: User,
  immediateSession: AuthSession,
  options?: { forceAccountSync?: boolean },
): void {
  const uid = fbUser.uid;
  const forceAccountSync = options?.forceAccountSync === true;
  if (!forceAccountSync && (syncedAccountUids.has(uid) || migrationInFlight.has(uid))) {
    return;
  }
  if (migrationInFlight.has(uid)) {
    return;
  }

  const task = (async () => {
    const localAvailable = (await authApi.isLocalStoreAvailable?.().catch(() => false)) === true;
    if (localAvailable) {
      try {
        const idToken = await fbUser.getIdToken();
        const serverSession = await authApi.signInWithGoogle(idToken);
        const merged = mergeSessionWithFirebaseUser(serverSession, fbUser);
        notifyAuthListeners(merged);
      } catch {
        /* keep immediate Firebase client session */
      }
    }

    await migrateLegacyServerProfileIfMissing(fbUser, immediateSession.user.id, localAvailable);
    syncedAccountUids.add(uid);
  })()
    .catch(() => undefined)
    .finally(() => {
      migrationInFlight.delete(uid);
    });

  migrationInFlight.set(uid, task);
}

export async function syncSessionFromFirebaseUser(
  fbUser: User,
  options?: { forceAccountSync?: boolean },
): Promise<AuthSession> {
  const immediateSession = buildSessionFromFirebaseUser(fbUser);
  notifyAuthListeners(immediateSession);
  scheduleBackgroundFirebaseSync(fbUser, immediateSession, options);
  return immediateSession;
}

export async function refreshCurrentFirebaseSession(): Promise<AuthSession | null> {
  const auth = getFirebaseAuth();
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return authApi.getSession();
  }
  await fbUser.reload().catch(() => undefined);
  return syncSessionFromFirebaseUser(fbUser, { forceAccountSync: true });
}

export function storePendingVerificationState(email: string, username: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      PENDING_VERIFICATION_STORAGE_KEY,
      JSON.stringify({ email, username }),
    );
  } catch {
    /* ignore storage errors */
  }
}

export function readPendingVerificationState(): { email?: string; username?: string } {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(PENDING_VERIFICATION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { email?: unknown; username?: unknown };
    return {
      ...(typeof parsed.email === "string" && parsed.email ? { email: parsed.email } : {}),
      ...(typeof parsed.username === "string" && parsed.username
        ? { username: parsed.username }
        : {}),
    };
  } catch {
    return {};
  }
}

export function clearPendingVerificationState() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_VERIFICATION_STORAGE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

async function sendVerificationEmailWithFallback(
  user: User,
  email: string,
  username?: string,
): Promise<void> {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (origin) {
    try {
      await sendEmailVerification(user, {
        url: buildEmailVerificationContinueUrl(origin, email, username),
        handleCodeInApp: false,
      });
      return;
    } catch (error: unknown) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code: unknown }).code)
          : "";
      if (code !== "auth/unauthorized-continue-uri" && code !== "auth/invalid-continue-uri") {
        throw error;
      }
    }
  }
  await sendEmailVerification(user);
}

export function warmUpFirebaseAuth(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (warmUpPromise) return warmUpPromise;

  warmUpPromise = (async () => {
    try {
      const auth = getFirebaseAuth();
      // Check public settings before initializing the popup so an unauthorized
      // address cannot leave the button waiting on Firebase's hidden iframe.
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), DIRECT_FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(
          `https://identitytoolkit.googleapis.com/v1/projects?key=${encodeURIComponent(auth.config.apiKey)}`,
          { signal: controller.signal },
        );
        if (response.ok) {
          const settings = (await response.json()) as { authorizedDomains?: unknown };
          googleDomainAuthorized = isFirebaseAuthorizedDomain(
            window.location.hostname,
            settings.authorizedDomains,
          );
        }
      } catch {
        // Unknown settings must not block Firebase's normal sign-in flow.
      } finally {
        window.clearTimeout(timeoutId);
      }
      if (googleDomainAuthorized === false) return;
      const internal = _castAuth(auth) as unknown as {
        _popupRedirectResolver?: {
          _initialize?: (targetAuth: unknown) => Promise<unknown>;
        } | null;
      };
      await internal._popupRedirectResolver?._initialize?.(auth);
    } catch {
      warmUpPromise = null;
    }
  })();

  return warmUpPromise;
}

function safeSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function markOAuthRedirectPending(): void {
  pendingRedirectCompletion = null;
  try {
    safeSessionStorage()?.setItem(OAUTH_REDIRECT_PENDING_KEY, "1");
  } catch {
    /* ignore storage errors */
  }
}

function clearOAuthRedirectPending(): void {
  try {
    safeSessionStorage()?.removeItem(OAUTH_REDIRECT_PENDING_KEY);
  } catch {
    /* ignore storage errors */
  }
}

function readNavigatorEnvironment() {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return {
      userAgent: "",
      maxTouchPoints: 0,
      platform: "",
      navigatorStandalone: false,
      displayModeStandalone: false,
    };
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  const displayModeStandalone =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(display-mode: standalone)").matches
      : false;
  return {
    userAgent: nav.userAgent ?? "",
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    platform: nav.platform ?? "",
    navigatorStandalone: nav.standalone === true,
    displayModeStandalone,
  };
}

export function isCurrentIosInAppBrowser(): boolean {
  const env = readNavigatorEnvironment();
  return isIosInAppBrowser(env.userAgent, env.maxTouchPoints, env.platform);
}

export function isCurrentIosStandaloneMode(): boolean {
  const env = readNavigatorEnvironment();
  return isIosStandaloneMode(
    env.userAgent,
    env.navigatorStandalone,
    env.displayModeStandalone,
    env.maxTouchPoints,
    env.platform,
  );
}

export async function completeGoogleRedirectIfPending(): Promise<AuthSession | null> {
  if (typeof window === "undefined") return null;
  const storage = safeSessionStorage();
  const search = window.location?.search ?? "";
  if (!hasPendingOAuthRedirect(storage, search)) {
    return pendingRedirectCompletion ?? null;
  }
  if (pendingRedirectCompletion) {
    clearOAuthRedirectPending();
    return pendingRedirectCompletion;
  }
  clearOAuthRedirectPending();
  const task = (async () => {
    try {
      const auth = getFirebaseAuth();
      const result = await getRedirectResult(auth);
      if (result) {
        return await syncSessionFromFirebaseUser(result.user);
      }
      if (auth.currentUser) {
        return await syncSessionFromFirebaseUser(auth.currentUser);
      }
      return null;
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      if (mapped.isCancelled) return null;
      throw new Error(mapped.message);
    }
  })();
  pendingRedirectCompletion = task;
  try {
    return await task;
  } finally {
    if (pendingRedirectCompletion === task) {
      // Allow subsequent redirect attempts while keeping concurrent callers deduplicated.
      queueMicrotask(() => {
        if (pendingRedirectCompletion === task) {
          pendingRedirectCompletion = null;
        }
      });
    }
  }
}

function isTopLevelWindow(): boolean {
  try {
    return typeof window !== "undefined" && window.self === window.top;
  } catch {
    return false;
  }
}

export async function signInWithGooglePopup(): Promise<AuthSession> {
  if (isCurrentIosInAppBrowser()) {
    throw new Error(
      "Google blocks sign-in inside in-app browsers. Tap the menu and choose Open in Safari to sign in with Google",
    );
  }

  // Validate at attempt time: the warm-up result can predate a newly authorized domain.
  const auth = getFirebaseAuth();
  const provider = createGoogleProvider();

  // Firebase Auth's popup helper returns AuthPopup(null) on iOS Home Screen PWAs,
  // leaving the sign-in button stuck spinning. Use the redirect flow directly there.
  if (isCurrentIosStandaloneMode() && isTopLevelWindow()) {
    markOAuthRedirectPending();
    await signInWithRedirect(auth, provider);
    return new Promise<AuthSession>(() => {});
  }

  try {
    const result = await signInWithPopup(auth, provider);
    return await syncSessionFromFirebaseUser(result.user);
  } catch (firstError: unknown) {
    const firstCode = extractFirebaseAuthErrorCode(firstError);
    const firstMapped = mapFirebaseAuthError(firstError);

    if (
      !firstMapped.isNetworkError &&
      shouldFallbackToGoogleRedirect(firstCode, isTopLevelWindow())
    ) {
      markOAuthRedirectPending();
      await signInWithRedirect(auth, provider);
      return new Promise<AuthSession>(() => {});
    }

    if (firstMapped.isNetworkError) {
      warmUpPromise = null;
      try {
        const retryResult = await signInWithPopup(auth, provider);
        return await syncSessionFromFirebaseUser(retryResult.user);
      } catch (retryError: unknown) {
        const retryCode = extractFirebaseAuthErrorCode(retryError);
        const retryMapped = mapFirebaseAuthError(retryError);
        if (shouldFallbackToGoogleRedirect(retryCode, isTopLevelWindow())) {
          markOAuthRedirectPending();
          await signInWithRedirect(auth, provider);
          return new Promise<AuthSession>(() => {});
        }
        throw new Error(retryMapped.message);
      }
    }

    throw new Error(firstMapped.message);
  }
}

export async function signInWithApplePopup(): Promise<AuthSession> {
  const auth = getFirebaseAuth();
  const provider = createAppleProvider();

  try {
    const result = await signInWithPopup(auth, provider);
    return await syncSessionFromFirebaseUser(result.user);
  } catch (firstError: unknown) {
    const firstMapped = mapFirebaseAuthError(firstError, "Apple");
    if (firstMapped.isNetworkError) {
      warmUpPromise = null;
      try {
        const retryResult = await signInWithPopup(auth, provider);
        return await syncSessionFromFirebaseUser(retryResult.user);
      } catch (retryError: unknown) {
        const retryMapped = mapFirebaseAuthError(retryError, "Apple");
        if (retryMapped.isNetworkError && isTopLevelWindow()) {
          markOAuthRedirectPending();
          await signInWithRedirect(auth, provider);
          return new Promise<AuthSession>(() => {});
        }
        throw new Error(retryMapped.message);
      }
    }

    throw new Error(firstMapped.message);
  }
}

export async function reauthenticateWithApplePopup(user: User): Promise<void> {
  ensureFetchProviderConfigured();
  const provider = createAppleProvider();

  try {
    await reauthenticateWithPopup(user, provider);
  } catch (firstError: unknown) {
    const firstMapped = mapFirebaseAuthError(firstError, "Apple");
    if (firstMapped.isNetworkError) {
      warmUpPromise = null;
      try {
        await reauthenticateWithPopup(user, provider);
        return;
      } catch (retryError: unknown) {
        throw new Error(mapFirebaseAuthError(retryError, "Apple").message);
      }
    }
    throw new Error(firstMapped.message);
  }
}

export async function reauthenticateWithGooglePopup(user: User): Promise<void> {
  ensureFetchProviderConfigured();
  const provider = createGoogleProvider();

  try {
    await reauthenticateWithPopup(user, provider);
  } catch (firstError: unknown) {
    const firstMapped = mapFirebaseAuthError(firstError);
    if (firstMapped.isNetworkError) {
      warmUpPromise = null;
      try {
        await reauthenticateWithPopup(user, provider);
        return;
      } catch (retryError: unknown) {
        throw new Error(mapFirebaseAuthError(retryError).message);
      }
    }
    throw new Error(firstMapped.message);
  }
}

export type SignupVerificationResult =
  | { status: "pending"; email: string; username: string }
  | { status: "verified"; session: AuthSession };

export async function signInWithEmailPasswordFirebase(
  email: string,
  password: string,
): Promise<AuthSession> {
  const auth = getFirebaseAuth();
  const cleanEmail = email.trim().toLowerCase();

  try {
    const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
    const firebaseUser = credential.user;
    await saveFirebaseUser(firebaseUser);
    return await syncSessionFromFirebaseUser(firebaseUser);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      String(err.code).includes("permission-denied")
    ) {
      throw new Error(
        "Your account signed in, but your information could not be saved. The site owner needs to publish the Firebase user access rules",
      );
    }
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code: unknown }).code)
        : "";
    if (
      code === "auth/too-many-requests" ||
      code === "auth/user-disabled" ||
      code === "auth/network-request-failed"
    ) {
      throw new Error(mapFirebaseAuthError(err).message);
    }

    if (await authApi.isLocalStoreAvailable()) {
      try {
        return await authApi.signInWithPassword({ email: cleanEmail, password });
      } catch (apiErr) {
        if (apiErr instanceof ApiError && apiErr.code === "email_not_verified") {
          throw apiErr;
        }
      }
    }
    throw new Error("Those details don't match an account");
  }
}

export async function signUpWithEmailPasswordFirebase(input: {
  email: string;
  password: string;
  username: string;
}): Promise<AuthSession> {
  const auth = getFirebaseAuth();
  const created = await createUserWithEmailAndPassword(
    auth,
    input.email.trim().toLowerCase(),
    input.password,
  );
  await saveFirebaseUser(created.user, input.username.trim().toLowerCase());
  const session = await syncSessionFromFirebaseUser(created.user);
  session.user.user_metadata = {
    ...session.user.user_metadata,
    username: input.username.trim().toLowerCase(),
  };
  notifyAuthListeners(session);
  return session;
}

export async function sendSignupVerificationEmail(input: {
  email: string;
  password: string;
  username: string;
}): Promise<SignupVerificationResult> {
  const auth = getFirebaseAuth();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanUsername = input.username.trim().toLowerCase();

  const usernameFree = await checkUsernameAvailableFirestore(cleanUsername);
  if (!usernameFree) {
    throw new Error("That username is already taken");
  }

  try {
    await authApi.checkSignupAvailable({
      email: cleanEmail,
      username: cleanUsername,
    });
  } catch (err) {
    if (!(err instanceof ApiError && err.code === "local_store_disabled")) {
      throw err;
    }
  }

  let firebaseUser: User;
  try {
    const created = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
    firebaseUser = created.user;
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code: unknown }).code)
        : "";
    if (code === "auth/email-already-in-use") {
      try {
        const existing = await signInWithEmailAndPassword(auth, cleanEmail, input.password);
        firebaseUser = existing.user;
        await firebaseUser.reload();
        if (firebaseUser.emailVerified) {
          const idToken = await firebaseUser.getIdToken(true);
          let session: AuthSession;
          try {
            session = await authApi.confirmEmailSignup(idToken, cleanUsername);
          } catch (confirmErr) {
            if (confirmErr instanceof ApiError && confirmErr.code === "local_store_disabled") {
              session = await syncSessionFromFirebaseUser(firebaseUser);
            } else {
              throw confirmErr;
            }
          }
          await syncFirebaseAccountDoc(firebaseUser, cleanUsername).catch(() => undefined);
          clearPendingVerificationState();
          return { status: "verified", session };
        }
      } catch {
        throw new Error("That email already has an account. Try logging in instead");
      }
    } else {
      throw new Error(mapFirebaseAuthError(error).message);
    }
  }

  try {
    await sendVerificationEmailWithFallback(firebaseUser, cleanEmail, cleanUsername);
  } catch (error: unknown) {
    throw new Error(mapFirebaseAuthError(error).message);
  }

  try {
    await authApi.registerPendingSignup({
      email: cleanEmail,
      password: input.password,
      username: cleanUsername,
    });
  } catch (err) {
    if (!(err instanceof ApiError && err.code === "local_store_disabled")) {
      throw err;
    }
  }

  storePendingVerificationState(cleanEmail, cleanUsername);
  return { status: "pending", email: cleanEmail, username: cleanUsername };
}

export async function resendSignupVerificationEmail(username?: string): Promise<string> {
  const auth = getFirebaseAuth();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("Your signup session expired. Please submit the sign-up form again");
  }
  try {
    await sendVerificationEmailWithFallback(user, user.email, username);
    return user.email;
  } catch (error: unknown) {
    throw new Error(mapFirebaseAuthError(error).message);
  }
}

export type EmailVerificationCheckResult =
  | { status: "confirmed"; session: AuthSession }
  | { status: "pending"; email?: string }
  | { status: "verified_needs_login" }
  | { status: "no_user" };

export async function checkAndCompleteEmailVerification(options?: {
  oobCode?: string;
  username?: string;
}): Promise<EmailVerificationCheckResult> {
  const auth = getFirebaseAuth();
  await auth.authStateReady();

  let appliedCode = false;
  if (options?.oobCode) {
    try {
      await applyActionCode(auth, options.oobCode);
      appliedCode = true;
    } catch (error: unknown) {
      throw new Error(mapFirebaseAuthError(error).message);
    }
  }

  const user = auth.currentUser;
  if (!user) {
    return appliedCode ? { status: "verified_needs_login" } : { status: "no_user" };
  }

  try {
    await user.reload();
  } catch (error: unknown) {
    throw new Error(mapFirebaseAuthError(error).message);
  }

  if (!user.emailVerified) {
    return {
      status: "pending",
      ...(user.email ? { email: user.email } : {}),
    };
  }

  const stored = readPendingVerificationState();
  const idToken = await user.getIdToken(true);
  const chosenUsername = options?.username ?? stored.username;
  let session: AuthSession;
  try {
    session = await authApi.confirmEmailSignup(idToken, chosenUsername);
  } catch (err) {
    if (err instanceof ApiError && err.code === "local_store_disabled") {
      session = await syncSessionFromFirebaseUser(user);
    } else {
      throw err;
    }
  }
  await syncFirebaseAccountDoc(user, chosenUsername).catch(() => undefined);
  clearPendingVerificationState();
  return { status: "confirmed", session };
}

export async function sendFirebasePasswordResetEmail(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return false;
  const auth = getFirebaseAuth();
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  try {
    if (origin) {
      try {
        await sendPasswordResetEmail(auth, cleanEmail, {
          url: `${origin}/reset-password`,
          handleCodeInApp: true,
        });
        return true;
      } catch (error: unknown) {
        const code =
          typeof error === "object" && error !== null && "code" in error
            ? String((error as { code: unknown }).code)
            : "";
        if (code !== "auth/unauthorized-continue-uri" && code !== "auth/invalid-continue-uri") {
          throw error;
        }
      }
    }
    await sendPasswordResetEmail(auth, cleanEmail);
    return true;
  } catch {
    /* never reveal whether an account exists for the supplied email */
    return false;
  }
}

export async function verifyFirebasePasswordResetCode(oobCode: string): Promise<string> {
  const auth = getFirebaseAuth();
  try {
    return await verifyPasswordResetCode(auth, oobCode);
  } catch (error: unknown) {
    throw new Error(mapFirebaseAuthError(error).message);
  }
}

export async function confirmFirebasePasswordReset(
  oobCode: string,
  newPassword: string,
): Promise<string | null> {
  const auth = getFirebaseAuth();
  let email: string | null = null;
  try {
    email = await verifyPasswordResetCode(auth, oobCode);
    await confirmPasswordReset(auth, oobCode, newPassword);
    return email;
  } catch (error: unknown) {
    throw new Error(mapFirebaseAuthError(error).message);
  }
}

export async function signOutFirebaseGoogle(): Promise<void> {
  syncedAccountUids.clear();
  clearAnalyticsCache();
  try {
    if (getApps().length === 0) return;
    await signOut(getAuth(getApp()));
  } catch {
    /* ignore sign-out cleanup errors */
  }
}
