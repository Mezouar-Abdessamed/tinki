import { firebaseConfig } from "@/lib/firebase";

type FirestoreRestValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

type FirestoreRestDocument = {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
};

const DIRECT_REST_TIMEOUT_MS = 3_500;
const REST_TIMEOUT_MS = 6_000;
let preferFirestoreProxy = false;

export function resetFirestoreRestProxyPreference(): void {
  preferFirestoreProxy = false;
}

function firestoreDocumentsRoot(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
}

function firestoreCommitUrl(): string {
  return `${firestoreDocumentsRoot()}:commit?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
}

export function toFirestoreProxyUrl(inputUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(inputUrl);
  } catch {
    return null;
  }
  if (parsed.origin !== "https://firestore.googleapis.com") return null;
  const rootPrefix = `/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
  if (parsed.pathname === `${rootPrefix}:commit`) {
    return `/api/firebase-proxy/firestore${parsed.pathname}${parsed.search}`;
  }
  if (parsed.pathname.startsWith(`${rootPrefix}/`)) {
    return `/api/firebase-proxy/firestore${parsed.pathname}${parsed.search}`;
  }
  return null;
}

async function fetchFirestoreRestWithProxyFallback(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch,
): Promise<Response> {
  const proxyUrl = typeof window !== "undefined" ? toFirestoreProxyUrl(url) : null;
  if (!proxyUrl) {
    return fetchImpl(url, {
      ...init,
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
    });
  }

  const useStickyProxy = fetchImpl === fetch && preferFirestoreProxy;
  if (!useStickyProxy) {
    try {
      const directRes = await fetchImpl(url, {
        ...init,
        signal: AbortSignal.timeout(DIRECT_REST_TIMEOUT_MS),
      });
      if (directRes.status < 500) {
        return directRes;
      }
    } catch {
      /* direct firestore.googleapis.com failed or timed out — fall back to same-origin proxy */
    }
    if (fetchImpl === fetch) {
      preferFirestoreProxy = true;
    }
  }

  return fetchImpl(proxyUrl, {
    ...init,
    credentials: "same-origin",
    signal: AbortSignal.timeout(REST_TIMEOUT_MS),
  });
}

function decodeRestValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return null;
  if ("nullValue" in val) return null;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return val.booleanValue;
  if ("integerValue" in val) return Number.parseInt(val.integerValue, 10);
  if ("doubleValue" in val) return val.doubleValue;
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) return (val.arrayValue.values ?? []).map(decodeRestValue);
  if ("mapValue" in val) return decodeFirestoreRestFields(val.mapValue.fields ?? {});
  return null;
}

export function decodeFirestoreRestFields(
  fields: Record<string, FirestoreRestValue>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeRestValue(v);
  }
  return out;
}

function encodeRestValue(value: unknown): FirestoreRestValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(encodeRestValue) } };
  }
  return { stringValue: String(value) };
}

function isMissingDocumentNotFoundBody(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as { error?: { message?: unknown } };
    const message = typeof parsed?.error?.message === "string" ? parsed.error.message : "";
    return message.includes("Document") && message.includes("not found");
  } catch {
    return false;
  }
}

export function isClientOfflineError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: unknown; message?: unknown };
  const code = typeof e.code === "string" ? e.code.toLowerCase() : "";
  const message = typeof e.message === "string" ? e.message.toLowerCase() : "";
  return (
    code === "unavailable" ||
    code === "firestore/unavailable" ||
    message.includes("the client is offline") ||
    message.includes("could not reach cloud firestore backend")
  );
}

export type RestDocumentResult =
  | { ok: true; exists: true; id: string; data: Record<string, unknown> }
  | { ok: true; exists: false }
  | { ok: false };

