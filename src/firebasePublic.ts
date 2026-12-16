import { getApps, initializeApp } from 'firebase/app';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * Lightweight Firestore-only bootstrap for public landing-page reads.
 * Intentionally omits firebase/auth so anonymous visitors never load
 * Google Auth iframes or gapi scripts during landing-page visits.
 */
const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

function createPublicFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const publicDb = createPublicFirestoreInstance();
