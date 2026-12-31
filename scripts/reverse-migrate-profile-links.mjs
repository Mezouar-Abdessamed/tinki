#!/usr/bin/env node
/**
 * Reverse-migrates data from subcollections back to top-level legacy collections:
 *   - profiles/{profileId}/custom_links/{linkId}            -> custom_links/{linkId}
 *   - profiles/{profileId}/social_link_settings/{settingId} -> social_link_settings/{profileId}_{platform}
 *
 * Designed for emergency rollbacks AFTER reopening to the new app:
 * - Preserves ALL creations and edits made in the new subcollection paths.
 * - Propagates ALL deletions made in the new paths (using the forward migration ledger
 *   so links deleted by users after migration are also deleted from legacy instead of returning).
 * - Deduplicates social settings newest-first and removes superseded non-canonical legacy rows.
 * - Exports an external JSON backup (outside the project directory) before mutating Firestore.
 * - After verifying legacy writes/deletes, clears the forward ledger and reverted subcollections
 *   (unless `--keep-subcollections` is passed) so a subsequent re-migration starts clean.
 *
 * Usage:
 *   node scripts/reverse-migrate-profile-links.mjs
 *   node scripts/reverse-migrate-profile-links.mjs --apply [--backup-dir=/external/path] [--keep-subcollections]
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
  buildLegacyDeleteWrites,
  buildReverseMigrationPlan,
  buildUpsertCommitWrites,
} from "./migrate-profile-links-helpers.mjs";

const rawArgs = process.argv.slice(2);
const args = new Set(rawArgs);
const applyChanges = args.has("--apply");
const keepSubcollections = args.has("--keep-subcollections");
const customBackupDir = parseArgFlagValue(rawArgs, "--backup-dir");

const { projectId, databaseId } = loadFirebaseProjectConfig();
const baseUrl = buildFirestoreBaseUrl(projectId, databaseId);

async function main() {
  const token = resolveAccessToken();
  const modeLabel = applyChanges
    ? keepSubcollections
      ? "APPLY (KEEP SUBCOLLECTIONS)"
      : "APPLY (FULL ROLLBACK SYNC)"
    : "DRY-RUN";
  console.log(`[ReverseMigrate] Project=${projectId} Database=${databaseId} Mode=${modeLabel}`);

  const ledgerDocs = await listCollectionDocs(baseUrl, MIGRATION_LEDGER_COLLECTION, token);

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
  const plansByCollection = {};

  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    const subDocs = await listSubcollectionsAcrossProfiles({
      baseUrl,
      profileIds,
      collectionId,
      token,
    });
    subcollectionDocsByCollection[collectionId] = subDocs;

    const plan = buildReverseMigrationPlan({
      projectId,
      databaseId,
      collectionId,
      subcollectionDocs: subDocs,
      legacyDocs: legacyDocsByCollection[collectionId],
      ledgerDocs,
    });
    plansByCollection[collectionId] = plan;

    console.log(
      `[ReverseMigrate] ${collectionId}: subcollection=${subDocs.length}, legacy=${legacyDocsByCollection[collectionId].length}, upsertsToLegacy=${plan.upserts.length}, unchanged=${plan.unchangedCount}, deletesFromLegacy=${plan.legacyDeletes.length}, skipped=${plan.skipped.length}`,
    );

    if (plan.duplicateSubcollectionSocialSettings.length > 0) {
      console.warn(
        `[ReverseMigrate] Duplicate subcollection social_link_settings resolved (kept newest):`,
        JSON.stringify(plan.duplicateSubcollectionSocialSettings, null, 2),
      );
    }
    if (plan.legacyDeleteReasons.length > 0) {
      console.log(
        `[ReverseMigrate] Planned legacy deletions (${collectionId}):`,
        JSON.stringify(plan.legacyDeleteReasons, null, 2),
      );
    }
    if (plan.skipped.length > 0) {
      console.warn(`[ReverseMigrate] Skipped ${collectionId} records:`, plan.skipped);
    }
  }

  if (!applyChanges) {
    console.log(
      "[ReverseMigrate] Dry-run complete. Pass --apply during maintenance mode to sync subcollection edits/deletions back to legacy collections.",
    );
    return;
  }

  const backupFile = writeExternalJsonBackup({
    projectId,
    customBackupDir,
    prefix: "reverse-migration-backup",
    payload: {
      createdAt: new Date().toISOString(),
      projectId,
      databaseId,
      mode: modeLabel,
      subcollectionDocsByCollection,
      legacyDocsByCollection,
      ledgerDocs,
    },
  });
  console.log(`[ReverseMigrate] External JSON backup saved outside repo: ${backupFile}`);

  for (const collectionId of MIGRATION_SUPPORTED_COLLECTIONS) {
    const plan = plansByCollection[collectionId];

    if (plan.upserts.length > 0) {
      await commitWrites(baseUrl, buildUpsertCommitWrites(plan.upserts), token);
      console.log(
        `[ReverseMigrate] ${collectionId}: upserted ${plan.upserts.length} subcollection docs into top-level legacy collection.`,
      );
    }

    if (plan.legacyDeletes.length > 0) {
      await commitWrites(baseUrl, buildLegacyDeleteWrites(plan.legacyDeletes), token);
      console.log(
        `[ReverseMigrate] ${collectionId}: deleted ${plan.legacyDeletes.length} legacy docs removed or superseded in subcollections.`,
      );
    }

    // Verify every upserted legacy doc exists and every deleted legacy doc is gone
    // before clearing ledger/subcollection state.
    for (const item of plan.upserts) {
      const present = await docExists(item.targetName, token);
      if (!present) {
        throw new Error(
          `Aborting rollback cleanup: expected legacy doc missing after upsert (${item.targetRelativePath})`,
        );
      }
    }
    for (const deletedName of plan.legacyDeletes) {
      const stillPresent = await docExists(deletedName, token);
      if (stillPresent) {
        throw new Error(
          `Aborting rollback cleanup: legacy doc still exists after delete (${deletedName})`,
        );
      }
    }

    if (!keepSubcollections) {
      if (plan.subcollectionDeletes.length > 0) {
        await commitWrites(baseUrl, buildLegacyDeleteWrites(plan.subcollectionDeletes), token);
        console.log(
          `[ReverseMigrate] ${collectionId}: cleaned ${plan.subcollectionDeletes.length} reverted subcollection docs.`,
        );
      }
      if (plan.ledgerDeletes.length > 0) {
        await commitWrites(baseUrl, buildLegacyDeleteWrites(plan.ledgerDeletes), token);
        console.log(
          `[ReverseMigrate] ${collectionId}: cleared ${plan.ledgerDeletes.length} migration ledger entries for clean future retry.`,
        );
      }
    }
  }

  console.log("[ReverseMigrate] Complete.");
}

main().catch((err) => {
  console.error("[ReverseMigrate] Fatal error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
