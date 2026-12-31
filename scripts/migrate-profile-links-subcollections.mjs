#!/usr/bin/env node
/**
 * Migrates legacy top-level Firestore collections:
 *   - custom_links/{linkId}            -> profiles/{profile_id}/custom_links/{linkId}
 *   - social_link_settings/{settingId} -> profiles/{profile_id}/social_link_settings/{profile_id}_{platform}
 *
 * Idempotency & data-safety guarantees:
 * - Defaults to --dry-run (reads only, makes no writes).
 * - Deduplicates multiple social_link_settings for the same (profile_id, platform) by
 *   keeping the newest record and reporting all discarded duplicates.
 * - Uses create-only preconditions (`currentDocument: { exists: false }`) and an internal
 *   migration ledger (`_migrations/profile_links_v1/items`) so re-running NEVER overwrites
 *   newer subcollection edits and NEVER restores links deleted after migration.
 * - Exports a full JSON backup OUTSIDE the project directory before applying writes/deletes.
 *
 * Usage:
 *   node scripts/migrate-profile-links-subcollections.mjs
 *   node scripts/migrate-profile-links-subcollections.mjs --apply [--backup-dir=/external/path]
 *   node scripts/migrate-profile-links-subcollections.mjs --apply --delete-legacy
 */

import {
  buildFirestoreBaseUrl,
  collectProfileIdsForSubcollections,
  commitWrites,
  docExists,
  listCollectionDocs,
  listSubcollectionsAcrossProfiles,
  loadFirebaseProjectConfig,
  parseArgFlagValue,
  resolveAccessToken,
  writeExternalJsonBackup,
} from "./firestore-migration-rest.mjs";
import {
  MIGRATION_LEDGER_COLLECTION,
  MIGRATION_SUPPORTED_COLLECTIONS,
  buildLedgerCommitWrites,
  buildLegacyDeleteWrites,
  buildMigrationCommitWrites,
  buildSubcollectionMigrationPlan,
  extractDocIdFromName,
} from "./migrate-profile-links-helpers.mjs";

const rawArgs = process.argv.slice(2);
const args = new Set(rawArgs);
const applyChanges = args.has("--apply");
const deleteLegacy = args.has("--delete-legacy");
const backupOnly = args.has("--backup-only");
const customBackupDir = parseArgFlagValue(rawArgs, "--backup-dir");

if (deleteLegacy && !applyChanges) {
  console.error("Refusing --delete-legacy without --apply.");
  process.exit(1);
}

const { projectId, databaseId } = loadFirebaseProjectConfig();
const baseUrl = buildFirestoreBaseUrl(projectId, databaseId);

