import os from "node:os";
import path from "node:path";

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export const MIGRATION_LEDGER_COLLECTION = "_migrations/profile_links_v1/items";
export const MIGRATION_SUPPORTED_COLLECTIONS = ["custom_links", "social_link_settings"];
export const VALID_SOCIAL_PLATFORMS = new Set([
  "instagram",
  "facebook",
  "tiktok",
  "snapchat",
  "linkedin",
  "x",
  "youtube",
  "whatsapp",
  "telegram",
  "discord",
  "github",
  "steam",
  "epicgames",
  "threads",
  "reddit",
  "twitch",
]);

export function isValidFirestoreId(value) {
  return typeof value === "string" && VALID_DOC_ID_RE.test(value);
}

export function extractDocIdFromName(name) {
  if (typeof name !== "string" || !name) return "";
  const segs = name.split("/").filter(Boolean);
  return segs[segs.length - 1] ?? "";
}

export function extractProfileIdFromSubcollectionName(name, collectionId) {
  if (typeof name !== "string" || !name) return "";
  const segs = name.split("/").filter(Boolean);
  const docsIdx = segs.indexOf("documents");
  const relSegs = docsIdx >= 0 ? segs.slice(docsIdx + 1) : segs;
  if (
    relSegs.length === 4 &&
    relSegs[0] === "profiles" &&
    relSegs[2] === collectionId &&
    isValidFirestoreId(relSegs[1])
  ) {
    return relSegs[1];
  }
  return "";
}

export function extractStringField(fields, key) {
  const val = fields?.[key];
  if (!val || typeof val !== "object") return "";
  return typeof val.stringValue === "string" ? val.stringValue.trim() : "";
}

function parseTimestampCandidate(rawVal) {
  if (!rawVal) return null;
  if (typeof rawVal === "string") {
    const ms = Date.parse(rawVal);
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof rawVal === "object") {
    if (typeof rawVal.timestampValue === "string") {
      const ms = Date.parse(rawVal.timestampValue);
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof rawVal.integerValue === "string") {
      const num = Number.parseInt(rawVal.integerValue, 10);
      return Number.isFinite(num) ? num : null;
    }
    if (typeof rawVal.doubleValue === "number" && Number.isFinite(rawVal.doubleValue)) {
      return rawVal.doubleValue;
    }
    if (typeof rawVal.stringValue === "string") {
      const ms = Date.parse(rawVal.stringValue);
      return Number.isFinite(ms) ? ms : null;
    }
  }
  return null;
}

export function extractDocTimestampMs(docItem) {
  const fields = docItem?.fields;
  const candidates = [
    parseTimestampCandidate(fields?.updated_at),
    parseTimestampCandidate(fields?.created_at),
    parseTimestampCandidate(docItem?.updateTime),
    parseTimestampCandidate(docItem?.createTime),
  ];
  for (const ms of candidates) {
    if (ms !== null) {
      return {
        timestampMs: ms,
        timestampIso: new Date(ms).toISOString(),
      };
    }
  }
  return {
    timestampMs: 0,
    timestampIso: null,
  };
}

export function assertExternalBackupDir(backupDir, projectRoot = process.cwd()) {
  const resolvedDir = path.resolve(backupDir);
  const resolvedRoot = path.resolve(projectRoot);
  const rel = path.relative(resolvedRoot, resolvedDir);
  if (rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))) {
    throw new Error(
      `JSON backups contain user PII/data and MUST be stored outside the project folder (${resolvedRoot}). Invalid path: ${resolvedDir}`,
    );
  }
  return resolvedDir;
}

export function resolveBackupDir({
  projectId,
  customBackupDir = "",
  homeDir = os.homedir(),
  projectRoot = process.cwd(),
}) {
  const candidate =
    typeof customBackupDir === "string" && customBackupDir.trim()
      ? customBackupDir.trim()
      : path.join(homeDir, ".tinki-backups", projectId);
  return assertExternalBackupDir(candidate, projectRoot);
}

function stableSortValue(value) {
  if (Array.isArray(value)) {
    return value.map(stableSortValue);
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = stableSortValue(value[key]);
    }
    return out;
  }
  return value;
}

export function areFirestoreFieldsEqual(a, b) {
  return JSON.stringify(stableSortValue(a ?? {})) === JSON.stringify(stableSortValue(b ?? {}));
}

