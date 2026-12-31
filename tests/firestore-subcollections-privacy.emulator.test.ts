/**
 * Firestore Emulator security tests for subcollection isolation, paused-profile
 * protection, collection-group denial, and legacy top-level collection lockdown.
 *
 * Run with Java + Firebase CLI:
 *   npm run test:emulator
 */

import fs from "node:fs";
import path from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

import firebaseConfig from "../firebase-applet-config.json";

const ALICE_UID = "alice_uid_001";
const BOB_UID = "bob_uid_002";

let testEnv: RulesTestEnvironment;

function makeProfileDoc(uid: string, username: string) {
  const now = Timestamp.now();
  return {
    id: uid,
    username,
    display_name: username,
    bio: null,
    avatar_path: null,
    cover_photo_path: null,
    cover_photo_x: 50,
    cover_photo_y: 50,
    show_qr_button: true,
    verified: false,
    instagram_url: null,
    facebook_url: null,
    tiktok_url: null,
    snapchat_url: null,
    linkedin_url: null,
    x_url: null,
    youtube_url: null,
    whatsapp_url: null,
    telegram_url: null,
    discord_url: null,
    github_url: null,
    steam_url: null,
    epicgames_url: null,
    threads_url: null,
    reddit_url: null,
    twitch_url: null,
    card_background_type: "default",
    card_background_color: "#ffffff",
    card_gradient_color: "#000000",
    card_gradient_angle: 135,
    social_icon_color: null,
    social_icon_bg_color: null,
    page_background_type: "default",
    page_background_color: "#ffffff",
    page_background_gradient: null,
    page_gradient_color: "#000000",
    page_gradient_angle: 135,
    page_background_image_url: null,
    page_background_image_mode: "cover",
    page_background_use_image: false,
    page_background_video_url: null,
    page_background_media_type: "image",
    name_font_family: "display",
    name_font_weight: 900,
    name_font_style: "normal",
    bio_font_family: "sans",
    bio_font_weight: 400,
    bio_font_style: "normal",
    name_color: null,
    bio_color: null,
    qr_foreground_color: "#000000",
    qr_background_color: "#ffffff",
    qr_margin: 10,
    qr_error_correction: "M",
    qr_module_shape: "square",
    qr_eye_shape: "square",
    created_at: now,
    updated_at: now,
  };
}

function makeCustomLinkDoc(id: string, profileId: string, enabled: boolean) {
  const now = Timestamp.now();
  return {
    id,
    profile_id: profileId,
    name: `Link ${id}`,
    url: `https://example.com/${id}`,
    icon: "globe",
    enabled,
    position: 0,
    link_type: "link",
    created_at: now,
    updated_at: now,
  };
}

function makeSocialSettingDoc(id: string, profileId: string, platform: string) {
  const now = Timestamp.now();
  return {
    id,
    profile_id: profileId,
    platform,
    enabled: true,
    position: 0,
    created_at: now,
    updated_at: now,
  };
}