async function main() {
  const token = resolveAccessToken();
  const modeLabel = applyChanges
    ? deleteLegacy
      ? "APPLY + DELETE LEGACY"
      : "APPLY"
    : backupOnly
      ? "BACKUP-ONLY"
      : "DRY-RUN";
  console.log(`[Migrate] Project=${projectId} Database=${databaseId} Mode=${modeLabel}`);

  const ledgerDocs = await listCollectionDocs(baseUrl, MIGRATION_LEDGER_COLLECTION, token);
  const existingLedgerIds = new Set(
    ledgerDocs.map((d) => extractDocIdFromName(d?.name)).filter(Boolean),
  );

  const legacyDocsByCollection = {};
  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    legacyDocsByCollection[collectionId] = await listCollectionDocs(baseUrl, collectionId, token);
  }

  const profileIds = await collectProfileIdsForSubcollections({
    baseUrl,
    token,
    legacyDocsByCollection,
    ledgerDocs,
  });

  const subcollectionDocsByCollection = {};
  const existingTargetPathsByCollection = {};
  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    const subDocs = await listSubcollectionsAcrossProfiles({
      baseUrl,
      profileIds,
      collectionId,
      token,
    });
    subcollectionDocsByCollection[collectionId] = subDocs;
    const prefix = `/documents/`;
    const paths = new Set();
    for (const d of subDocs) {
      const idx = typeof d?.name === "string" ? d.name.indexOf(prefix) : -1;
      if (idx >= 0) {
        paths.add(d.name.slice(idx + prefix.length));
      }
    }
    existingTargetPathsByCollection[collectionId] = paths;
  }

  const plansByCollection = {};
  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    const plan = buildSubcollectionMigrationPlan({
      projectId,
      databaseId,
      collectionId,
      documents: legacyDocsByCollection[collectionId],
      existingLedgerIds,
      existingTargetPaths: existingTargetPathsByCollection[collectionId],
    });
    plansByCollection[collectionId] = plan;

    console.log(
      `[Migrate] ${collectionId}: legacy=${legacyDocsByCollection[collectionId].length}, toCopy=${plan.copies.length}, alreadyInLedger=${plan.alreadyMigrated.length}, existingTargetsPreserved=${plan.existingTargetsToRecordInLedger.length}, skipped=${plan.skipped.length}`,
    );

    if (plan.duplicateSocialSettings.length > 0) {
      console.warn(
        `[Migrate] Duplicate social_link_settings resolved (keeping newest, reporting all ${plan.duplicateSocialSettings.length} conflicts):`,
        JSON.stringify(plan.duplicateSocialSettings, null, 2),
      );
    }

    if (plan.skipped.length > 0) {
      console.warn(`[Migrate] Skipped ${collectionId} records:`, plan.skipped);
    }
  }

  if (applyChanges || backupOnly) {
    const backupFile = writeExternalJsonBackup({
      projectId,
      customBackupDir,
      prefix: "forward-migration-backup",
      payload: {
        createdAt: new Date().toISOString(),
        projectId,
        databaseId,
        mode: modeLabel,
        legacyDocsByCollection,
        subcollectionDocsByCollection,
        ledgerDocs,
        duplicateSocialSettings: plansByCollection["social_link_settings"].duplicateSocialSettings,
      },
    });
    console.log(`[Migrate] External JSON backup saved outside repo: ${backupFile}`);
  }

  if (!applyChanges) {
    console.log(
      backupOnly
        ? "[Migrate] Backup complete (no Firestore writes made)."
        : "[Migrate] Dry-run complete. Pass --apply to write subcollection documents.",
    );
    return;
  }

  const migratedAtIso = new Date().toISOString();

  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    const plan = plansByCollection[collectionId];

    if (plan.copies.length > 0) {
      await commitWrites(baseUrl, buildMigrationCommitWrites(plan.copies), token, {
        allowPreconditionSkip: true,
      });
      console.log(
        `[Migrate] ${collectionId}: copied ${plan.copies.length} docs into subcollections (create-only, no overwrites).`,
      );
    }

    const ledgerRecords = [
      ...plan.copies.map((item) => ({ ...item, action: "copied" })),
      ...plan.existingTargetsToRecordInLedger,
      ...plan.discardedLegacy,
    ];
    if (ledgerRecords.length > 0) {
      await commitWrites(
        baseUrl,
        buildLedgerCommitWrites({
          projectId,
          databaseId,
          records: ledgerRecords,
          migratedAtIso,
        }),
        token,
        { allowPreconditionSkip: true },
      );
      for (const rec of ledgerRecords) {
        existingLedgerIds.add(rec.ledgerDocId);
      }
      console.log(
        `[Migrate] ${collectionId}: recorded ${ledgerRecords.length} migration ledger entries.`,
      );
    }

    if (deleteLegacy && plan.legacyDocNames.length > 0) {
      for (const item of plan.copies) {
        const verified = await docExists(item.targetName, token);
        if (!verified) {
          throw new Error(
            `Aborting legacy deletion: copied target doc missing after write (${item.targetRelativePath})`,
          );
        }
      }
      // Every entry in plan.legacyDocNames is guaranteed to be either freshly copied,
      // previously recorded in the ledger (including links later deleted by their owner),
      // or an older duplicate social setting superseded by the canonical newest doc.
      await commitWrites(baseUrl, buildLegacyDeleteWrites(plan.legacyDocNames), token);
      console.log(
        `[Migrate] ${collectionId}: deleted ${plan.legacyDocNames.length} verified legacy docs.`,
      );
    }
  }

  console.log("[Migrate] Complete.");
}

main().catch((err) => {
  console.error("[Migrate] Fatal error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
