const COLLECTION = "upload_preferences";

/** The signed-in user's own choice. Off unless they turned it on. */
export async function getWatermarkPreference(): Promise<boolean> {
  const [{ doc, getDoc }, { auth, db }] = await Promise.all([
    import("firebase/firestore"),
    import("@/lib/firestore-repository"),
  ]);
  const user = auth.currentUser;
  if (!user) return false;
  const snap = await getDoc(doc(db, COLLECTION, user.uid));
  return snap.exists() && snap.data()["watermark"] === true;
}

export async function setWatermarkPreference(watermark: boolean): Promise<void> {
  const [{ doc, serverTimestamp, setDoc }, { auth, db }] = await Promise.all([
    import("firebase/firestore"),
    import("@/lib/firestore-repository"),
  ]);
  const user = auth.currentUser;
  if (!user) throw new Error("Not signed in");
  await setDoc(doc(db, COLLECTION, user.uid), { watermark, updated_at: serverTimestamp() });
}

export async function watermarkFor(username: string): Promise<string | undefined> {
  return (await getWatermarkPreference()) ? `@${username}` : undefined;
}
