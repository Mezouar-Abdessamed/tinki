import firebaseConfig from "../../firebase-applet-config.json";
import type { AppTableRow } from "@/lib/database-types";
import type { Profile } from "@/lib/profiles";
import {
  normalizeRestCustomLinkRecord,
  normalizeRestProfileRecord,
  type PublicProfileBundle,
} from "@/lib/public-profile-bundle";
import {
  DEFAULT_PUBLIC_PAGE_STATUS,
  isPublicPageCurrentlyDisabled,
  normalizePublicPageStatus,
  PUBLIC_PAGE_STATUS_COLLECTION,
  type PublicPageStatus,
} from "@/lib/public-page-status-logic";
import { normalizeSocialLinkSettings } from "@/lib/social-link-settings";
import { StoreError } from "./local-fallback-store.server";
import {
  defaultMediaCache,
  invalidateMediaCacheForUser,
  type MediaByteCache,
} from "./media-cache.server";

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

type FirestoreDocument = {
  name?: string;
  fields?: Record<string, FirestoreValue>;
};

function firestoreBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return null;
  if ("nullValue" in val) return null;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number.parseInt(val.integerValue, 10);
  if ("doubleValue" in val) return val.doubleValue;
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) return (val.arrayValue.values ?? []).map(decodeValue);
  if ("mapValue" in val) return decodeFields(val.mapValue.fields ?? {});
  return null;
}

function decodeFields(fields: Record<string, FirestoreValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeValue(v);
  }
  return out;
}

async function fetchFirestoreDocRest(
  docPath: string,
  bearerToken?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown> | null> {
  let res: Response;
  try {
    const cleanPath = docPath.replace(/^\/+/, "");
    const url = `${firestoreBaseUrl()}/${cleanPath}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const headers: Record<string, string> = {};
    if (bearerToken) headers["Authorization"] = `Bearer ${bearerToken}`;
    res = await fetchImpl(url, {
      headers,
      signal: AbortSignal.timeout(8_000),
    });
  } catch (err) {
    console.error("[FirestoreREST] Network error fetching document:", docPath, err);
    throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
  }

  if (res.status === 404) return null;
  if (!res.ok) {
    console.error("[FirestoreREST] Error fetching document:", docPath, res.status);
    throw new StoreError("Firestore request failed", 502, "firestore_unavailable");
  }
  const body = (await res.json()) as FirestoreDocument;
  if (!body.fields) return null;
  return decodeFields(body.fields);
}

async function runFirestoreStructuredQueryRest(
  collectionId: string,
  fieldPath: string,
  value: string,
  bearerToken?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  return runFirestoreSubcollectionQueryRest(
    "",
    collectionId,
    {
      fieldFilter: {
        field: { fieldPath },
        op: "EQUAL",
        value: { stringValue: value },
      },
    },
    bearerToken,
    fetchImpl,
  );
}

async function runFirestoreSubcollectionQueryRest(
  parentDocPath: string,
  collectionId: string,
  whereClause?: Record<string, unknown>,
  bearerToken?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  let res: Response;
  try {
    const base = firestoreBaseUrl();
    const cleanParent = parentDocPath.replace(/^\/+/, "");
    const targetPrefix = cleanParent ? `${base}/${cleanParent}` : base;
    const url = `${targetPrefix}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (bearerToken) headers["Authorization"] = `Bearer ${bearerToken}`;
    const structuredQuery: Record<string, unknown> = {
      from: [{ collectionId }],
    };
    if (whereClause) {
      structuredQuery["where"] = whereClause;
    }
    res = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ structuredQuery }),
      signal: AbortSignal.timeout(8_000),
    });
  } catch (err) {
    console.error("[FirestoreREST] Network error querying collection:", collectionId, err);
    throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
  }

  if (!res.ok) {
    console.error("[FirestoreREST] Error querying collection:", collectionId, res.status);
    throw new StoreError("Firestore query failed", 502, "firestore_unavailable");
  }
  const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
  const out: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of rows) {
    if (!row.document?.fields || !row.document.name) continue;
    const docId = row.document.name.split("/").pop() ?? "";
    out.push({ id: docId, data: decodeFields(row.document.fields) });
  }
  return out;
}

