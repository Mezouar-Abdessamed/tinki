import { afterAll, beforeAll, describe, it, expect } from "vitest";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  writeBatch,
  updateDoc,
  serverTimestamp,
  getDoc,
  deleteField,
  terminate,
  setDoc,
} from "firebase/firestore";
import { buildCreateProfilePayload } from "../src/lib/firestore-payloads";
import { clean } from "../src/lib/personalization";
import { websiteThemes } from "../src/lib/website-theme";

const host = process.env["FIRESTORE_EMULATOR_HOST"];
describe.skipIf(!host)("Profile rules on local Firestore", () => {
  const projectId = "demo-tinki";
  const uid = "rules" + Date.now();
  const username = "qa" + Date.now();
  const app = initializeApp({ projectId }, uid);
  const db = getFirestore(app);
  const profile = doc(db, "profiles", uid);
  const account = doc(db, "accounts", uid);
  const stamp = serverTimestamp();
  const patch = (fields: Record<string, unknown>) =>
    updateDoc(profile, { ...fields, updated_at: stamp });
  const denied = async (op: Promise<unknown>) =>
    expect(op).rejects.toMatchObject({ code: "permission-denied" });
  async function historical(fields: Record<string, unknown>) {
    const mask = Object.keys(fields)
      .map((k) => "updateMask.fieldPaths=" + k)
      .join("&");
    const res = await fetch(
      "http://" +
        host +
        "/v1/projects/" +
        projectId +
        "/databases/(default)/documents/profiles/" +
        uid +
        "?" +
        mask,
      {
        method: "PATCH",
        headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
        body: JSON.stringify({ fields }),
        redirect: "error",
      },
    );
    expect(res.status).toBe(200);
  }
  beforeAll(async () => {
    if (!host || !/^127\.0\.0\.1:\d+$/.test(host)) throw Error("Use a loopback Firestore emulator");
    connectFirestoreEmulator(db, "127.0.0.1", Number(host.split(":")[1]), {
      mockUserToken: { sub: uid, email_verified: true, email: "qa@example.test" },
    });
    await setDoc(account, {
      id: uid,
      email: "qa@example.test",
      providers: ["password"],
      media_count: 0,
      created_at: stamp,
      updated_at: stamp,
    });
  }, 30000);
  afterAll(async () => {
    await terminate(db);
    await deleteApp(app);
  });
  it("rejects self-verification on creation and permits a normal profile", async () => {
    const payload = buildCreateProfilePayload({
      uid,
      username,
      createdAt: stamp,
      updatedAt: stamp,
    });
    function create(verified: boolean) {
      const b = writeBatch(db);
      b.set(doc(db, "usernames", username), { username, owner_id: uid, created_at: stamp });
      b.set(profile, { ...payload, verified });
      return b.commit();
    }
    await denied(create(true));
    await create(false);
  });
  it("allows edits with legacy fields and photos but rejects changes to unknown or protected fields", async () => {
    await historical({
      legacy: { stringValue: "keep" },
      avatar_path: { stringValue: uid + "/old file.jpg" },
      cover_photo_path: { stringValue: uid + "/old file.png" },
    });
    await patch({ bio: "old photos", cover_photo_y: 35 });
    for (const fields of [
      { legacy: "changed" },
      { legacy: deleteField() },
      { isAdmin: true },
      { verified: true },
      { created_at: stamp },
      { id: "other" },
      { bio: deleteField() },
      { avatar_path: "other/pic.png" },
      { cover_photo_path: "other/pic.jpg" },
    ])
      await denied(patch(fields));
    expect((await getDoc(profile)).data()?.["legacy"]).toBe("keep");
  });
  it("checks malformed historical groups and permits repair", async () => {
    await historical({ qr_margin: { integerValue: "99" } });
    await denied(patch({ qr_module_shape: "dots" }));
    await patch({ qr_margin: 2 });
    await historical({ id: { stringValue: "wrong" } });
    await denied(patch({ bio: "blocked" }));
    await historical({ id: { stringValue: uid } });
  });
  it("preserves a trusted badge and validates all changed groups", async () => {
    await historical({ verified: { booleanValue: true } });
    await patch({
      display_name: "Profile",
      instagram_url: "https://instagram.com/example",
      card_background_color: "#212223",
      qr_margin: 3,
      personalization: { ...clean, status: "Cat:120", theme: "Kitty Dreams" },
    });
    expect((await getDoc(profile)).data()?.["verified"]).toBe(true);
    const next = username + "x";
    const rename = writeBatch(db);
    rename.set(doc(db, "usernames", next), { username: next, owner_id: uid, created_at: stamp });
    rename.update(profile, { username: next, updated_at: stamp });
    rename.delete(doc(db, "usernames", username));
    await rename.commit();
    expect((await getDoc(profile)).data()?.["verified"]).toBe(true);
    await denied(patch({ verified: false }));
    for (const status of ["Cat:121", "Movie:101", "Aesthetic:435", "../image"])
      await denied(patch({ personalization: { ...clean, status } }));
    for (const fields of [
      { bio: "a".repeat(301) },
      { instagram_url: 3 },
      { qr_margin: 12 },
      { name_color: "red" },
    ])
      await denied(patch(fields));
  });
  it("enforces avatar and cover metadata on new uploads", async () => {
    function upload(bucket: string, type: string, length: number, count: number) {
      const b = writeBatch(db);
      const id = bucket + "__" + uid + "__photo_png";
      b.set(doc(db, "media_objects", id), {
        id,
        owner_id: uid,
        bucket,
        name: "photo.png",
        object_path: uid + "/photo.png",
        byte_length: length,
        content_type: type,
        chunk_count: 1,
        created_at: stamp,
      });
      b.update(account, { media_count: count, updated_at: stamp });
      b.set(doc(db, "media_objects", id, "chunks", "0"), { index: 0, data: "AQID" });
      return b.commit();
    }
    await denied(upload("avatars", "video/mp4", 3, 1));
    await denied(upload("avatars", "image/png", 3145729, 1));
    await denied(upload("covers", "image/png", 5242881, 1));
    await upload("avatars", "image/png", 3, 1);
    await upload("covers", "image/png", 3, 2);
  });
  it("accepts all five private palettes and rejects unsupported values", async () => {
    for (const { id } of websiteThemes)
      await updateDoc(account, { website_theme: id, updated_at: stamp });
    await denied(updateDoc(account, { website_theme: "unknown", updated_at: stamp }));
    await denied(patch({ website_theme: "rosewood" }));
  });
});
