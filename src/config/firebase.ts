import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { Firestore, getFirestore, initializeFirestore } from 'firebase/firestore';
import { Platform } from 'react-native';

import { envConfig, isFirebaseConfigured } from './env';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function initFirebaseServices() {
  if (!isFirebaseConfigured()) {
    return;
  }

  try {
    appInstance =
      getApps().length === 0
        ? initializeApp({
            apiKey: envConfig.firebase.apiKey,
            authDomain: envConfig.firebase.authDomain,
            projectId: envConfig.firebase.projectId,
            messagingSenderId: envConfig.firebase.messagingSenderId,
            appId: envConfig.firebase.appId,
          })
        : getApp();

    if (Platform.OS === 'web') {
      authInstance = getAuth(appInstance);
    } else {
      try {
        authInstance = initializeAuth(appInstance, {
          persistence: getReactNativePersistence(AsyncStorage),
        });
      } catch {
        // Hot Module Reloading (HMR) calls initializeAuth again; reuse existing instance
        authInstance = getAuth(appInstance);
      }
    }

    try {
      dbInstance = initializeFirestore(appInstance, {
        experimentalAutoDetectLongPolling: true,
      });
    } catch {
      dbInstance = getFirestore(appInstance);
    }
  } catch (error) {
    console.warn('Failed to initialize Firebase services:', error);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
  }
}

initFirebaseServices();

export const firebaseConfigured = isFirebaseConfigured();

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    initFirebaseServices();
  }
  if (!authInstance) {
    throw new Error(
      'Firebase Auth is not configured. Please fill in your .env file with Firebase credentials.'
    );
  }
  return authInstance;
}

export function getFirestoreDb(): Firestore {
  if (!dbInstance) {
    initFirebaseServices();
  }
  if (!dbInstance) {
    throw new Error(
      'Cloud Firestore is not configured. Please fill in your .env file with Firebase credentials.'
    );
  }
  return dbInstance;
}

export { appInstance as firebaseApp, authInstance as firebaseAuth, dbInstance as firestoreDb };
