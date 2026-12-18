import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import existingConfig from "../../firebase-applet-config.json";

export const firebaseConfig = existingConfig;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Keep the existing named database rather than silently switching away from saved profiles.
export const db = getFirestore(app, existingConfig.firestoreDatabaseId);