export async function getUsernameClaimRest(
  username: string,
  fetchImpl?: typeof fetch,
): Promise<{ owner_id: string } | null> {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,20}$/.test(clean)) return null;
  const data = await fetchFirestoreDocRest(
    `usernames/${encodeURIComponent(clean)}`,
    undefined,
    fetchImpl,
  );
  if (!data || typeof data["owner_id"] !== "string") return null;
  return { owner_id: data["owner_id"] };
}

export async function getProfileByIdRest(
  profileId: string,
  fetchImpl?: typeof fetch,
): Promise<(Profile & { verified: boolean }) | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(profileId)) return null;
  const data = await fetchFirestoreDocRest(
    `profiles/${encodeURIComponent(profileId)}`,
    undefined,
    fetchImpl,
  );
  if (!data || typeof data["username"] !== "string") return null;
  return normalizeRestProfileRecord(profileId, data);
}

export async function getProfileByUsernameRest(
  username: string,
  fetchImpl?: typeof fetch,
): Promise<(Profile & { verified: boolean }) | null> {
  const claim = await getUsernameClaimRest(username, fetchImpl);
  if (claim?.owner_id) {
    return getProfileByIdRest(claim.owner_id, fetchImpl);
  }
  return null;
}

export async function listCustomLinksRest(
  profileId: string,
  enabledOnly = false,
  fetchImpl?: typeof fetch,
  bearerToken?: string,
): Promise<AppTableRow<"custom_links">[]> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(profileId)) return [];
  const whereClause = enabledOnly
    ? {
        fieldFilter: {
          field: { fieldPath: "enabled" },
          op: "EQUAL",
          value: { booleanValue: true },
        },
      }
    : undefined;
  const rows = await runFirestoreSubcollectionQueryRest(
    `profiles/${encodeURIComponent(profileId)}`,
    "custom_links",
    whereClause,
    bearerToken,
    fetchImpl,
  );
  return rows
    .map((r) => normalizeRestCustomLinkRecord(r.id, r.data))
    .filter((l) => !enabledOnly || Boolean(l.enabled))
    .sort(
      (a, b) =>
        Number(a.position ?? 0) - Number(b.position ?? 0) ||
        a.created_at.localeCompare(b.created_at),
    );
}

export async function listSocialLinkSettingsRest(
  profileId: string,
  fetchImpl?: typeof fetch,
  bearerToken?: string,
): Promise<AppTableRow<"social_link_settings">[]> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(profileId)) return [];
  const rows = await runFirestoreSubcollectionQueryRest(
    `profiles/${encodeURIComponent(profileId)}`,
    "social_link_settings",
    undefined,
    bearerToken,
    fetchImpl,
  );
  return rows
    .map((r) => ({
      ...(r.data as unknown as AppTableRow<"social_link_settings">),
      id: r.id,
    }))
    .sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
}

