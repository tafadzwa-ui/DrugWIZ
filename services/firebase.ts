import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBUNRcw3EtzOYXtmabDLjt-QTTXSHImhA4",
  authDomain: "drugwiz.firebaseapp.com",
  projectId: "drugwiz",
  storageBucket: "drugwiz.firebasestorage.app",
  messagingSenderId: "1079430196264",
  appId: "1:1079430196264:web:9f3e754c6d0e0dc8c2991d",
  measurementId: "G-XDT0Q7YHXH"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

export const auth = getAuth(app);
export const storage = getStorage(app);
export const db = getFirestore(app);

export default app;