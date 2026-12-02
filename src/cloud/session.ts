// Shared session state to avoid import cycles between sync.ts and auth.tsx
export type SyncState = "local" | "syncing" | "synced" | "failed" | "limited";
export interface CloudUser { uid: string; email: string | null; displayName: string | null }
let current: CloudUser | null = null;
let syncState: SyncState = "local";
const listeners = new Set<() => void>();
export function getCurrentUser() { return current; }
export function setCurrentUser(u: CloudUser | null) { current = u; listeners.forEach((f) => f()); }
export function getSyncState() { return syncState; }
export function setSyncState(s: SyncState) { syncState = s; listeners.forEach((f) => f()); }
export function subscribeSession(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