export async function fetchPublicPageStatusRest(
  profileId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PublicPageStatus> {
  if (!profileId || !/^[a-zA-Z0-9_-]{1,128}$/.test(profileId)) {
    return DEFAULT_PUBLIC_PAGE_STATUS;
  }
  const doc = await fetchFirestoreDocRest(
    `${PUBLIC_PAGE_STATUS_COLLECTION}/${encodeURIComponent(profileId)}`,
    undefined,
    fetchImpl,
  ).catch(() => null);
  return normalizePublicPageStatus(doc);
}

export async function fetchPublicProfileBundleRest(
  username: string,
  fetchImpl?: typeof fetch,
): Promise<{
  bundle: PublicProfileBundle;
  rawSocialSettings: AppTableRow<"social_link_settings">[];
} | null> {
  const profile = await getProfileByUsernameRest(username, fetchImpl);
  if (!profile) return null;

  const statusResult = await fetchPublicPageStatusRest(profile.id, fetchImpl);
  if (isPublicPageCurrentlyDisabled(statusResult)) {
    return {
      bundle: {
        profile,
        customLinks: [],
        socialLinkSettings: [],
        decoration: { iconId: null, iconColor: null },
        verifiedBadgeColor: null,
        publicPageStatus: statusResult,
      },
      rawSocialSettings: [],
    };
  }

  const [linksResult, settingsResult, decorationResult, badgeResult] = await Promise.allSettled([
    listCustomLinksRest(profile.id, true, fetchImpl),
    listSocialLinkSettingsRest(profile.id, fetchImpl),
    fetchProfileDecorationRest(profile.id, fetchImpl),
    profile.verified ? fetchVerifiedBadgeColorRest(profile.id, fetchImpl) : Promise.resolve(null),
  ]);

  const customLinks = linksResult.status === "fulfilled" ? linksResult.value : [];
  const rawSocialSettings = settingsResult.status === "fulfilled" ? settingsResult.value : [];
  const decoration =
    decorationResult.status === "fulfilled"
      ? decorationResult.value
      : { iconId: null, iconColor: null };
  const verifiedBadgeColor = badgeResult.status === "fulfilled" ? badgeResult.value : null;

  return {
    bundle: {
      profile,
      customLinks,
      socialLinkSettings: normalizeSocialLinkSettings(profile.id, rawSocialSettings),
      decoration,
      verifiedBadgeColor,
      publicPageStatus: statusResult,
    },
    rawSocialSettings,
  };
}

export function mediaDocIdFromPath(bucket: string, objectPath: string): string | null {
  const parts = objectPath.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const safeFile = parts[1].replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${bucket}__${parts[0]}__${safeFile}`;
}

export async function readMediaFromFirestoreRest(
  bucket: string,
  objectPath: string,
  fetchImpl?: typeof fetch,
  mediaCache?: MediaByteCache | false,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const mediaId = mediaDocIdFromPath(bucket, objectPath);
  if (!mediaId) return null;

  const cache =
    mediaCache === false
      ? null
      : (mediaCache ?? (fetchImpl === undefined || fetchImpl === fetch ? defaultMediaCache : null));
  const cacheKey = `${bucket}/${objectPath}`;

  const loadFromFirestore = async (): Promise<{ bytes: Buffer; contentType: string } | null> => {
    const [metaResult, chunk0Result] = await Promise.allSettled([
      fetchFirestoreDocRest(`media_objects/${encodeURIComponent(mediaId)}`, undefined, fetchImpl),
      fetchFirestoreDocRest(
        `media_objects/${encodeURIComponent(mediaId)}/chunks/0`,
        undefined,
        fetchImpl,
      ),
    ]);

    if (metaResult.status === "rejected") {
      throw metaResult.reason;
    }
    const meta = metaResult.value;
    if (!meta) return null;

    const chunkCount = Number(meta["chunk_count"] ?? 0);
    const contentType =
      typeof meta["content_type"] === "string" && meta["content_type"]
        ? meta["content_type"]
        : "application/octet-stream";
    if (!Number.isInteger(chunkCount) || chunkCount <= 0 || chunkCount > 20) return null;

    if (chunk0Result.status === "rejected") {
      throw chunk0Result.reason;
    }
    const chunk0 = chunk0Result.value;
    if (!chunk0 || typeof chunk0["data"] !== "string") return null;

    const firstBuffer = Buffer.from(chunk0["data"], "base64");
    if (chunkCount === 1) {
      return {
        bytes: firstBuffer,
        contentType,
      };
    }

    const remainingDocs = await Promise.all(
      Array.from({ length: chunkCount - 1 }, (_, offset) =>
        fetchFirestoreDocRest(
          `media_objects/${encodeURIComponent(mediaId)}/chunks/${offset + 1}`,
          undefined,
          fetchImpl,
        ),
      ),
    );

    const buffers: Buffer[] = [firstBuffer];
    for (const chunk of remainingDocs) {
      if (!chunk || typeof chunk["data"] !== "string") return null;
      buffers.push(Buffer.from(chunk["data"], "base64"));
    }

    return {
      bytes: Buffer.concat(buffers),
      contentType,
    };
  };

  if (cache) {
    return await cache.getOrLoad(cacheKey, loadFromFirestore);
  }
  return await loadFromFirestore();
}

export async function fetchCustomLinkByIdRest(
  profileId: string,
  linkId: string,
  fetchImpl?: typeof fetch,
): Promise<AppTableRow<"custom_links"> | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(profileId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(linkId)) {
    return null;
  }
  const data = await fetchFirestoreDocRest(
    `profiles/${encodeURIComponent(profileId)}/custom_links/${encodeURIComponent(linkId)}`,
    undefined,
    fetchImpl,
  );
  if (!data || typeof data["profile_id"] !== "string") return null;
  return data as unknown as AppTableRow<"custom_links">;
}

export async function fetchVerifiedBadgeColorRest(
  userId: string,
  fetchImpl?: typeof fetch,
): Promise<string | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) return null;
  try {
    const data = await fetchFirestoreDocRest(
      `verified_badge_preferences/${encodeURIComponent(userId)}`,
      undefined,
      fetchImpl,
    );
    const raw = data?.["badge_color"];
    if (typeof raw === "string" && /^#[0-9a-f]{6}$/i.test(raw.trim())) {
      return raw.trim().toUpperCase();
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchProfileDecorationRest(
  userId: string,
  fetchImpl?: typeof fetch,
): Promise<{ iconId: string | null; iconColor: string | null }> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(userId)) return { iconId: null, iconColor: null };
  try {
    const data = await fetchFirestoreDocRest(
      `profile_decorations/${encodeURIComponent(userId)}`,
      undefined,
      fetchImpl,
    );
    if (!data) return { iconId: null, iconColor: null };
    const iconId = typeof data["icon_id"] === "string" ? data["icon_id"].trim() : null;
    const rawColor = data["icon_color"];
    const iconColor =
      typeof rawColor === "string" && /^#[0-9a-f]{6}$/i.test(rawColor.trim())
        ? rawColor.trim().toUpperCase()
        : null;
    return { iconId: iconId || null, iconColor };
  } catch {
    return { iconId: null, iconColor: null };
  }
}

let serviceToken: { value: string; expiresAt: number } | null = null;

export async function getServiceAccessToken(
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  if (!process.env["K_SERVICE"]) return null;
  if (serviceToken && Date.now() < serviceToken.expiresAt) return serviceToken.value;
  try {
    const res = await fetchImpl(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
      { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(2_000) },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!body.access_token) return null;
    serviceToken = {
      value: body.access_token,
      expiresAt: Date.now() + Math.max(0, (body.expires_in ?? 0) - 60) * 1000,
    };
    return serviceToken.value;
  } catch {
    return null;
  }
}

export async function createProfileEventRest(
  input: {
    eventId: string;
    profile_id: string;
    event_type: "profile_view" | "social_click" | "custom_link_click";
    platform: string | null;
    custom_link_id: string | null;
    visitor_id: string | null;
    country: string | null;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<{ created: boolean }> {
  const stringOrNull = (val: string | null): FirestoreValue =>
    val !== null ? { stringValue: val } : { nullValue: null };

  const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/profile_events/${input.eventId}`;
  const serviceUrl = `${firestoreBaseUrl()}:commit`;
  const anonUrl = `${serviceUrl}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
  const body = JSON.stringify({
    writes: [
      {
        update: {
          name: docName,
          fields: {
            id: { stringValue: input.eventId },
            profile_id: { stringValue: input.profile_id },
            event_type: { stringValue: input.event_type },
            platform: stringOrNull(input.platform),
            custom_link_id: stringOrNull(input.custom_link_id),
            visitor_id: stringOrNull(input.visitor_id),
            country: stringOrNull(input.country),
          },
        },
        updateTransforms: [
          {
            fieldPath: "created_at",
            setToServerValue: "REQUEST_TIME",
          },
        ],
        currentDocument: {
          exists: false,
        },
      },
    ],
  });

  let res: Response | null = null;
  try {
    const token = await getServiceAccessToken(fetchImpl);
    if (token) {
      res = await fetchImpl(serviceUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body,
        signal: AbortSignal.timeout(8_000),
      });
    }
    if (!res || res.status === 401 || res.status === 403) {
      res = await fetchImpl(anonUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(8_000),
      });
    }
  } catch (err) {
    console.error("[FirestoreREST] Network error creating profile event:", err);
    throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
  }

  if (res.status === 409) {
    return { created: false };
  }
  if (!res.ok) {
    console.error("[FirestoreREST] Error creating profile event:", res.status);
    throw new StoreError("Firestore event write failed", 502, "firestore_unavailable");
  }
  return { created: true };
}

async function commitFirestoreDeletesRest(
  relativeDocPaths: string[],
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (relativeDocPaths.length === 0) return;

  const documentsRoot = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
  const url = `${firestoreBaseUrl()}:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`;

  for (let i = 0; i < relativeDocPaths.length; i += 400) {
    const chunk = relativeDocPaths.slice(i, i + 400);
    let res: Response;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({
          writes: chunk.map((relPath) => ({
            delete: `${documentsRoot}/${relPath.replace(/^\/+/, "")}`,
          })),
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      console.error("[FirestoreREST] Network error deleting user documents:", err);
      throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
    }

    if (res.status === 401 || res.status === 403) {
      throw new StoreError(
        "Authentication expired or lacked permission to delete account data",
        res.status,
        "permission_denied",
      );
    }
    if (!res.ok) {
      console.error("[FirestoreREST] Error deleting user documents:", res.status);
      throw new StoreError("Firestore delete failed", 502, "firestore_unavailable");
    }
  }
}

export async function deleteUserDataFromFirestoreRest(
  uid: string,
  bearerToken: string,
  options: {
    expectedUsername?: string;
    fetchImpl?: typeof fetch | undefined;
  } = {},
): Promise<{ deletedPaths: string[] }> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid) || !bearerToken) {
    throw new StoreError("Unauthorized", 401, "unauthorized");
  }

  const fetchImpl = options.fetchImpl ?? fetch;

  const [profileDoc, accountDoc] = await Promise.all([
    fetchFirestoreDocRest(`profiles/${encodeURIComponent(uid)}`, bearerToken, fetchImpl),
    fetchFirestoreDocRest(`accounts/${encodeURIComponent(uid)}`, bearerToken, fetchImpl),
  ]);

  const profileUsername =
    typeof profileDoc?.["username"] === "string" && profileDoc["username"]
      ? profileDoc["username"]
      : null;
  const accountUsername =
    typeof accountDoc?.["username"] === "string" && accountDoc["username"]
      ? accountDoc["username"]
      : null;
  const canonicalUsername = profileUsername ?? accountUsername;

  if (
    options.expectedUsername !== undefined &&
    canonicalUsername &&
    canonicalUsername.toLowerCase() !== options.expectedUsername.trim().toLowerCase()
  ) {
    throw new StoreError("The username you typed does not match this account", 400);
  }

  const deletedPaths: string[] = [];

  // Delete media chunks in the same commit batch (or before) their parent media_object doc
  // so security rules checking exists(/media_objects/{id}) pass during batch evaluation.
  const mediaDocs = await runFirestoreStructuredQueryRest(
    "media_objects",
    "owner_id",
    uid,
    bearerToken,
    fetchImpl,
  );
  for (const mediaDoc of mediaDocs) {
    const chunkCount = Math.min(20, Math.max(0, Number(mediaDoc.data["chunk_count"] ?? 0)));
    const batchPaths: string[] = [];
    for (let i = 0; i < chunkCount; i++) {
      batchPaths.push(`media_objects/${mediaDoc.id}/chunks/${i}`);
    }
    batchPaths.push(`media_objects/${mediaDoc.id}`);
    await commitFirestoreDeletesRest(batchPaths, bearerToken, fetchImpl);
    deletedPaths.push(...batchPaths);
  }

  const [eventDocs, linkDocs, settingDocs, feedbackDocs, replyDocs, pushSubDocs] =
    await Promise.all([
      runFirestoreStructuredQueryRest("profile_events", "profile_id", uid, bearerToken, fetchImpl),
      runFirestoreSubcollectionQueryRest(
        `profiles/${encodeURIComponent(uid)}`,
        "custom_links",
        undefined,
        bearerToken,
        fetchImpl,
      ),
      runFirestoreSubcollectionQueryRest(
        `profiles/${encodeURIComponent(uid)}`,
        "social_link_settings",
        undefined,
        bearerToken,
        fetchImpl,
      ),
      runFirestoreStructuredQueryRest("feedbacks", "user_id", uid, bearerToken, fetchImpl),
      runFirestoreStructuredQueryRest(
        "feedback_replies",
        "recipient_id",
        uid,
        bearerToken,
        fetchImpl,
      ),
      runFirestoreStructuredQueryRest("push_subscriptions", "user_id", uid, bearerToken, fetchImpl),
    ]);

  const remainingPaths: string[] = [
    ...eventDocs.map((d) => `profile_events/${d.id}`),
    ...linkDocs.map((d) => `profiles/${uid}/custom_links/${d.id}`),
    ...settingDocs.map((d) => `profiles/${uid}/social_link_settings/${d.id}`),
    ...feedbackDocs.map((d) => `feedbacks/${d.id}`),
    ...replyDocs.map((d) => `feedback_replies/${d.id}`),
    ...pushSubDocs.map((d) => `push_subscriptions/${d.id}`),
  ];

  const claimedUsernames = new Set<string>();
  if (profileUsername) claimedUsernames.add(profileUsername.toLowerCase());
  if (accountUsername) claimedUsernames.add(accountUsername.toLowerCase());
  for (const uname of claimedUsernames) {
    remainingPaths.push(`usernames/${uname}`);
  }

  remainingPaths.push(`profiles/${uid}`);
  remainingPaths.push(`accounts/${uid}`);
  remainingPaths.push(`upload_preferences/${uid}`);
  remainingPaths.push(`profile_decorations/${uid}`);
  remainingPaths.push(`verified_badge_preferences/${uid}`);
  remainingPaths.push(`public_page_status/${uid}`);
  remainingPaths.push(`app_ratings/${uid}`);
  remainingPaths.push(`feedback_read_states/${uid}`);

  await commitFirestoreDeletesRest(remainingPaths, bearerToken, fetchImpl);
  deletedPaths.push(...remainingPaths);
  invalidateMediaCacheForUser(uid);

  return { deletedPaths };
}

export async function fetchNotificationDocRest(
  notificationId: string,
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown> | null> {
  return fetchFirestoreDocRest(
    `notifications/${encodeURIComponent(notificationId)}`,
    bearerToken,
    fetchImpl,
  );
}

export async function fetchFeedbackReplyDocRest(
  feedbackId: string,
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown> | null> {
  return fetchFirestoreDocRest(
    `feedback_replies/${encodeURIComponent(feedbackId)}`,
    bearerToken,
    fetchImpl,
  );
}

export async function upsertPushSubscriptionRest(
  subscriptionId: string,
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const docPath = `push_subscriptions/${encodeURIComponent(subscriptionId)}`;
  const existing = await fetchFirestoreDocRest(docPath, bearerToken, fetchImpl).catch(() => null);
  const documentsRoot = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
  const url = `${firestoreBaseUrl()}:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`;

  const fieldTransforms = existing
    ? [{ fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" }]
    : [
        { fieldPath: "created_at", setToServerValue: "REQUEST_TIME" },
        { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
      ];

  const write: Record<string, unknown> = {
    update: {
      name: `${documentsRoot}/${docPath}`,
      fields: {
        id: { stringValue: subscriptionId },
        user_id: { stringValue: userId },
        endpoint: { stringValue: subscription.endpoint },
        keys: {
          mapValue: {
            fields: {
              p256dh: { stringValue: subscription.keys.p256dh },
              auth: { stringValue: subscription.keys.auth },
            },
          },
        },
      },
    },
    updateMask: {
      fieldPaths: existing ? ["endpoint", "keys"] : ["id", "user_id", "endpoint", "keys"],
    },
    updateTransforms: fieldTransforms,
  };

  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({ writes: [write] }),
      signal: AbortSignal.timeout(8_000),
    });
  } catch (err) {
    console.error("[FirestoreREST] Network error saving push subscription:", err);
    throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
  }

  if (res.status === 401 || res.status === 403) {
    throw new StoreError(
      "Permission denied saving push subscription",
      res.status,
      "permission_denied",
    );
  }
  if (!res.ok) {
    console.error("[FirestoreREST] Error saving push subscription:", res.status);
    throw new StoreError("Failed to save push subscription", 502, "firestore_unavailable");
  }
}

export async function deletePushSubscriptionRest(
  subscriptionId: string,
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  await commitFirestoreDeletesRest(
    [`push_subscriptions/${encodeURIComponent(subscriptionId)}`],
    bearerToken,
    fetchImpl,
  );
}

export async function deletePushSubscriptionsByIdsRest(
  subscriptionIds: readonly string[],
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (subscriptionIds.length === 0) return;
  await commitFirestoreDeletesRest(
    subscriptionIds.map((id) => `push_subscriptions/${encodeURIComponent(id)}`),
    bearerToken,
    fetchImpl,
  );
}

function parsePushSubscriptionDoc(
  id: string,
  data: Record<string, unknown>,
): { id: string; userId: string; endpoint: string; keys: { p256dh: string; auth: string } } | null {
  const userId = typeof data["user_id"] === "string" ? data["user_id"] : "";
  const endpoint = typeof data["endpoint"] === "string" ? data["endpoint"] : "";
  const rawKeys =
    typeof data["keys"] === "object" && data["keys"] !== null
      ? (data["keys"] as Record<string, unknown>)
      : null;
  const p256dh = rawKeys && typeof rawKeys["p256dh"] === "string" ? rawKeys["p256dh"] : "";
  const auth = rawKeys && typeof rawKeys["auth"] === "string" ? rawKeys["auth"] : "";
  if (!id || !userId || !endpoint || !p256dh || !auth) return null;
  return { id, userId, endpoint, keys: { p256dh, auth } };
}

export async function listPushSubscriptionsRest(
  bearerToken: string,
  options: {
    userId?: string | undefined;
    fetchImpl?: typeof fetch | undefined;
  } = {},
): Promise<
  Array<{ id: string; userId: string; endpoint: string; keys: { p256dh: string; auth: string } }>
> {
  const fetchImpl = options.fetchImpl ?? fetch;

  if (options.userId) {
    const docs = await runFirestoreStructuredQueryRest(
      "push_subscriptions",
      "user_id",
      options.userId,
      bearerToken,
      fetchImpl,
    );
    const out: Array<{
      id: string;
      userId: string;
      endpoint: string;
      keys: { p256dh: string; auth: string };
    }> = [];
    for (const d of docs) {
      const parsed = parsePushSubscriptionDoc(d.id, d.data);
      if (parsed) out.push(parsed);
    }
    return out;
  }

  const out: Array<{
    id: string;
    userId: string;
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }> = [];
  let pageToken = "";
  const maxPages = 10;

  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({
      key: firebaseConfig.apiKey,
      pageSize: "200",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const url = `${firestoreBaseUrl()}/push_subscriptions?${params.toString()}`;

    let res: Response;
    try {
      res = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${bearerToken}` },
        signal: AbortSignal.timeout(8_000),
      });
    } catch (err) {
      console.error("[FirestoreREST] Network error listing push subscriptions:", err);
      throw new StoreError("Unable to reach Firestore", 502, "firestore_unavailable");
    }

    if (res.status === 401 || res.status === 403) {
      throw new StoreError(
        "Permission denied reading push subscriptions",
        res.status,
        "permission_denied",
      );
    }
    if (!res.ok) {
      console.error("[FirestoreREST] Error listing push subscriptions:", res.status);
      throw new StoreError("Failed to list push subscriptions", 502, "firestore_unavailable");
    }

    const body = (await res.json()) as {
      documents?: FirestoreDocument[];
      nextPageToken?: string;
    };
    for (const docItem of body.documents ?? []) {
      const name = docItem.name ?? "";
      const id = name.split("/").pop() ?? "";
      if (!docItem.fields || !id) continue;
      const parsed = parsePushSubscriptionDoc(id, decodeFields(docItem.fields));
      if (parsed) out.push(parsed);
    }

    if (!body.nextPageToken) break;
    pageToken = body.nextPageToken;
  }

  return out;
}