describe("Firestore rules — custom_links & social_link_settings subcollections privacy", () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), "firestore.rules"), "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: firebaseConfig.projectId,
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminDb = ctx.firestore();
      await setDoc(doc(adminDb, "profiles", ALICE_UID), makeProfileDoc(ALICE_UID, "alice"));
      await setDoc(doc(adminDb, "profiles", BOB_UID), makeProfileDoc(BOB_UID, "bob"));

      await setDoc(
        doc(adminDb, "profiles", ALICE_UID, "custom_links", "alice_enabled"),
        makeCustomLinkDoc("alice_enabled", ALICE_UID, true),
      );
      await setDoc(
        doc(adminDb, "profiles", ALICE_UID, "custom_links", "alice_hidden"),
        makeCustomLinkDoc("alice_hidden", ALICE_UID, false),
      );
      await setDoc(
        doc(adminDb, "profiles", BOB_UID, "custom_links", "bob_enabled"),
        makeCustomLinkDoc("bob_enabled", BOB_UID, true),
      );

      await setDoc(
        doc(adminDb, "profiles", ALICE_UID, "social_link_settings", `${ALICE_UID}_github`),
        makeSocialSettingDoc(`${ALICE_UID}_github`, ALICE_UID, "github"),
      );
      await setDoc(
        doc(adminDb, "profiles", BOB_UID, "social_link_settings", `${BOB_UID}_x`),
        makeSocialSettingDoc(`${BOB_UID}_x`, BOB_UID, "x"),
      );

      // Seed legacy top-level documents to verify lockdown
      await setDoc(
        doc(adminDb, "custom_links", "legacy_alice"),
        makeCustomLinkDoc("legacy_alice", ALICE_UID, true),
      );
      await setDoc(
        doc(adminDb, "social_link_settings", "legacy_alice_github"),
        makeSocialSettingDoc("legacy_alice_github", ALICE_UID, "github"),
      );
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it("denies listing all users' links or social settings via collectionGroup or legacy top-level collections", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const aliceDb = testEnv.authenticatedContext(ALICE_UID, { email_verified: true }).firestore();

    // Collection-group queries across users must be rejected for everyone
    await assertFails(getDocs(collectionGroup(anonDb, "custom_links")));
    await assertFails(getDocs(collectionGroup(aliceDb, "custom_links")));
    await assertFails(getDocs(collectionGroup(anonDb, "social_link_settings")));
    await assertFails(getDocs(collectionGroup(aliceDb, "social_link_settings")));

    // Legacy top-level collections must deny ALL read and write operations
    await assertFails(getDoc(doc(anonDb, "custom_links", "legacy_alice")));
    await assertFails(getDocs(collection(anonDb, "custom_links")));
    await assertFails(getDoc(doc(aliceDb, "custom_links", "legacy_alice")));
    await assertFails(
      getDocs(query(collection(aliceDb, "custom_links"), where("profile_id", "==", ALICE_UID))),
    );
    await assertFails(
      setDoc(
        doc(aliceDb, "custom_links", "new_legacy"),
        makeCustomLinkDoc("new_legacy", ALICE_UID, true),
      ),
    );
    await assertFails(deleteDoc(doc(aliceDb, "custom_links", "legacy_alice")));

    await assertFails(getDoc(doc(anonDb, "social_link_settings", "legacy_alice_github")));
    await assertFails(getDocs(collection(anonDb, "social_link_settings")));
    await assertFails(getDoc(doc(aliceDb, "social_link_settings", "legacy_alice_github")));
    await assertFails(
      setDoc(
        doc(aliceDb, "social_link_settings", "new_legacy_x"),
        makeSocialSettingDoc("new_legacy_x", ALICE_UID, "x"),
      ),
    );
    await assertFails(deleteDoc(doc(aliceDb, "social_link_settings", "legacy_alice_github")));
  });

  it("treats a missing public_page_status doc as active while still blocking disabled links from visitors", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    // Missing public_page_status/{alice} => page is active; enabled links and settings are readable
    await assertSucceeds(
      getDoc(doc(anonDb, "profiles", ALICE_UID, "custom_links", "alice_enabled")),
    );
    await assertSucceeds(
      getDoc(doc(anonDb, "profiles", ALICE_UID, "social_link_settings", `${ALICE_UID}_github`)),
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(anonDb, "profiles", ALICE_UID, "custom_links"),
          where("enabled", "==", true),
        ),
      ),
    );
    await assertSucceeds(
      getDocs(collection(anonDb, "profiles", ALICE_UID, "social_link_settings")),
    );

    // Disabled custom link & unfiltered list query remain blocked for non-owners
    await assertFails(getDoc(doc(anonDb, "profiles", ALICE_UID, "custom_links", "alice_hidden")));
    await assertFails(getDocs(collection(anonDb, "profiles", ALICE_UID, "custom_links")));
  });

  it("blocks non-owner reads of custom_links and social_link_settings when the public page is paused", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "public_page_status", ALICE_UID), {
        user_id: ALICE_UID,
        enabled: false,
        disabled_until: null,
        updated_at: Timestamp.now(),
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const bobDb = testEnv.authenticatedContext(BOB_UID, { email_verified: true }).firestore();
    const aliceDb = testEnv.authenticatedContext(ALICE_UID, { email_verified: true }).firestore();

    // Unauthenticated visitors and other signed-in users are blocked from reading paused profile links/settings
    for (const readerDb of [anonDb, bobDb]) {
      await assertFails(
        getDoc(doc(readerDb, "profiles", ALICE_UID, "custom_links", "alice_enabled")),
      );
      await assertFails(
        getDocs(
          query(
            collection(readerDb, "profiles", ALICE_UID, "custom_links"),
            where("enabled", "==", true),
          ),
        ),
      );
      await assertFails(
        getDoc(doc(readerDb, "profiles", ALICE_UID, "social_link_settings", `${ALICE_UID}_github`)),
      );
      await assertFails(
        getDocs(collection(readerDb, "profiles", ALICE_UID, "social_link_settings")),
      );
    }

    // Owner (Alice) retains full access in dashboard while her page is paused
    await assertSucceeds(getDocs(collection(aliceDb, "profiles", ALICE_UID, "custom_links")));
    await assertSucceeds(
      getDocs(collection(aliceDb, "profiles", ALICE_UID, "social_link_settings")),
    );
  });

  it("blocks reads during an active future timed pause and restores reads once expired", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    // Active pause until +1h in the future -> blocked
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "public_page_status", ALICE_UID), {
        user_id: ALICE_UID,
        enabled: false,
        disabled_until: Date.now() + 60 * 60 * 1000,
        updated_at: Timestamp.now(),
      });
    });

    await assertFails(
      getDocs(
        query(
          collection(anonDb, "profiles", ALICE_UID, "custom_links"),
          where("enabled", "==", true),
        ),
      ),
    );
    await assertFails(getDocs(collection(anonDb, "profiles", ALICE_UID, "social_link_settings")));

    // Expired timed pause -> active again
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "public_page_status", ALICE_UID), {
        user_id: ALICE_UID,
        enabled: false,
        disabled_until: Date.now() - 60_000,
        updated_at: Timestamp.now(),
      });
    });

    await assertSucceeds(
      getDocs(
        query(
          collection(anonDb, "profiles", ALICE_UID, "custom_links"),
          where("enabled", "==", true),
        ),
      ),
    );
    await assertSucceeds(
      getDocs(collection(anonDb, "profiles", ALICE_UID, "social_link_settings")),
    );
  });

  it("prevents cross-user writes and profile_id spoofing under another user's subcollection", async () => {
    const bobDb = testEnv.authenticatedContext(BOB_UID, { email_verified: true }).firestore();

    await assertFails(
      setDoc(
        doc(bobDb, "profiles", ALICE_UID, "custom_links", "spoof_1"),
        makeCustomLinkDoc("spoof_1", BOB_UID, true),
      ),
    );
    await assertFails(
      setDoc(
        doc(bobDb, "profiles", ALICE_UID, "custom_links", "spoof_2"),
        makeCustomLinkDoc("spoof_2", ALICE_UID, true),
      ),
    );
    await assertFails(
      deleteDoc(doc(bobDb, "profiles", ALICE_UID, "custom_links", "alice_enabled")),
    );
    await assertFails(
      setDoc(
        doc(bobDb, "profiles", ALICE_UID, "social_link_settings", `${ALICE_UID}_github`),
        makeSocialSettingDoc(`${ALICE_UID}_github`, ALICE_UID, "github"),
      ),
    );
  });
});