export async function getFirestoreDocumentViaRest(
  collectionName: string,
  docId: string,
  bearerToken?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<RestDocumentResult> {
  try {
    const url = `${firestoreDocumentsRoot()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const headers: Record<string, string> = {};
    if (bearerToken) headers["Authorization"] = `Bearer ${bearerToken}`;
    const res = await fetchFirestoreRestWithProxyFallback(url, { headers }, fetchImpl);
    if (res.status === 404) {
      const body = await res.text();
      return isMissingDocumentNotFoundBody(body) ? { ok: true, exists: false } : { ok: false };
    }
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as FirestoreRestDocument;
    if (!json.fields) return { ok: true, exists: false };
    const id = json.name?.split("/").pop() || docId;
    return { ok: true, exists: true, id, data: decodeFirestoreRestFields(json.fields) };
  } catch {
    return { ok: false };
  }
}

export async function probeFirestoreConnectionViaRest(
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const res = await getFirestoreDocumentViaRest("test", "connection", undefined, fetchImpl);
  return res.ok;
}

export async function syncAccountDocumentViaRest(params: {
  uid: string;
  email: string;
  displayName: string | null;
  username: string | null;
  providers: string[];
  bearerToken: string;
  fetchImpl?: typeof fetch;
}): Promise<boolean> {
  const fetchImpl = params.fetchImpl ?? fetch;
  try {
    const existing = await getFirestoreDocumentViaRest(
      "accounts",
      params.uid,
      params.bearerToken,
      fetchImpl,
    );
    if (!existing.ok) return false;

    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/accounts/${params.uid}`;
    const cleanEmail = params.email.trim().toLowerCase().slice(0, 254);
    const cleanProviders = params.providers.map((p) => String(p).slice(0, 32)).slice(0, 4);

    if (!existing.exists) {
      const res = await fetchFirestoreRestWithProxyFallback(
        firestoreCommitUrl(),
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            Authorization: `Bearer ${params.bearerToken}`,
          },
          body: JSON.stringify({
            writes: [
              {
                currentDocument: { exists: false },
                update: {
                  name: docName,
                  fields: {
                    id: encodeRestValue(params.uid),
                    email: encodeRestValue(cleanEmail),
                    name: encodeRestValue(params.displayName),
                    username: encodeRestValue(params.username),
                    providers: encodeRestValue(cleanProviders),
                    media_count: encodeRestValue(0),
                  },
                },
                updateTransforms: [
                  { fieldPath: "created_at", setToServerValue: "REQUEST_TIME" },
                  { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
                ],
              },
            ],
          }),
        },
        fetchImpl,
      );
      return res.ok;
    }

    const current = existing.data;
    const rawNextUsername = params.username ?? current["username"];
    const nextUsername =
      typeof rawNextUsername === "string" && rawNextUsername.trim()
        ? rawNextUsername.trim().toLowerCase().slice(0, 20)
        : null;
    const rawName = params.displayName ?? current["name"];
    const nextName =
      typeof rawName === "string" && rawName.trim() ? rawName.trim().slice(0, 80) : null;
    const mergedProviders = [
      ...new Set([
        ...(Array.isArray(current["providers"]) ? current["providers"].map(String) : []),
        ...cleanProviders,
      ]),
    ]
      .map((p) => p.slice(0, 32))
      .slice(0, 4);

    const res = await fetchFirestoreRestWithProxyFallback(
      firestoreCommitUrl(),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${params.bearerToken}`,
        },
        body: JSON.stringify({
          writes: [
            {
              currentDocument: { exists: true },
              update: {
                name: docName,
                fields: {
                  email: encodeRestValue(cleanEmail),
                  name: encodeRestValue(nextName),
                  username: encodeRestValue(nextUsername),
                  providers: encodeRestValue(mergedProviders),
                },
              },
              updateMask: {
                fieldPaths: ["email", "name", "username", "providers"],
              },
              updateTransforms: [{ fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" }],
            },
          ],
        }),
      },
      fetchImpl,
    );
    return res.ok;
  } catch {
    return false;
  }
}

function encodeRestFieldMap(fields: Record<string, unknown>): Record<string, FirestoreRestValue> {
  const out: Record<string, FirestoreRestValue> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    out[key] = encodeRestValue(value);
  }
  return out;
}

export async function patchFirestoreDocumentViaRest(
  collectionName: string,
  docId: string,
  fields: Record<string, unknown>,
  bearerToken: string,
  options?: { setUpdatedAtServerTime?: boolean; fetchImpl?: typeof fetch },
): Promise<boolean> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  try {
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}/${docId}`;
    const encodedFields = encodeRestFieldMap(fields);
    const fieldPaths = Object.keys(encodedFields);
    const setUpdatedAt = options?.setUpdatedAtServerTime !== false;
    const res = await fetchFirestoreRestWithProxyFallback(
      firestoreCommitUrl(),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({
          writes: [
            {
              currentDocument: { exists: true },
              update: {
                name: docName,
                fields: encodedFields,
              },
              updateMask: { fieldPaths },
              ...(setUpdatedAt
                ? {
                    updateTransforms: [
                      { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
                    ],
                  }
                : {}),
            },
          ],
        }),
      },
      fetchImpl,
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function setFirestoreDocumentViaRest(
  collectionName: string,
  docId: string,
  fields: Record<string, unknown>,
  bearerToken: string,
  options?: { setUpdatedAtServerTime?: boolean; fetchImpl?: typeof fetch },
): Promise<boolean> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  try {
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}/${docId}`;
    const encodedFields = encodeRestFieldMap(fields);
    const setUpdatedAt = options?.setUpdatedAtServerTime !== false;
    const res = await fetchFirestoreRestWithProxyFallback(
      firestoreCommitUrl(),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: docName,
                fields: encodedFields,
              },
              ...(setUpdatedAt
                ? {
                    updateTransforms: [
                      { fieldPath: "updated_at", setToServerValue: "REQUEST_TIME" },
                    ],
                  }
                : {}),
            },
          ],
        }),
      },
      fetchImpl,
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteFirestoreDocumentViaRest(
  collectionName: string,
  docId: string,
  bearerToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}/${docId}`;
    const res = await fetchFirestoreRestWithProxyFallback(
      firestoreCommitUrl(),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${bearerToken}`,
        },
        body: JSON.stringify({
          writes: [{ delete: docName }],
        }),
      },
      fetchImpl,
    );
    return res.ok;
  } catch {
    return false;
  }
}
