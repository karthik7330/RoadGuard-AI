import { initializeApp } from "firebase/app";

import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth"
const firebaseConfig = {
  apiKey: "AIzaSyAcmfhB3FmpdSCTJlYQkpvlDtV3oXcdkUQ",
  authDomain: "roadguardai-1687b.firebaseapp.com",
  projectId: "roadguardai-1687b",
  storageBucket: "roadguardai-1687b.firebasestorage.app",
  messagingSenderId: "265930283327",
  appId: "1:265930283327:web:644539045f57167a9c1b8a"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export Firestore Database
export const db = getFirestore(app);
export const auth = getAuth(app)