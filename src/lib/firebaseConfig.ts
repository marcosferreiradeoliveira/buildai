/** Firebase web config (public). Override with VITE_FIREBASE_* in .env.local. */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
};

const defaults: FirebaseWebConfig = {
  apiKey: "AIzaSyA3ZGeInWidbKoNmhL-vc11PiqCq3wCPto",
  authDomain: "aicrm-7246d.firebaseapp.com",
  projectId: "aicrm-7246d",
  storageBucket: "aicrm-7246d.firebasestorage.app",
  messagingSenderId: "633094936643",
  appId: "1:633094936643:web:b872c1eff09ae9f24f9cf6",
  measurementId: "G-XZ3ERWFNC8",
};

export const getFirebaseWebConfig = (): FirebaseWebConfig => ({
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || defaults.apiKey,
  authDomain:
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || defaults.authDomain,
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || defaults.projectId,
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() ||
    defaults.storageBucket,
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() ||
    defaults.messagingSenderId,
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || defaults.appId,
  measurementId:
    (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined)?.trim() ||
    defaults.measurementId,
});
