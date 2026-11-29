import { useAuthStore } from './auth-store';
import { useLoanStore, initialLoanData, loanStorageKey } from './loan-store';

const LEGACY_STORE_KEY = 'my-loans-store';
const PBKDF2_ITERATIONS = 210_000;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string) =>
  new Uint8Array((hex.match(/.{2}/g) ?? []).map(h => parseInt(h, 16)));

async function hashPassword(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

// Data saved before accounts existed belongs to whoever creates the first account on this device.
function adoptLegacyData(userId: string) {
  const legacy = localStorage.getItem(LEGACY_STORE_KEY);
  if (!legacy) return;
  localStorage.setItem(loanStorageKey(userId), legacy);
  localStorage.removeItem(LEGACY_STORE_KEY);
}

async function startSession(userId: string) {
  useLoanStore.setState(initialLoanData);
  useAuthStore.setState({ currentUser: userId });
  await useLoanStore.persist.rehydrate();
}

export async function signUp(email: string, password: string): Promise<string | null> {
  const userId = normalizeEmail(email);
  const { accounts } = useAuthStore.getState();
  if (accounts[userId]) return 'An account with this email already exists. Please sign in.';

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(password, salt);

  if (Object.keys(accounts).length === 0) adoptLegacyData(userId);

  useAuthStore.setState({
    accounts: {
      ...accounts,
      [userId]: { salt: toHex(salt), hash, createdAt: new Date().toISOString() },
    },
  });
  await startSession(userId);
  return null;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const userId = normalizeEmail(email);
  const account = useAuthStore.getState().accounts[userId];
  if (!account) return 'Incorrect email or password.';

  const hash = await hashPassword(password, fromHex(account.salt));
  if (hash !== account.hash) return 'Incorrect email or password.';

  await startSession(userId);
  return null;
}

export function logout() {
  useAuthStore.setState({ currentUser: null });
  useLoanStore.setState(initialLoanData);
}
