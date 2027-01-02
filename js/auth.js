import { auth } from "./firebase.js";
import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail, signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";

const MESSAGES = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, then try again.",
  "auth/network-request-failed": "No internet connection. Check your network and try again.",
  "auth/operation-not-allowed": "Temporary access is not switched on yet. Ask the owner.",
  "auth/admin-restricted-operation": "Temporary access is not switched on yet. Ask the owner.",
  "timeout": "No internet connection. Check your network and try again."
};
export const friendly = e => MESSAGES[e && e.code] || "Something went wrong: " + ((e && e.message) || "unknown error");

export const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logout = () => signOut(auth);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export const onUser = cb => onAuthStateChanged(auth, cb);
export const signInAnon = () => signInAnonymously(auth);
