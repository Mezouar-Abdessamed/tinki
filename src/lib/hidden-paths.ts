const BLOCKED_ROOT_SEGMENTS = new Set([
  "agent skills",
  "agents.md",
  "roadmap.md",
  "security_spec.md",
  "draft_firestore.rules",
  "firestore.rules",
  "firebase.json",
  "firebase-blueprint.json",
  "firebase-applet-config.json",
  "supabase",
  "package.json",
  "package-lock.json",
  "bun.lock",
  "tsconfig.json",
  "vitest.config.ts",
  "vite.config.ts",
  "eslint.config.js",
  "components.json",
  "metadata.json",
  "backups",
]);

const SENSITIVE_EXTENSIONS = [
  ".env",
  ".pem",
  ".key",
  ".p12",
  ".pfx",
  ".crt",
  ".cer",
  ".sqlite",
  ".sqlite3",
  ".db",
  ".log",
];

function normalizeSegments(rawPathname: string): string[] | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return null;
  }

  const parts = decoded.replace(/\\/g, "/").split("/");
  const normalized: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      normalized.pop();
      continue;
    }
    normalized.push(part.toLowerCase());
  }
  return normalized;
}

/**
 * Returns true if an HTTP request pathname targets a dotfile, private upload
 * archive (`/assets/aistudio/*`), internal workspace file, or secret/db file
 * that must never be served publicly.
 */
export function isBlockedPublicPath(rawPathname: string): boolean {
  const pathname = rawPathname.split("?")[0] ?? rawPathname;
  const segments = normalizeSegments(pathname);
  if (!segments) return true;
  if (segments.length === 0) return false;

  const first = segments[0] ?? "";

  // Allow ACME / passkey discovery under /.well-known/*, block all other dotfiles/dirs.
  if (segments.some((seg, idx) => seg.startsWith(".") && !(idx === 0 && seg === ".well-known"))) {
    return true;
  }

  // Never serve AI Studio uploaded attachment archives under /assets/aistudio/*
  if (first === "assets" && segments[1] === "aistudio") {
    return true;
  }

  // Block internal config/rules/spec/docs files if queried directly
  if (BLOCKED_ROOT_SEGMENTS.has(first)) {
    return true;
  }

  const last = segments[segments.length - 1] ?? "";
  if (
    last.includes("service-account") ||
    last.includes("serviceaccount") ||
    last.startsWith("firebase-adminsdk") ||
    last.includes("firestore-backup") ||
    last.includes("migration-backup")
  ) {
    return true;
  }

  if (SENSITIVE_EXTENSIONS.some((ext) => last.endsWith(ext))) {
    return true;
  }

  return false;
}
