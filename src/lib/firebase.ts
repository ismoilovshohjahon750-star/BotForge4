import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  initializeAuth,
  getAuth,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  GithubAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  setPersistence,
  Auth
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDocFromServer,
  Firestore
} from 'firebase/firestore';
import primaryConfig from '../../firebase-applet-config.json';

// Primary Firebase App (matches Auth, Firestore Database, and Security Rules)
let originalApp: FirebaseApp;
const existingApps = getApps();
if (!existingApps.length) {
  originalApp = initializeApp(primaryConfig, '[DEFAULT]');
} else {
  originalApp = existingApps.find((a) => a.name === '[DEFAULT]') || existingApps[0];
}

// Primary Firestore Database with forced long-polling to avoid WebChannel 10s stalls in iframes/proxies/mobile networks
let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    originalApp,
    {
      experimentalForceLongPolling: true,
    },
    (primaryConfig as any).firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(originalApp, (primaryConfig as any).firestoreDatabaseId);
}
export const db: Firestore = dbInstance;

// Startup connectivity verification
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Authentication with comprehensive fallback persistence and popup/redirect resolver
let authInstance: Auth;
try {
  authInstance = initializeAuth(originalApp, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
      inMemoryPersistence
    ],
    popupRedirectResolver: browserPopupRedirectResolver
  });
} catch {
  authInstance = getAuth(originalApp);
  setPersistence(authInstance, browserLocalPersistence)
    .catch(() => setPersistence(authInstance, browserSessionPersistence))
    .catch(() => setPersistence(authInstance, inMemoryPersistence))
    .catch(() => {});
}

export const auth = authInstance;
export { browserPopupRedirectResolver };

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export const githubProvider = new GithubAuthProvider();
githubProvider.addScope('repo');
githubProvider.addScope('read:user');
githubProvider.setCustomParameters({
  allow_signup: 'true'
});

export { originalApp, originalApp as primaryApp };
