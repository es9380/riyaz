import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut as fbSignOut, updateProfile, type User } from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, ready } from "./firebase";
import { rateLimited, RateLimit } from "./rateLimit";
import { acctNameCacheGet, acctNameCacheSet, loadProfile, saveProfile } from "./stores";
import { LEGACY_PLACEHOLDER_NAME } from "./mappings";
import { mergeCloud, mergeBestFromCloud, revCloudSync, startAutoSync } from "./sync";
import { getSyncState, setCurrentUser, setSyncState, subscribeSession, type SyncState } from "./session";

export function friendlyAuthError(e: any): string {
  const c = e && e.code ? e.code : "";
  if (c === "auth/wrong-password") return "Wrong password — please try again, or use Forgot password.";
  if (c === "auth/user-not-found") return "No account found for that email — tap Create account first.";
  if (c === "auth/email-already-in-use") return "That email already has an account — tap Log in instead.";
  if (c === "auth/weak-password") return "Password is too weak — use at least 6 characters.";
  if (c === "auth/invalid-email") return "That email address does not look valid — please check it.";
  if (c === "auth/invalid-credential") return "Email or password is incorrect — please try again.";
  if (c === "auth/too-many-requests") return "Too many attempts — please wait a few minutes and try again.";
  if (c === "auth/network-request-failed") return "No connection — check your internet and try again.";
  if (c === "auth/missing-password") return "Enter your password.";
  return "Something went wrong — please try again.";
}
export function validEmail(em: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em || ""); }

export interface AuthUser { uid: string; email: string | null; displayName: string | null }
export interface AuthContextValue {
  user: AuthUser | null; name: string; loading: boolean; syncState: SyncState;
  signIn: (email: string, pw: string) => Promise<void>;
  signUp: (name: string, email: string, pw: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveName: (name: string) => Promise<void>;
}
const Ctx = createContext<AuthContextValue | null>(null);

function accountNameFromProfileData(dd: any): string | null {
  if (!dd) return null;
  if (typeof dd.name === "string" && dd.name.trim() && dd.name.trim() !== LEGACY_PLACEHOLDER_NAME) return dd.name.trim();
  if (typeof dd.siteName === "string" && dd.siteName.trim() && dd.siteName.trim() !== LEGACY_PLACEHOLDER_NAME) return dd.siteName.trim();
  if (typeof dd.displayName === "string" && dd.displayName.trim() && dd.displayName.trim() !== LEGACY_PLACEHOLDER_NAME) return dd.displayName.trim();
  return null;
}
function toAuthUser(u: User): AuthUser { return { uid: u.uid, email: u.email, displayName: u.displayName }; }
function friendlyErr(e: any): Error { if (e && typeof e.message === "string" && e.message.startsWith("Too many attempts")) return e instanceof Error ? e : new Error(e.message); return new Error(friendlyAuthError(e)); }

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [name, setName] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const syncState = useSyncExternalStore(subscribeSession, getSyncState, getSyncState);

  useEffect(() => {
    if (!ready || !auth || !db) { setLoading(false); return; }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const au = toAuthUser(fbUser); setUser(au); setCurrentUser(au);
        const dn = (fbUser.displayName || "").trim();
        let resolved = dn || acctNameCacheGet(fbUser.uid) || "";
        if (dn) acctNameCacheSet(fbUser.uid, dn);
        setName(resolved);
        try { await setDoc(doc(db!, "users", fbUser.uid), { email: fbUser.email || "", lastLogin: serverTimestamp() }, { merge: true }); } catch {}
        // fetch account name
        try {
          const snap = await getDoc(doc(db!, "users", fbUser.uid));
          const cn = accountNameFromProfileData(snap.data() || {});
          if (cn !== null) { acctNameCacheSet(fbUser.uid, cn); setName(cn); resolved = cn; }
        } catch {}
        setLoading(false);
        mergeCloud(); mergeBestFromCloud(); revCloudSync();
        startAutoSync(() => fbUser);
      } else {
        setUser(null); setCurrentUser(null); setName(""); setSyncState("local"); setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const value: AuthContextValue = {
    user, name, loading, syncState,
    async signIn(email, pw) {
      if (!auth) throw new Error("Something went wrong — please try again.");
      const limited = rateLimited("login"); if (limited) throw new Error(limited);
      try { await signInWithEmailAndPassword(auth, email, pw); RateLimit.reset("login"); }
      catch (e) { throw friendlyErr(e); }
    },
    async signUp(nameArg, email, pw) {
      if (!auth) throw new Error("Something went wrong — please try again.");
      const limited = rateLimited("signup"); if (limited) throw new Error(limited);
      const nm = (nameArg || "").trim().slice(0, 40);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, pw); const u = cred.user;
        acctNameCacheSet(u.uid, nm); setName(nm); saveProfile({ name: nm });
        if (nm) { try { await updateProfile(u, { displayName: nm }); } catch {} }
        if (db) { try { await setDoc(doc(db, "users", u.uid), { name: nm, siteName: nm, displayName: nm, email, lastLogin: serverTimestamp() }, { merge: true }); } catch {} }
      } catch (e) { throw friendlyErr(e); }
    },
    async resetPassword(email) {
      if (!auth) throw new Error("Something went wrong — please try again.");
      const limited = rateLimited("passwordReset"); if (limited) throw new Error(limited);
      try { await sendPasswordResetEmail(auth, email); } catch (e) { throw friendlyErr(e); }
    },
    async signOut() { if (!auth) return; await fbSignOut(auth); },
    async saveName(n) {
      const trimmed = (n || "").trim(); setName(trimmed); saveProfile({ name: trimmed });
      const u = user; if (!u) return; acctNameCacheSet(u.uid, trimmed);
      if (db) { try { await setDoc(doc(db, "users", u.uid), { name: trimmed, siteName: trimmed, displayName: trimmed }, { merge: true }); } catch {} }
      if (auth?.currentUser) { try { await updateProfile(auth.currentUser, { displayName: trimmed }); } catch {} }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useAuth(): AuthContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
