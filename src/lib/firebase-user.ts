import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";

export async function saveFirebaseUser(user: User, username?: string): Promise<void> {
  if (auth.currentUser?.uid !== user.uid) throw new Error("Please log in to save your information");
  const ref = doc(db, "users", user.uid);
  const existing = await getDoc(ref);
  await setDoc(
    ref,
    {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      ...(username ? { username } : {}),
      ...(!existing.exists() ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
