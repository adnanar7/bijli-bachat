"use client";

/**
 * Optional cloud backup: Google sign-in (Firebase Auth) + one Firestore document
 * per user at users/{uid}. localStorage stays the source of truth; the app works
 * fully without signing in.
 *
 * The Firebase SDK is loaded lazily, only after the user taps "Sign in" or on a
 * device that is already signed in, so the sample path still makes zero network calls.
 */
import { create } from "zustand";
import type { FirebaseApp } from "firebase/app";
import type { Auth, User } from "firebase/auth";
import type { Firestore } from "firebase/firestore";
import { useAppStore } from "./store";
import { isEmptyLocal, mergeSnapshots, needsWelcome, parseSnapshot, toSnapshot, type SyncedState } from "./cloudData";

const SIGNED_IN_FLAG = "bb-cloud";
const LOCAL_UPDATED_KEY = "bb-updated-at";
const WELCOMED_KEY = "bb-welcomed";
const UPLOAD_DELAY_MS = 1500;

// Must be literal process.env.NEXT_PUBLIC_* reads so Next inlines them at build time.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function cloudConfigured(): boolean {
  return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
}

export type CloudStatus = "off" | "connecting" | "signedOut" | "syncing" | "synced" | "error";

export const useCloudStore = create<{ status: CloudStatus; email: string | null }>(() => ({
  status: "off",
  email: null,
}));
const setStatus = (status: CloudStatus, email?: string | null) =>
  useCloudStore.setState(email === undefined ? { status } : { status, email });

interface Sdk {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  authMod: typeof import("firebase/auth");
  fsMod: typeof import("firebase/firestore");
}
let sdkPromise: Promise<Sdk> | null = null;

function loadSdk(): Promise<Sdk> {
  sdkPromise ??= (async () => {
    const [appMod, authMod, fsMod] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("firebase/firestore"),
    ]);
    const app = appMod.getApps()[0] ?? appMod.initializeApp(config);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    authMod.onAuthStateChanged(auth, (u) => void onUser(u));
    return { app, auth, db, authMod, fsMod };
  })();
  sdkPromise.catch(() => {
    sdkPromise = null;
  });
  return sdkPromise;
}

const synced = (s: ReturnType<typeof useAppStore.getState>): SyncedState => ({
  bill: s.bill,
  tracker: s.tracker,
  appliances: s.appliances,
  history: s.history,
});

const localUpdatedAt = () => localStorage.getItem(LOCAL_UPDATED_KEY);
const markLocalUpdated = (at = new Date().toISOString()) => localStorage.setItem(LOCAL_UPDATED_KEY, at);

let applying = false;
let currentUid: string | null = null;
let uploadTimer: ReturnType<typeof setTimeout> | null = null;

async function upload() {
  if (!currentUid) return;
  const uid = currentUid;
  setStatus("syncing");
  try {
    const { db, fsMod } = await loadSdk();
    const snap = toSnapshot(synced(useAppStore.getState()), localUpdatedAt() ?? new Date().toISOString());
    await fsMod.setDoc(fsMod.doc(db, "users", uid), snap);
    if (currentUid === uid) setStatus("synced");
  } catch {
    if (currentUid === uid) setStatus("error");
  }
}

function scheduleUpload() {
  if (uploadTimer) clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => void upload(), UPLOAD_DELAY_MS);
}

async function onUser(u: User | null) {
  if (!u) {
    currentUid = null;
    localStorage.removeItem(SIGNED_IN_FLAG);
    setStatus("signedOut", null);
    return;
  }
  currentUid = u.uid;
  localStorage.setItem(SIGNED_IN_FLAG, "1");
  markWelcomed(); // keep skipping /welcome after a later sign-out
  setStatus("syncing", u.email);
  try {
    const { db, fsMod } = await loadSdk();
    const docSnap = await fsMod.getDoc(fsMod.doc(db, "users", u.uid));
    const cloud = docSnap.exists() ? parseSnapshot(docSnap.data()) : null;
    const merged = mergeSnapshots(synced(useAppStore.getState()), localUpdatedAt(), cloud);
    applying = true;
    useAppStore.setState(merged);
    applying = false;
    markLocalUpdated();
    await upload();
  } catch {
    applying = false;
    setStatus("error");
  }
}

