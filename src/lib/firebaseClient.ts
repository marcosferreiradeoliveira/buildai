import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getFirebaseWebConfig } from "@/lib/firebaseConfig";

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let analytics: Analytics | null = null;
let analyticsStarted = false;

export const isFirebaseConfigured = (): boolean => {
  const config = getFirebaseWebConfig();
  return Boolean(config.apiKey && config.projectId && config.appId);
};

export const getFirebaseApp = (): FirebaseApp | null => {
  if (!isFirebaseConfigured()) return null;
  if (!app) {
    app = initializeApp(getFirebaseWebConfig());
  }
  return app;
};

export const getFirestoreDb = (): Firestore | null => {
  const firebaseApp = getFirebaseApp();
  if (!firebaseApp) return null;
  if (!db) {
    db = getFirestore(firebaseApp);
  }
  return db;
};

/** GA via Firebase Analytics (browser only). Safe no-op if unsupported. */
export const startFirebaseAnalytics = async (): Promise<Analytics | null> => {
  if (analyticsStarted) return analytics;
  analyticsStarted = true;

  const firebaseApp = getFirebaseApp();
  if (!firebaseApp || typeof window === "undefined") return null;

  try {
    if (!(await isSupported())) return null;
    analytics = getAnalytics(firebaseApp);
    return analytics;
  } catch {
    return null;
  }
};
