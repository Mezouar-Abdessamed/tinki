import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import existingConfig from "../../firebase-applet-config.json";

export const firebaseConfig = {
  apiKey: "AIzaSyDPpZhd8WG35TmO_mV-qm9Zgp5pmZkb7U4",
  authDomain: "tactical-polymer-97cdj.firebaseapp.com",
  projectId: "tactical-polymer-97cdj",
  storageBucket: "tactical-polymer-97cdj.firebasestorage.app",
  messagingSenderId: "653748815861",
  appId: "1:653748815861:web:5e24eaa764aff47d34c2bc",
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
// Keep the existing named database rather than silently switching away from saved profiles.
export const db = getFirestore(app, existingConfig.firestoreDatabaseId);