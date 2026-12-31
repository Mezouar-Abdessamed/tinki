import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  MIGRATION_LEDGER_COLLECTION,
  assertExternalBackupDir,
  buildLedgerCommitWrites,
  buildMigrationCommitWrites,
  buildReverseMigrationPlan,
  buildSubcollectionMigrationPlan,
  resolveBackupDir,
} from "../scripts/migrate-profile-links-helpers.mjs";

const PROJECT_ID = "proj-1";
const DB_ID = "db-1";
const DOC_ROOT = `projects/${PROJECT_ID}/databases/${DB_ID}/documents`;

describe("subcollection forward & reverse migration rollout safety", () => {
  it("refuses JSON backups inside the project folder and resolves default backups externally", () => {
    const projectRoot = "/workspace/tinki";
    expect(() => assertExternalBackupDir("/workspace/tinki", projectRoot)).toThrow(/outside/i);
    expect(() => assertExternalBackupDir("/workspace/tinki/backups", projectRoot)).toThrow(
      /outside/i,
    );

    const externalDefault = resolveBackupDir({
      projectId: PROJECT_ID,
      homeDir: "/home/tester",
      projectRoot,
    });
    expect(externalDefault).toBe(path.resolve("/home/tester/.tinki-backups", PROJECT_ID));
    expect(assertExternalBackupDir("/home/tester/.tinki-backups/proj-1", projectRoot)).toBe(
      path.resolve("/home/tester/.tinki-backups/proj-1"),
    );
  });

  it("never overwrites newer subcollection edits and never restores links deleted after migration", () => {
    const legacyCustomLinks = [
      {
        name: `${DOC_ROOT}/custom_links/link_edited`,
        fields: {
          id: { stringValue: "link_edited" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Old Title" },
          url: { stringValue: "https://old.example" },
        },
      },
      {
        name: `${DOC_ROOT}/custom_links/link_deleted_by_user`,
        fields: {
          id: { stringValue: "link_deleted_by_user" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Deleted Later" },
          url: { stringValue: "https://deleted.example" },
        },
      },
      {
        name: `${DOC_ROOT}/custom_links/link_new`,
        fields: {
          id: { stringValue: "link_new" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Fresh Link" },
          url: { stringValue: "https://new.example" },
        },
      },
    ];

    // Second migration run:
    // - link_edited exists in ledger AND target subcollection has newer user edits
    // - link_deleted_by_user exists in ledger (it was migrated before, then deleted by Alice)
    // - link_new has never been migrated yet
    const plan = buildSubcollectionMigrationPlan({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      collectionId: "custom_links",
      documents: legacyCustomLinks,
      existingLedgerIds: new Set([
        "custom_links__link_edited",
        "custom_links__link_deleted_by_user",
      ]),
      existingTargetPaths: new Set(["profiles/uid_alice/custom_links/link_edited"]),
    });

    expect(plan.copies.map((c) => c.docId)).toEqual(["link_new"]);
    expect(plan.alreadyMigrated.map((c) => c.legacyDocId)).toEqual([
      "link_edited",
      "link_deleted_by_user",
    ]);

    const writes = buildMigrationCommitWrites(plan.copies);
    expect(writes).toHaveLength(1);
    expect(writes[0]?.currentDocument).toEqual({ exists: false });

    const ledgerWrites = buildLedgerCommitWrites({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      records: plan.copies.map((c) => ({ ...c, action: "copied" })),
      migratedAtIso: "2026-12-31T00:00:00.000Z",
    });
    expect(ledgerWrites[0]?.update?.name).toBe(
      `${DOC_ROOT}/${MIGRATION_LEDGER_COLLECTION}/custom_links__link_new`,
    );
    expect(ledgerWrites[0]?.currentDocument).toEqual({ exists: false });
  });

  it("also skips overwriting an existing target doc when ledger is absent (e.g. concurrent or manual write)", () => {
    const plan = buildSubcollectionMigrationPlan({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      collectionId: "custom_links",
      documents: [
        {
          name: `${DOC_ROOT}/custom_links/link_1`,
          fields: {
            id: { stringValue: "link_1" },
            profile_id: { stringValue: "uid_alice" },
            name: { stringValue: "Stale Legacy" },
            url: { stringValue: "https://stale.example" },
          },
        },
      ],
      existingLedgerIds: new Set(),
      existingTargetPaths: new Set(["profiles/uid_alice/custom_links/link_1"]),
    });

    expect(plan.copies).toEqual([]);
    expect(plan.existingTargetsToRecordInLedger).toHaveLength(1);
    expect(plan.existingTargetsToRecordInLedger[0]?.action).toBe("skipped_existing_target");
  });

  it("keeps the newest social setting when duplicates exist for the same user and platform, canonicalizes the ID, and reports duplicates", () => {
    const plan = buildSubcollectionMigrationPlan({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      collectionId: "social_link_settings",
      documents: [
        {
          name: `${DOC_ROOT}/social_link_settings/rand_older`,
          fields: {
            id: { stringValue: "rand_older" },
            profile_id: { stringValue: "uid_alice" },
            platform: { stringValue: "instagram" },
            enabled: { booleanValue: false },
            position: { integerValue: "5" },
            updated_at: { timestampValue: "2026-01-10T12:00:00.000Z" },
          },
        },
        {
          name: `${DOC_ROOT}/social_link_settings/rand_newest`,
          fields: {
            id: { stringValue: "rand_newest" },
            profile_id: { stringValue: "uid_alice" },
            platform: { stringValue: "instagram" },
            enabled: { booleanValue: true },
            position: { integerValue: "1" },
            updated_at: { timestampValue: "2026-02-20T15:30:00.000Z" },
          },
        },
      ],
    });

    expect(plan.copies).toHaveLength(1);
    expect(plan.copies[0]?.docId).toBe("uid_alice_instagram");
    expect(plan.copies[0]?.targetRelativePath).toBe(
      "profiles/uid_alice/social_link_settings/uid_alice_instagram",
    );
    expect(plan.copies[0]?.fields.enabled).toEqual({ booleanValue: true });
    expect(plan.copies[0]?.fields.id).toEqual({ stringValue: "uid_alice_instagram" });

    expect(plan.duplicateSocialSettings).toHaveLength(1);
    expect(plan.duplicateSocialSettings[0]).toMatchObject({
      profileId: "uid_alice",
      platform: "instagram",
      keptLegacyDocId: "rand_newest",
      keptTimestampIso: "2026-02-20T15:30:00.000Z",
    });
    expect(plan.duplicateSocialSettings[0]?.discarded.map((d) => d.legacyDocId)).toEqual([
      "rand_older",
    ]);
    expect(plan.discardedLegacy.map((d) => d.ledgerDocId)).toEqual([
      "social_link_settings__rand_older",
    ]);
    expect(plan.legacyDocNames).toHaveLength(2);
  });

  it("reverse-migrates edits, newly created links, and deletions back to legacy without losing changes", () => {
    const subLinks = [
      // Edited in new path after reopening
      {
        name: `${DOC_ROOT}/profiles/uid_alice/custom_links/link_1`,
        fields: {
          id: { stringValue: "link_1" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Updated In New App" },
          url: { stringValue: "https://updated.example" },
        },
      },
      // Newly created in new path after reopening
      {
        name: `${DOC_ROOT}/profiles/uid_alice/custom_links/link_created_post_launch`,
        fields: {
          id: { stringValue: "link_created_post_launch" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Created After Launch" },
          url: { stringValue: "https://postlaunch.example" },
        },
      },
      // Unchanged relative to legacy
      {
        name: `${DOC_ROOT}/profiles/uid_alice/custom_links/link_same`,
        fields: {
          id: { stringValue: "link_same" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Same" },
          url: { stringValue: "https://same.example" },
        },
      },
    ];

    const legacyLinks = [
      {
        name: `${DOC_ROOT}/custom_links/link_1`,
        fields: {
          id: { stringValue: "link_1" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Original Name" },
          url: { stringValue: "https://original.example" },
        },
      },
      // Existed before and migrated, then deleted by Alice in new subcollection!
      {
        name: `${DOC_ROOT}/custom_links/link_deleted_post_launch`,
        fields: {
          id: { stringValue: "link_deleted_post_launch" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Should Be Deleted On Rollback" },
          url: { stringValue: "https://gone.example" },
        },
      },
      {
        name: `${DOC_ROOT}/custom_links/link_same`,
        fields: {
          id: { stringValue: "link_same" },
          profile_id: { stringValue: "uid_alice" },
          name: { stringValue: "Same" },
          url: { stringValue: "https://same.example" },
        },
      },
      // Unmigrated invalid orphan (not in ledger): must NOT be deleted blindly
      {
        name: `${DOC_ROOT}/custom_links/orphan`,
        fields: {
          name: { stringValue: "Orphan" },
        },
      },
    ];

    const ledgerDocs = [
      {
        name: `${DOC_ROOT}/${MIGRATION_LEDGER_COLLECTION}/custom_links__link_1`,
        fields: {
          collection_id: { stringValue: "custom_links" },
          legacy_doc_id: { stringValue: "link_1" },
        },
      },
      {
        name: `${DOC_ROOT}/${MIGRATION_LEDGER_COLLECTION}/custom_links__link_deleted_post_launch`,
        fields: {
          collection_id: { stringValue: "custom_links" },
          legacy_doc_id: { stringValue: "link_deleted_post_launch" },
        },
      },
      {
        name: `${DOC_ROOT}/${MIGRATION_LEDGER_COLLECTION}/custom_links__link_same`,
        fields: {
          collection_id: { stringValue: "custom_links" },
          legacy_doc_id: { stringValue: "link_same" },
        },
      },
    ];

    const reverseCustomPlan = buildReverseMigrationPlan({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      collectionId: "custom_links",
      subcollectionDocs: subLinks,
      legacyDocs: legacyLinks,
      ledgerDocs,
    });

    expect(reverseCustomPlan.unchangedCount).toBe(1);
    expect(reverseCustomPlan.upserts.map((u) => `${u.mode}:${u.docId}`)).toEqual([
      "update:link_1",
      "recreate:link_created_post_launch",
    ]);
    expect(reverseCustomPlan.legacyDeletes).toEqual([
      `${DOC_ROOT}/custom_links/link_deleted_post_launch`,
    ]);
    expect(reverseCustomPlan.ledgerDeletes).toHaveLength(3);
    expect(reverseCustomPlan.subcollectionDeletes).toHaveLength(3);

    // Also verify social_link_settings reverse migration cleans up superseded non-canonical legacy docs
    const reverseSocialPlan = buildReverseMigrationPlan({
      projectId: PROJECT_ID,
      databaseId: DB_ID,
      collectionId: "social_link_settings",
      subcollectionDocs: [
        {
          name: `${DOC_ROOT}/profiles/uid_alice/social_link_settings/uid_alice_github`,
          fields: {
            id: { stringValue: "uid_alice_github" },
            profile_id: { stringValue: "uid_alice" },
            platform: { stringValue: "github" },
            enabled: { booleanValue: false },
            position: { integerValue: "2" },
          },
        },
      ],
      legacyDocs: [
        {
          name: `${DOC_ROOT}/social_link_settings/rand_old_github`,
          fields: {
            id: { stringValue: "rand_old_github" },
            profile_id: { stringValue: "uid_alice" },
            platform: { stringValue: "github" },
            enabled: { booleanValue: true },
            position: { integerValue: "0" },
          },
        },
      ],
      ledgerDocs: [],
    });

    expect(reverseSocialPlan.upserts.map((u) => u.docId)).toEqual(["uid_alice_github"]);
    expect(reverseSocialPlan.legacyDeletes).toEqual([
      `${DOC_ROOT}/social_link_settings/rand_old_github`,
    ]);
  });

  it("saveSocialLinkSettingsFirestore checks existing document IDs rather than only platform names", () => {
    const repoSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/lib/firestore-repository.ts"),
      "utf8",
    );
    const fnMatch = repoSource.match(
      /export async function saveSocialLinkSettingsFirestore[\s\S]*?\n\}/,
    );
    expect(fnMatch).toBeTruthy();
    expect(fnMatch?.[0]).toContain("existingDocIds.has(docId)");
    expect(fnMatch?.[0]).not.toContain("existingPlatforms.has(");
  });

  it("never leaves JSON backup artifacts inside process.cwd() during test runs", () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "tinki-ext-backup-"));
    try {
      expect(assertExternalBackupDir(tempDir, process.cwd())).toBe(tempDir);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