/**
 * Plans idempotent, non-overwriting subcollection copies under profiles/{profile_id}/{collectionId}/{targetDocId}.
 * - Custom links preserve their docId.
 * - Social link settings normalize to canonical docId `${profileId}_${platform}` and deduplicate
 *   by keeping the newest document when multiple exist for the same (profileId, platform).
 * - Respects existingLedgerIds (never re-copies already migrated or user-deleted docs) and
 *   existingTargetIds (never overwrites newer subcollection edits).
 */
export function buildSubcollectionMigrationPlan({
  projectId,
  databaseId,
  collectionId,
  documents,
  existingLedgerIds = new Set(),
  existingTargetPaths = new Set(),
}) {
  if (!projectId || !databaseId) {
    throw new Error("projectId and databaseId are required");
  }
  if (!MIGRATION_SUPPORTED_COLLECTIONS.includes(collectionId)) {
    throw new Error(`Unsupported legacy collection: ${collectionId}`);
  }

  const documentsRoot = `projects/${projectId}/databases/${databaseId}/documents`;
  const copies = [];
  const existingTargetsToRecordInLedger = [];
  const alreadyMigrated = [];
  const discardedLegacy = [];
  const duplicateSocialSettings = [];
  const legacyDocNames = [];
  const skipped = [];

  const validCandidates = [];

  for (const docItem of documents) {
    const docId = extractDocIdFromName(docItem?.name);
    const fields = docItem?.fields;
    if (!isValidFirestoreId(docId) || !fields || typeof fields !== "object") {
      skipped.push({ name: docItem?.name ?? "", reason: "invalid_doc_shape" });
      continue;
    }

    const profileId = extractStringField(fields, "profile_id");
    if (!isValidFirestoreId(profileId)) {
      skipped.push({ name: docItem?.name ?? "", reason: "missing_or_invalid_profile_id" });
      continue;
    }

    const legacyRelativePath = `${collectionId}/${docId}`;
    const legacyName = docItem.name || `${documentsRoot}/${legacyRelativePath}`;
    const ts = extractDocTimestampMs(docItem);

    if (collectionId === "social_link_settings") {
      const platform = extractStringField(fields, "platform").toLowerCase();
      if (!VALID_SOCIAL_PLATFORMS.has(platform)) {
        skipped.push({ name: legacyName, reason: "missing_or_invalid_platform" });
        continue;
      }
      const canonicalDocId = `${profileId}_${platform}`;
      if (!isValidFirestoreId(canonicalDocId)) {
        skipped.push({ name: legacyName, reason: "invalid_canonical_social_doc_id" });
        continue;
      }
      validCandidates.push({
        legacyDocId: docId,
        targetDocId: canonicalDocId,
        profileId,
        platform,
        fields,
        legacyRelativePath,
        legacyName,
        timestampMs: ts.timestampMs,
        timestampIso: ts.timestampIso,
      });
    } else {
      validCandidates.push({
        legacyDocId: docId,
        targetDocId: docId,
        profileId,
        platform: null,
        fields,
        legacyRelativePath,
        legacyName,
        timestampMs: ts.timestampMs,
        timestampIso: ts.timestampIso,
      });
    }
  }

  let selectedCandidates = validCandidates;

  if (collectionId === "social_link_settings") {
    const grouped = new Map();
    for (const candidate of validCandidates) {
      const key = `${candidate.profileId}::${candidate.platform}`;
      const list = grouped.get(key);
      if (list) list.push(candidate);
      else grouped.set(key, [candidate]);
    }

    selectedCandidates = [];
    for (const group of grouped.values()) {
      group.sort((a, b) => {
        if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
        const aIsCanonical = a.legacyDocId === a.targetDocId ? 1 : 0;
        const bIsCanonical = b.legacyDocId === b.targetDocId ? 1 : 0;
        if (bIsCanonical !== aIsCanonical) return bIsCanonical - aIsCanonical;
        return b.legacyDocId.localeCompare(a.legacyDocId);
      });

      const [winner, ...losers] = group;
      selectedCandidates.push(winner);

      if (losers.length > 0) {
        duplicateSocialSettings.push({
          profileId: winner.profileId,
          platform: winner.platform,
          keptLegacyDocId: winner.legacyDocId,
          keptTimestampIso: winner.timestampIso,
          targetRelativePath: `profiles/${winner.profileId}/${collectionId}/${winner.targetDocId}`,
          discarded: losers.map((loser) => ({
            legacyDocId: loser.legacyDocId,
            legacyRelativePath: loser.legacyRelativePath,
            timestampIso: loser.timestampIso,
          })),
        });

        for (const loser of losers) {
          legacyDocNames.push(loser.legacyName);
          const ledgerDocId = `${collectionId}__${loser.legacyDocId}`;
          if (!existingLedgerIds.has(ledgerDocId)) {
            discardedLegacy.push({
              ledgerDocId,
              collectionId,
              legacyDocId: loser.legacyDocId,
              legacyRelativePath: loser.legacyRelativePath,
              targetRelativePath: `profiles/${winner.profileId}/${collectionId}/${winner.targetDocId}`,
              profileId: winner.profileId,
              action: "dedup_discarded",
            });
          }
        }
      }
    }
  }

  for (const item of selectedCandidates) {
    const targetRelativePath = `profiles/${item.profileId}/${collectionId}/${item.targetDocId}`;
    const targetName = `${documentsRoot}/${targetRelativePath}`;
    const ledgerDocId = `${collectionId}__${item.legacyDocId}`;
    const targetFields = {
      ...item.fields,
      id: { stringValue: item.targetDocId },
      profile_id: { stringValue: item.profileId },
      ...(item.platform ? { platform: { stringValue: item.platform } } : {}),
    };

    legacyDocNames.push(item.legacyName);

    const plannedRecord = {
      docId: item.targetDocId,
      legacyDocId: item.legacyDocId,
      ledgerDocId,
      collectionId,
      profileId: item.profileId,
      platform: item.platform,
      targetRelativePath,
      targetName,
      legacyRelativePath: item.legacyRelativePath,
      legacyName: item.legacyName,
      fields: targetFields,
    };

    if (existingLedgerIds.has(ledgerDocId)) {
      alreadyMigrated.push({ ...plannedRecord, reason: "ledger_exists" });
      continue;
    }

    if (existingTargetPaths.has(targetRelativePath)) {
      existingTargetsToRecordInLedger.push({
        ...plannedRecord,
        action: "skipped_existing_target",
      });
      continue;
    }

    copies.push(plannedRecord);
  }

  return {
    copies,
    alreadyMigrated,
    existingTargetsToRecordInLedger,
    discardedLegacy,
    duplicateSocialSettings,
    legacyDocNames,
    skipped,
  };
}

