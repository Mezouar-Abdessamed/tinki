import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore } from "firebase/firestore";
import existingConfig from "../../firebase-applet-config.json";
import {
  isFirestoreInternalAssertionError,
  tryConsumeFirestoreAssertionReloadAllowance,
} from "./route-error-recovery";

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

let recoveryTriggered = false;

/**
 * Firestore's JS SDK watch-stream assertion failures (e.g. ID: ca9 -> b815)
 * permanently wedge the client AsyncQueue until the tab reloads. Recover once
 * per cooldown window rather than leaving the user stuck on broken queries.
 */
export function tryRecoverFromFirestoreAssertion(error: unknown): boolean {
  if (typeof window === "undefined" || !isFirestoreInternalAssertionError(error)) {
    return false;
  }
  if (recoveryTriggered) return true;
  recoveryTriggered = true;
  try {
    if (tryConsumeFirestoreAssertionReloadAllowance(window.sessionStorage)) {
      window.location.reload();
      return true;
    }
  } catch {
    /* sessionStorage unavailable; fall through without looping */
  }
  return false;
}

const GUARD_KEY = "__tinkiFirestoreAssertionGuardInstalled__";

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  const win = window as unknown as Record<string, unknown>;
  if (!win[GUARD_KEY]) {
    win[GUARD_KEY] = true;
    window.addEventListener("error", (event) => {
      if (isFirestoreInternalAssertionError(event.error ?? event.message)) {
        if (tryRecoverFromFirestoreAssertion(event.error ?? event.message)) {
          event.preventDefault();
        }
      }
    });
    window.addEventListener("unhandledrejection", (event) => {
      if (isFirestoreInternalAssertionError(event.reason)) {
        if (tryRecoverFromFirestoreAssertion(event.reason)) {
          event.preventDefault();
        }
      }
    });
  }
}
