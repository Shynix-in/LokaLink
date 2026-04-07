// firebase.js — LokaLink Firebase initialization
import { initializeApp }  from "firebase/app";
import { getAnalytics }   from "firebase/analytics";
import { getAuth }        from "firebase/auth";
import { getFirestore }   from "firebase/firestore";
import { getStorage }     from "firebase/storage";

const firebaseConfig = {
  apiKey:            "AIzaSyCvyP1dFjkqDbCcz_fTQD0O7gZed9AeuW0",
  authDomain:        "lokalink-1b5e0.firebaseapp.com",
  projectId:         "lokalink-1b5e0",
  storageBucket:     "lokalink-1b5e0.firebasestorage.app",
  messagingSenderId: "238153881320",
  appId:             "1:238153881320:web:210ff7592db8455e4c5b5d",
  measurementId:     "G-MHK732CCYG",
};

const app = initializeApp(firebaseConfig);

export const analytics = getAnalytics(app);
export const auth      = getAuth(app);
export const db        = getFirestore(app);
export const storage   = getStorage(app);