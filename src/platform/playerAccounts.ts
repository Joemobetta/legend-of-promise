/**
 * Local player accounts for the Legend of Promise shell.
 *
 * Accounts and sessions stay in this browser. Passwords are stored as salted
 * PBKDF2-SHA-256 hashes, never as plain text. This is a stand-in for Supabase
 * accounts and does not sync between devices.
 */

const ACCOUNTS_KEY = 'legend-of-promise.players.v1';
const SESSION_KEY = 'legend-of-promise.player.session.v1';
const PBKDF2_ITERATIONS = 150_000;

export const PLAYER_STORAGE_KEYS = [ACCOUNTS_KEY, SESSION_KEY] as const;

export type PlayerIdentifierKind = 'name' | 'email';

export interface PlayerProfile {
  id: string;
  identifier: string;
  kind: PlayerIdentifierKind;
  createdAt: string;
}

interface StoredAccount extends PlayerProfile {
  normalized: string;
  salt: string;
  passwordHash: string;
}

interface StoredSession {
  accountId: string;
  signedInAt: string;
}

export type AuthField = 'identifier' | 'password';

export type AuthResult =
  | { ok: true; player: PlayerProfile }
  | { ok: false; error: string; field?: AuthField };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isStoredAccount(value: unknown): value is StoredAccount {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const account = value as Record<string, unknown>;
  return (
    typeof account.id === 'string' &&
    typeof account.identifier === 'string' &&
    (account.kind === 'name' || account.kind === 'email') &&
    typeof account.createdAt === 'string' &&
    typeof account.normalized === 'string' &&
    typeof account.salt === 'string' &&
    typeof account.passwordHash === 'string'
  );
}

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isStoredAccount) : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredSession> | null;
    if (parsed && typeof parsed.accountId === 'string') {
      return {
        accountId: parsed.accountId,
        signedInAt: typeof parsed.signedInAt === 'string' ? parsed.signedInAt : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore a broken session and treat the visitor as signed out.
  }
  return null;
}

function writeSession(accountId: string): void {
  const session: StoredSession = { accountId, signedInAt: new Date().toISOString() };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function toProfile(account: StoredAccount): PlayerProfile {
  return {
    id: account.id,
    identifier: account.identifier,
    kind: account.kind,
    createdAt: account.createdAt,
  };
}

function cleanIdentifier(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeIdentifier(value: string): string {
  return cleanIdentifier(value).toLowerCase();
}

function validateIdentifier(value: string): { ok: true; kind: PlayerIdentifierKind } | { ok: false; error: string } {
  const cleaned = cleanIdentifier(value);
  if (!cleaned) {
    return { ok: false, error: 'Enter a name or email address.' };
  }
  if (cleaned.includes('@')) {
    if (cleaned.length > 254 || !EMAIL_PATTERN.test(cleaned)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    return { ok: true, kind: 'email' };
  }
  const length = Array.from(cleaned).length;
  if (length < 2) {
    return { ok: false, error: 'Use at least 2 characters for your name.' };
  }
  if (length > 40) {
    return { ok: false, error: 'Keep your name to 40 characters or fewer.' };
  }
  return { ok: true, kind: 'name' };
}

function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return 'Use at least 8 characters for your password.';
  }
  if (password.length > 128) {
    return 'Keep your password to 128 characters or fewer.';
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function getSubtleCrypto(): SubtleCrypto | null {
  return typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
}

async function derivePasswordHash(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const subtle = getSubtleCrypto();
  if (!subtle) {
    throw new Error('Secure sign-in is not available in this browser.');
  }
  const keyMaterial = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function hashesMatch(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/** Read the signed-in player from the saved session, or null if signed out. */
export function getPlayerProfile(): PlayerProfile | null {
  const session = readSession();
  if (!session) {
    return null;
  }
  const account = readAccounts().find((item) => item.id === session.accountId);
  return account ? toProfile(account) : null;
}

export async function signUpPlayer(identifierInput: string, password: string): Promise<AuthResult> {
  const identifierCheck = validateIdentifier(identifierInput);
  if (!identifierCheck.ok) {
    return { ok: false, error: identifierCheck.error, field: 'identifier' };
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    return { ok: false, error: passwordError, field: 'password' };
  }

  const subtle = getSubtleCrypto();
  if (!subtle) {
    return { ok: false, error: 'Secure sign-in is not available in this browser.' };
  }

  const identifier = cleanIdentifier(identifierInput);
  const normalized = normalizeIdentifier(identifierInput);
  const accounts = readAccounts();
  if (accounts.some((account) => account.normalized === normalized)) {
    return { ok: false, error: 'An account with that name or email already exists. Try signing in.', field: 'identifier' };
  }

  try {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordHash = await derivePasswordHash(password, salt);
    const account: StoredAccount = {
      id: crypto.randomUUID(),
      identifier,
      normalized,
      kind: identifierCheck.kind,
      salt: bytesToBase64(salt),
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    writeAccounts([...accounts, account]);
    writeSession(account.id);
    return { ok: true, player: toProfile(account) };
  } catch {
    return { ok: false, error: 'Could not save the account in this browser. Check that site storage is allowed.' };
  }
}

export async function signInPlayer(identifierInput: string, password: string): Promise<AuthResult> {
  const normalized = normalizeIdentifier(identifierInput);
  if (!normalized || !password) {
    return { ok: false, error: 'Enter your name or email and your password.' };
  }

  const genericError: AuthResult = { ok: false, error: 'That name or email and password do not match.' };
  const account = readAccounts().find((item) => item.normalized === normalized);
  if (!account) {
    return genericError;
  }

  try {
    const derived = await derivePasswordHash(password, base64ToBytes(account.salt));
    if (!hashesMatch(derived, account.passwordHash)) {
      return genericError;
    }
    writeSession(account.id);
    return { ok: true, player: toProfile(account) };
  } catch {
    return { ok: false, error: 'Could not sign in with this browser. Check that site storage is allowed.' };
  }
}

/** Clear the saved session. Accounts stay so the player can sign in again. */
export function signOutPlayer(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // The next render reads no session if storage is unavailable.
  }
}
