// src/utils/auth.ts
export type AuthMap = Record<string, { passHash: string }>;

const AUTH_KEY = 'humani-auth';
const SESSION_KEY = 'humani-session';

// --- storage helpers
function loadAuth(): AuthMap {
  try { const s = localStorage.getItem(AUTH_KEY); if (s) return JSON.parse(s); } catch {}
  return {};
}
function saveAuth(map: AuthMap) { localStorage.setItem(AUTH_KEY, JSON.stringify(map)); }

export function getSession(): string | null {
  try { return sessionStorage.getItem(SESSION_KEY); } catch {}
  return null;
}
export function startSession(name: string) { sessionStorage.setItem(SESSION_KEY, name); }
export function endSession() { sessionStorage.removeItem(SESSION_KEY); }

export async function hasPassword(name: string): Promise<boolean> {
  const map = loadAuth(); return !!map[name]?.passHash;
}

// WebCrypto SHA-256 → hex
async function sha256Hex(text: string): Promise<string> {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function setPassword(name: string, password: string): Promise<void> {
  const map = loadAuth();
  const passHash = await sha256Hex(password);
  map[name] = { passHash };
  saveAuth(map);
}

export async function verifyPassword(name: string, password: string): Promise<boolean> {
  const map = loadAuth();
  const entry = map[name];
  if (!entry?.passHash) return false;
  const passHash = await sha256Hex(password);
  return passHash === entry.passHash;
}
// ----- Admin session (séparée du compte médecin) -----
export const ADMIN_PASS = 'HUMANI2025';

export function isAdminSession(): boolean {
  return localStorage.getItem('humani-admin-session') === '1';
}

export function startAdminSession() {
  localStorage.setItem('humani-admin-session', '1');
}

export function endAdminSession() {
  localStorage.removeItem('humani-admin-session');
}