export function chunkArray(items, chunkSize = 400) {
  if (chunkSize <= 0) throw new Error("chunkSize must be positive");
  const chunks = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Generates create-only writes (`currentDocument: { exists: false }`) so re-runs
 * can NEVER overwrite newer user edits in the subcollection.
 */
export function buildMigrationCommitWrites(copies) {
  return copies.map((item) => ({
    update: {
      name: item.targetName,
      fields: item.fields,
    },
    currentDocument: { exists: false },
  }));
}

export function buildLedgerCommitWrites({
  projectId,
  databaseId,
  records,
  migratedAtIso = new Date().toISOString(),
}) {
  const documentsRoot = `projects/${projectId}/databases/${databaseId}/documents`;
  return records.map((item) => ({
    update: {
      name: `${documentsRoot}/${MIGRATION_LEDGER_COLLECTION}/${item.ledgerDocId}`,
      fields: {
        collection_id: { stringValue: item.collectionId },
        legacy_doc_id: { stringValue: item.legacyDocId },
        legacy_path: { stringValue: item.legacyRelativePath },
        target_path: { stringValue: item.targetRelativePath },
        profile_id: { stringValue: item.profileId },
        action: { stringValue: item.action ?? "copied" },
        migrated_at: { timestampValue: migratedAtIso },
      },
    },
    currentDocument: { exists: false },
  }));
}

export function buildLegacyDeleteWrites(legacyDocNames) {
  return legacyDocNames.map((name) => ({ delete: name }));
}

export function buildUpsertCommitWrites(items) {
  return items.map((item) => ({
    update: {
      name: item.targetName,
      fields: item.fields,
    },
  }));
}

/**
 * Plans a reverse migration from subcollections (`profiles/{profileId}/{collectionId}/*`)
 * back to top-level legacy collections (`{collectionId}/*`) for safe rollback after reopening.
 *
 * Preserves ALL edits, creations, AND deletions made in the new paths:
 * - New/edited subcollection docs overwrite legacy docs (`upserts`).
 * - Legacy docs recorded in the migration ledger that no longer exist in the subcollection
 *   are deleted from legacy (`legacyDeletes`) instead of restoring deleted items.
 * - Duplicate social settings are resolved newest-first, and non-canonical legacy social docs
 *   superseded by `${profileId}_${platform}` are also cleaned up.
 */
export function buildReverseMigrationPlan({
  projectId,
  databaseId,
  collectionId,
  subcollectionDocs,
  legacyDocs,
  ledgerDocs = [],
}) {
  if (!projectId || !databaseId) {
    throw new Error("projectId and databaseId are required");
  }
  if (!MIGRATION_SUPPORTED_COLLECTIONS.includes(collectionId)) {
    throw new Error(`Unsupported collection for reverse migration: ${collectionId}`);
  }

  const documentsRoot = `projects/${projectId}/databases/${databaseId}/documents`;

  const ledgerByLegacyDocId = new Set();
  const ledgerDocNames = [];
  for (const ledgerItem of ledgerDocs) {
    const lFields = ledgerItem?.fields;
    const lCollection = extractStringField(lFields, "collection_id");
    if (lCollection !== collectionId) continue;
    const lLegacyId = extractStringField(lFields, "legacy_doc_id");
    if (lLegacyId) ledgerByLegacyDocId.add(lLegacyId);
    if (ledgerItem?.name) ledgerDocNames.push(ledgerItem.name);
  }

  const legacyByDocId = new Map();
  const legacyByGroupKey = new Map();
  for (const legacyItem of legacyDocs) {
    const docId = extractDocIdFromName(legacyItem?.name);
    const fields = legacyItem?.fields;
    if (!isValidFirestoreId(docId) || !fields || typeof fields !== "object") continue;
    const profileId = extractStringField(fields, "profile_id");
    if (!isValidFirestoreId(profileId)) continue;
    const platform =
      collectionId === "social_link_settings"
        ? extractStringField(fields, "platform").toLowerCase()
        : null;
    const legacyName = legacyItem.name || `${documentsRoot}/${collectionId}/${docId}`;
    const entry = {
      docId,
      profileId,
      platform,
      fields,
      legacyName,
      relativePath: `${collectionId}/${docId}`,
    };
    legacyByDocId.set(docId, entry);
    if (collectionId === "social_link_settings" && platform) {
      const key = `${profileId}::${platform}`;
      const list = legacyByGroupKey.get(key);
      if (list) list.push(entry);
      else legacyByGroupKey.set(key, [entry]);
    }
  }

  const validSubDocs = [];
  const subcollectionDocNames = [];
  const skipped = [];

  for (const subItem of subcollectionDocs) {
    const docId = extractDocIdFromName(subItem?.name);
    const fields = subItem?.fields;
    if (!isValidFirestoreId(docId) || !fields || typeof fields !== "object") {
      skipped.push({ name: subItem?.name ?? "", reason: "invalid_doc_shape" });
      continue;
    }
    const profileId =
      extractProfileIdFromSubcollectionName(subItem?.name, collectionId) ||
      extractStringField(fields, "profile_id");
    if (!isValidFirestoreId(profileId)) {
      skipped.push({ name: subItem?.name ?? "", reason: "missing_or_invalid_profile_id" });
      continue;
    }
    const subName = subItem.name || `${documentsRoot}/profiles/${profileId}/${collectionId}/${docId}`;
    subcollectionDocNames.push(subName);

    const ts = extractDocTimestampMs(subItem);
    if (collectionId === "social_link_settings") {
      const platform = extractStringField(fields, "platform").toLowerCase();
      if (!VALID_SOCIAL_PLATFORMS.has(platform)) {
        skipped.push({ name: subName, reason: "missing_or_invalid_platform" });
        continue;
      }
      const canonicalDocId = `${profileId}_${platform}`;
      validSubDocs.push({
        subDocId: docId,
        targetLegacyDocId: canonicalDocId,
        profileId,
        platform,
        fields,
        subName,
        timestampMs: ts.timestampMs,
        timestampIso: ts.timestampIso,
      });
    } else {
      validSubDocs.push({
        subDocId: docId,
        targetLegacyDocId: docId,
        profileId,
        platform: null,
        fields,
        subName,
        timestampMs: ts.timestampMs,
        timestampIso: ts.timestampIso,
      });
    }
  }

  let selectedSubDocs = validSubDocs;
  const duplicateSubcollectionSocialSettings = [];

  if (collectionId === "social_link_settings") {
    const grouped = new Map();
    for (const item of validSubDocs) {
      const key = `${item.profileId}::${item.platform}`;
      const list = grouped.get(key);
      if (list) list.push(item);
      else grouped.set(key, [item]);
    }
    selectedSubDocs = [];
    for (const group of grouped.values()) {
      group.sort((a, b) => {
        if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
        const aCanon = a.subDocId === a.targetLegacyDocId ? 1 : 0;
        const bCanon = b.subDocId === b.targetLegacyDocId ? 1 : 0;
        if (bCanon !== aCanon) return bCanon - aCanon;
        return b.subDocId.localeCompare(a.subDocId);
      });
      const [winner, ...losers] = group;
      selectedSubDocs.push(winner);
      if (losers.length > 0) {
        duplicateSubcollectionSocialSettings.push({
          profileId: winner.profileId,
          platform: winner.platform,
          keptSubDocId: winner.subDocId,
          keptTimestampIso: winner.timestampIso,
          discardedSubDocIds: losers.map((l) => l.subDocId),
        });
      }
    }
  }

  const upserts = [];
  let unchangedCount = 0;
  const activeLegacyKeys = new Set();
  const activeCanonicalSocialKeys = new Set();
  const expectedLegacyTargetNames = [];

  for (const item of selectedSubDocs) {
    const targetRelativePath = `${collectionId}/${item.targetLegacyDocId}`;
    const targetName = `${documentsRoot}/${targetRelativePath}`;
    const legacyFields = {
      ...item.fields,
      id: { stringValue: item.targetLegacyDocId },
      profile_id: { stringValue: item.profileId },
      ...(item.platform ? { platform: { stringValue: item.platform } } : {}),
    };

    expectedLegacyTargetNames.push(targetName);
    activeLegacyKeys.add(item.targetLegacyDocId);
    if (item.platform) {
      activeCanonicalSocialKeys.add(`${item.profileId}::${item.platform}`);
    }

    const existingLegacy = legacyByDocId.get(item.targetLegacyDocId);
    if (existingLegacy && areFirestoreFieldsEqual(existingLegacy.fields, legacyFields)) {
      unchangedCount += 1;
    } else {
      upserts.push({
        docId: item.targetLegacyDocId,
        profileId: item.profileId,
        platform: item.platform,
        targetRelativePath,
        targetName,
        fields: legacyFields,
        mode: existingLegacy ? "update" : "recreate",
      });
    }
  }

  const legacyDeletes = [];
  const legacyDeleteReasons = [];

  for (const legacyEntry of legacyByDocId.values()) {
    if (collectionId === "custom_links") {
      if (!activeLegacyKeys.has(legacyEntry.docId) && ledgerByLegacyDocId.has(legacyEntry.docId)) {
        legacyDeletes.push(legacyEntry.legacyName);
        legacyDeleteReasons.push({
          legacyRelativePath: legacyEntry.relativePath,
          reason: "deleted_in_subcollection_after_migration",
        });
      }
    } else {
      const groupKey = `${legacyEntry.profileId}::${legacyEntry.platform}`;
      const canonicalId = `${legacyEntry.profileId}_${legacyEntry.platform}`;
      if (activeCanonicalSocialKeys.has(groupKey)) {
        if (legacyEntry.docId !== canonicalId) {
          legacyDeletes.push(legacyEntry.legacyName);
          legacyDeleteReasons.push({
            legacyRelativePath: legacyEntry.relativePath,
            reason: "superseded_by_canonical_social_setting",
          });
        }
      } else if (ledgerByLegacyDocId.has(legacyEntry.docId)) {
        legacyDeletes.push(legacyEntry.legacyName);
        legacyDeleteReasons.push({
          legacyRelativePath: legacyEntry.relativePath,
          reason: "deleted_in_subcollection_after_migration",
        });
      }
    }
  }

  return {
    upserts,
    unchangedCount,
    expectedLegacyTargetNames,
    legacyDeletes,
    legacyDeleteReasons,
    subcollectionDeletes: subcollectionDocNames,
    ledgerDeletes: ledgerDocNames,
    duplicateSubcollectionSocialSettings,
    skipped,
  };
}
