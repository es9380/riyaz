import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

export const firebaseConfig = { apiKey: "AIzaSyASWcvoXRp0fr9IOTfBKq8RHaUCjrDcMpE", authDomain: "typesetu.firebaseapp.com", projectId: "typesetu", storageBucket: "typesetu.firebasestorage.app", messagingSenderId: "292627114357", appId: "1:292627114357:web:1aa278a61708cd173acb3c" };

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
export let ready = false;

try {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  ready = true;
} catch (e) {
  console.warn("Firebase init failed — continuing offline", e);
  app = null; auth = null; db = null; ready = false;
}
export { app, auth, db };
export function getAuthInstance() { return auth; }
export function getDb() { return db; }
