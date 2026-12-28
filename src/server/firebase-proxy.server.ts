import firebaseConfig from "../../firebase-applet-config.json";
import { StoreError } from "./local-fallback-store.server";

const ALLOWED_UPSTREAM_HOSTS = {
  identitytoolkit: "https://identitytoolkit.googleapis.com",
  securetoken: "https://securetoken.googleapis.com",
  firestore: "https://firestore.googleapis.com",
} as const;

type ProxyService = keyof typeof ALLOWED_UPSTREAM_HOSTS;

const ALLOWED_PATHS_BY_SERVICE: Record<"identitytoolkit" | "securetoken", ReadonlySet<string>> = {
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
const ALLOWED_FIRESTORE_DOC_COLLECTIONS = new Set([
  "test",
  "profiles",
  "usernames",
  "accounts",
  "profile_decorations",
  "verified_badge_preferences",
  "feedbacks",
  "app_ratings",
  "feedback_replies",
  "feedback_read_states",
]);
const SAFE_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_PROXY_BODY_BYTES = 64 * 1024;
const PROXY_TIMEOUT_MS = 15_000;
const MAX_AUTH_HEADER_LENGTH = 8192;

const FORWARDED_REQUEST_HEADERS = [
  "content-type",
  "accept",
  "x-firebase-locale",
  "x-client-version",
  "x-firebase-gmpid",
  "x-goog-api-client",
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isAllowedFirestorePath(
  decodedSubpath: string,
  projectId: string,
  databaseId: string,
): "doc_get" | "commit_post" | null {
  if (!projectId || !databaseId) return null;
  const rootPrefix = `/v1/projects/${projectId}/databases/${databaseId}/documents`;
  if (decodedSubpath === `${rootPrefix}:commit`) {
    return "commit_post";
  }
  const docMatch = decodedSubpath.match(
    new RegExp(`^${escapeRegExp(rootPrefix)}/([^/]+)/([^/]+)$`),
  );
  if (!docMatch) return null;
  const collectionName = docMatch[1] ?? "";
  const docId = docMatch[2] ?? "";
  if (ALLOWED_FIRESTORE_DOC_COLLECTIONS.has(collectionName) && SAFE_DOC_ID_RE.test(docId)) {
    return "doc_get";
  }
  return null;
}

export function resolveFirebaseProxyTarget(
  pathname: string,
  search: string,
  expectedApiKey: string = firebaseConfig.apiKey,
  options?: {
    projectId?: string;
    databaseId?: string;
  },
): { service: ProxyService; upstreamUrl: string; firestoreOp?: "doc_get" | "commit_post" } {
  const match = pathname.match(
    /^\/api\/firebase-proxy\/(identitytoolkit|securetoken|firestore)(\/.*)$/,
  );
  if (!match) {
    throw new StoreError("Not found", 404);
  }

  const service = match[1] as ProxyService;
  const rawSubpath = match[2] ?? "";

  let decodedSubpath: string;
  try {
    decodedSubpath = decodeURIComponent(rawSubpath);
  } catch {
    throw new StoreError("Invalid proxy path", 400);
  }

  if (
    decodedSubpath.includes("..") ||
    decodedSubpath.includes("//") ||
    decodedSubpath.includes("\\") ||
    rawSubpath !== decodedSubpath
  ) {
    throw new StoreError(
      service === "firestore"
        ? "Unsupported Firestore endpoint"
        : "Unsupported Firebase Auth endpoint",
      403,
    );
  }

  let firestoreOp: "doc_get" | "commit_post" | undefined;
  if (service === "firestore") {
    const op = isAllowedFirestorePath(
      decodedSubpath,
      options?.projectId ?? firebaseConfig.projectId,
      options?.databaseId ?? firebaseConfig.firestoreDatabaseId,
    );
    if (!op) {
      throw new StoreError("Unsupported Firestore endpoint", 403);
    }
    firestoreOp = op;
  } else {
    const allowedPaths = ALLOWED_PATHS_BY_SERVICE[service];
    if (!allowedPaths.has(decodedSubpath)) {
      throw new StoreError("Unsupported Firebase Auth endpoint", 403);
    }
  }

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const providedKey = params.get("key");
  if (!expectedApiKey || providedKey !== expectedApiKey) {
    throw new StoreError("Invalid Firebase API key", 403);
  }
  if (service === "firestore") {
    for (const paramKey of params.keys()) {
      if (paramKey !== "key") {
        throw new StoreError("Unsupported Firestore query parameter", 403);
      }
    }
  }

  const baseHost = ALLOWED_UPSTREAM_HOSTS[service];
  const upstreamUrl = `${baseHost}${decodedSubpath}?${params.toString()}`;
  return firestoreOp ? { service, upstreamUrl, firestoreOp } : { service, upstreamUrl };
}

export async function handleFirebaseProxyRequest(
  request: Request,
  options?: {
    expectedApiKey?: string;
    projectId?: string;
    databaseId?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<Response> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    });
  }

  const url = new URL(request.url);
  const { service, upstreamUrl, firestoreOp } = resolveFirebaseProxyTarget(
    url.pathname,
    url.search,
    options?.expectedApiKey ?? firebaseConfig.apiKey,
    {
      ...(options?.projectId !== undefined ? { projectId: options.projectId } : {}),
      ...(options?.databaseId !== undefined ? { databaseId: options.databaseId } : {}),
    },
  );

  if (service === "firestore") {
    if (firestoreOp === "doc_get" && method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      });
    }
    if (firestoreOp === "commit_post" && method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      });
    }
  }

  const forwardHeaders = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) forwardHeaders.set(name, value);
  }
  if (!forwardHeaders.has("accept")) {
    forwardHeaders.set("accept", "application/json");
  }

  if (service === "firestore") {
    const authHeader = request.headers.get("authorization");
    if (
      authHeader &&
      authHeader.startsWith("Bearer ") &&
      authHeader.length <= MAX_AUTH_HEADER_LENGTH
    ) {
      forwardHeaders.set("authorization", authHeader);
    } else if (firestoreOp === "commit_post") {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      });
    }
  }

  let bodyBuffer: ArrayBuffer | undefined;
  if (method === "POST") {
    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_PROXY_BODY_BYTES) {
      throw new StoreError("Proxy payload too large", 413);
    }
    bodyBuffer = raw;
    if (!forwardHeaders.has("content-type")) {
      forwardHeaders.set("content-type", "application/json");
    }
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetchImpl(upstreamUrl, {
      method,
      headers: forwardHeaders,
      ...(bodyBuffer !== undefined ? { body: bodyBuffer } : {}),
      signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("[firebase-proxy] upstream fetch failed:", error);
    return new Response(
      JSON.stringify({
        error: {
          code: 502,
          message: "UPSTREAM_UNREACHABLE",
        },
      }),
      {
        status: 502,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }

  const responseBytes = await upstreamResponse.arrayBuffer();
  const responseContentType =
    upstreamResponse.headers.get("content-type") ?? "application/json; charset=utf-8";

  return new Response(responseBytes, {
    status: upstreamResponse.status,
    headers: {
      "content-type": responseContentType,
      "cache-control": "no-store",
    },
  });
}
