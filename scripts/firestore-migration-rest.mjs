import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import {
  chunkArray,
  extractDocIdFromName,
  extractStringField,
  isValidFirestoreId,
  resolveBackupDir,
} from "./migrate-profile-links-helpers.mjs";

export function loadFirebaseProjectConfig(cwd = process.cwd()) {
  const configPath = path.resolve(cwd, "firebase-applet-config.json");
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const projectId = process.env.FIREBASE_PROJECT_ID || config.projectId;
  const databaseId = process.env.FIRESTORE_DATABASE_ID || config.firestoreDatabaseId;
  if (!projectId || !databaseId) {
    throw new Error("Missing projectId or firestoreDatabaseId in firebase-applet-config.json");
  }
  return { projectId, databaseId };
}

export function resolveAccessToken() {
  const fromEnv = (process.env.FIRESTORE_ACCESS_TOKEN || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const token = execFileSync("gcloud", ["auth", "print-access-token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (token) return token;
  } catch {
    // Fall through to ADC attempt
  }
  try {
    const token = execFileSync("gcloud", ["auth", "application-default", "print-access-token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (token) return token;
  } catch {
    // Ignore
  }
  throw new Error(
    "No GCP access token available. Set FIRESTORE_ACCESS_TOKEN or authenticate with gcloud.",
  );
}

export function buildFirestoreBaseUrl(projectId, databaseId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

export async function listCollectionDocs(baseUrl, collectionPath, token) {
  const cleanPath = collectionPath
    .split("/")
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
    .join("/");
  const docs = [];
  let pageToken = "";
  while (true) {
    const params = new URLSearchParams({ pageSize: "200" });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${baseUrl}/${cleanPath}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 404) break;
    if (!res.ok) {
      throw new Error(`Failed listing ${collectionPath}: HTTP ${res.status}`);
    }
    const body = await res.json();
    if (Array.isArray(body.documents)) {
      docs.push(...body.documents);
    }
    if (!body.nextPageToken) break;
    pageToken = body.nextPageToken;
  }
  return docs;
}

export async function docExists(docName, token) {
  const res = await fetch(`https://firestore.googleapis.com/v1/${docName}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  return res.ok;
}

export async function commitWrites(baseUrl, writes, token, options = {}) {
  const allowPreconditionSkip = options.allowPreconditionSkip === true;
  for (const batch of chunkArray(writes, 400)) {
    const res = await fetch(`${baseUrl}:commit`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ writes: batch }),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) continue;

    if (allowPreconditionSkip && (res.status === 409 || res.status === 400) && batch.length > 1) {
      for (const singleWrite of batch) {
        await commitWrites(baseUrl, [singleWrite], token, { allowPreconditionSkip: true });
      }
      continue;
    }
    if (allowPreconditionSkip && (res.status === 409 || res.status === 400) && batch.length === 1) {
      continue;
    }
    const errText = await res.text().catch(() => "");
    throw new Error(`Firestore :commit failed with HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }
}

export async function collectProfileIdsForSubcollections({
  baseUrl,
  token,
  legacyDocsByCollection,
  ledgerDocs,
}) {
  const profileIds = new Set();

  const profileDocs = await listCollectionDocs(baseUrl, "profiles", token);
  for (const docItem of profileDocs) {
    const id = extractDocIdFromName(docItem?.name);
    if (isValidFirestoreId(id)) profileIds.add(id);
  }

  for (const docs of Object.values(legacyDocsByCollection)) {
    for (const docItem of docs) {
      const pid = extractStringField(docItem?.fields, "profile_id");
      if (isValidFirestoreId(pid)) profileIds.add(pid);
    }
  }

  for (const docItem of ledgerDocs) {
    const pid = extractStringField(docItem?.fields, "profile_id");
    if (isValidFirestoreId(pid)) profileIds.add(pid);
  }

  return Array.from(profileIds);
}

export async function listSubcollectionsAcrossProfiles({
  baseUrl,
  profileIds,
  collectionId,
  token,
  concurrency = 10,
}) {
  const allDocs = [];
  for (const batch of chunkArray(profileIds, concurrency)) {
    const results = await Promise.all(
      batch.map((uid) => listCollectionDocs(baseUrl, `profiles/${uid}/${collectionId}`, token)),
    );
    for (const docs of results) {
      allDocs.push(...docs);
    }
  }
  return allDocs;
}

export function writeExternalJsonBackup({
  projectId,
  customBackupDir,
  prefix,
  payload,
}) {
  const backupDir = resolveBackupDir({ projectId, customBackupDir });
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filePath = path.join(backupDir, `${prefix}-${stamp}.json`);
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  return filePath;
}

export function parseArgFlagValue(argv, prefix) {
  for (const arg of argv) {
    if (arg.startsWith(`${prefix}=`)) {
      return arg.slice(prefix.length + 1);
    }
  }
  return "";
}
