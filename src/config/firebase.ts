// src/config/firebase.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FirebaseApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, initializeAuth, Persistence } from "firebase/auth";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
} from "firebase/firestore";
import { FirebaseStorage, getStorage } from "firebase/storage";

// getReactNativePersistence is only exported from the React Native firebase/auth bundle,
// not from the web type definitions. Using require() bypasses the TS type check while
// Metro still resolves it correctly at runtime.
const { getReactNativePersistence } = require("firebase/auth") as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

// Your Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyA44jHDeHHp86J5APc5uZI-sKj860bEFaE",
  authDomain: "smartsociety-e735a.firebaseapp.com",
  projectId: "smartsociety-e735a",
  storageBucket: "smartsociety-e735a.firebasestorage.app",
  messagingSenderId: "550106776656",
  appId: "1:550106776656:web:25300704978f971043bd55",
  measurementId: "G-XDFW63VKGQ",
};

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let storage: FirebaseStorage;

// Initialize Firebase
if (getApps().length === 0) {
  app = initializeApp(firebaseConfig);

  // Initialize Auth with AsyncStorage for persistence
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });

  // experimentalForceLongPolling is required for React Native —
  // the default WebChannel transport fails silently and reports "client is offline".
  db = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  });
  storage = getStorage(app);
} else {
  app = getApps()[0];
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);
}

export { app, auth, db, storage };

