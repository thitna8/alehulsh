import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyDn5IT5LOwlF6vUVVjWsELPmw94kP6AJks",
  authDomain: "alehulish-8cc6b.firebaseapp.com",
  projectId: "alehulish-8cc6b",
  storageBucket: "alehulish-8cc6b.firebasestorage.app",
  messagingSenderId: "334002207822",
  appId: "1:334002207822:web:31bb57209ab910cd3f971f",
  measurementId: "G-SN4CM9C24C"
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