/** Remember that this device has chosen how to start (account, sample or guest). */
export const markWelcomed = () => localStorage.setItem(WELCOMED_KEY, "1");

/** Call after the app store has rehydrated. */
export function shouldShowWelcome(path: string): boolean {
  return needsWelcome(path, {
    welcomed: Boolean(localStorage.getItem(WELCOMED_KEY)),
    signedIn: Boolean(localStorage.getItem(SIGNED_IN_FLAG)),
    hasData: !isEmptyLocal(useAppStore.getState()),
  });
}

let started = false;

/**
 * Call once after the app store has rehydrated. Tracks when synced data changes
 * (for merge decisions) and reconnects a device that was signed in before.
 */
export function startCloud() {
  if (started || !cloudConfigured()) return;
  started = true;
  useAppStore.subscribe((s, prev) => {
    if (applying) return;
    if (s.bill === prev.bill && s.tracker === prev.tracker && s.appliances === prev.appliances && s.history === prev.history)
      return;
    markLocalUpdated();
    if (currentUid) scheduleUpload();
  });
  if (localStorage.getItem(SIGNED_IN_FLAG)) {
    setStatus("connecting");
    loadSdk().catch(() => setStatus("error"));
  } else {
    setStatus("signedOut");
  }
}

const CANCELLED = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"]);
const NEEDS_REDIRECT = new Set(["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"]);

const codeOf = (e: unknown) => (e as { code?: string }).code ?? "unknown";

/** Google sign-in (also creates the account). Returns null on success, "cancelled" if the user closed the popup, else a Firebase error code. */
export async function signIn(): Promise<string | null> {
  setStatus("connecting");
  try {
    const { auth, authMod } = await loadSdk();
    const provider = new authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await authMod.signInWithPopup(auth, provider);
    } catch (e) {
      const code = codeOf(e);
      if (NEEDS_REDIRECT.has(code)) {
        localStorage.setItem(SIGNED_IN_FLAG, "1");
        await authMod.signInWithRedirect(auth, provider);
        return null;
      }
      if (CANCELLED.has(code)) {
        setStatus(auth.currentUser ? "synced" : "signedOut");
        return "cancelled";
      }
      throw e;
    }
    return null;
  } catch (e) {
    setStatus("signedOut");
    return codeOf(e);
  }
}

/** Email sign-up or sign-in. Returns null on success, else a Firebase error code. */
export async function emailAuth(mode: "signin" | "signup", email: string, password: string): Promise<string | null> {
  setStatus("connecting");
  try {
    const { auth, authMod } = await loadSdk();
    const fn = mode === "signup" ? authMod.createUserWithEmailAndPassword : authMod.signInWithEmailAndPassword;
    await fn(auth, email.trim(), password);
    return null;
  } catch (e) {
    setStatus("signedOut");
    return codeOf(e);
  }
}

/** Sends Firebase's password-reset email. Returns null on success, else a Firebase error code. */
export async function resetPassword(email: string): Promise<string | null> {
  try {
    const { auth, authMod } = await loadSdk();
    await authMod.sendPasswordResetEmail(auth, email.trim());
    return null;
  } catch (e) {
    return codeOf(e);
  }
}

/** Signs out. Data on this device stays. */
export async function signOutCloud() {
  if (uploadTimer) clearTimeout(uploadTimer);
  currentUid = null; // stop uploads immediately
  if (!sdkPromise) return;
  const { auth, authMod } = await loadSdk();
  await authMod.signOut(auth);
}

/** Deletes users/{uid} from Firestore, then signs out. Data on this device stays. */
export async function deleteCloudData(): Promise<boolean> {
  if (!currentUid) return false;
  try {
    if (uploadTimer) clearTimeout(uploadTimer);
    const { db, fsMod } = await loadSdk();
    const uid = currentUid;
    currentUid = null; // stop uploads before deleting
    await fsMod.deleteDoc(fsMod.doc(db, "users", uid));
    await signOutCloud();
    return true;
  } catch {
    setStatus("error");
    return false;
  }
}
