import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import existingConfig from "../../firebase-applet-config.json";

export const firebaseConfig = existingConfig;

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Keep the existing named database rather than silently switching away from saved profiles.
// Force HTTP long-polling in browser contexts so buffered proxies, extensions, or firewalls
// do not stall WebChannel streaming for 10 seconds and drop the Firestore client offline.
function initFirestore() {
  const databaseId = existingConfig.firestoreDatabaseId;
  if (typeof window === "undefined") {
    return getFirestore(app, databaseId);
  }
  try {
    return initializeFirestore(app, { experimentalForceLongPolling: true }, databaseId);
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = initFirestore();
