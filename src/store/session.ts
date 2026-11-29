import { api, ApiError, OFFLINE_STATUS } from '../api';
import { useAuthStore } from './auth-store';
import { useLoanStore, initialLoanData, loanStorageKey, type LoanData } from './loan-store';

const SAVE_DELAY_MS = 800;
const pendingKey = (user: string) => `my-loans-pending:${user}`;
const currentUser = () => useAuthStore.getState().currentUser;

let applyingRemote = false;
let changeVersion = 0;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

async function withoutSync(update: () => void | Promise<void>) {
  applyingRemote = true;
  try {
    await update();
  } finally {
    applyingRemote = false;
  }
}

function snapshot(): LoanData {
  const { loans, payments, settings } = useLoanStore.getState();
  return { loans, payments, settings };
}

async function pushToServer(): Promise<boolean> {
  const user = currentUser();
  if (!user) return true;
  clearTimeout(saveTimer);
  const versionAtPush = changeVersion;
  try {
    await api('/api/data', { method: 'PUT', body: { data: snapshot() } });
    if (currentUser() === user && changeVersion === versionAtPush) {
      localStorage.removeItem(pendingKey(user));
    }
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) await endLocalSession({ keepCache: true });
    return false;
  }
}

async function syncFromServer(user: string) {
  const { data } = await api<{ data: LoanData | null }>('/api/data');
  if (currentUser() !== user) return;

  const local = snapshot();
  const hasLocalData = Object.keys(local.loans).length > 0;
  if (localStorage.getItem(pendingKey(user)) || (!data && hasLocalData)) {
    await pushToServer();
    return;
  }
  if (data) {
    await withoutSync(() => {
      useLoanStore.setState({ ...initialLoanData, ...data });
    });
  }
}

async function startSession(email: string) {
  await withoutSync(async () => {
    useAuthStore.setState({ currentUser: null });
    useLoanStore.setState(initialLoanData);
    useAuthStore.setState({ currentUser: email, status: 'signedIn' });
    await useLoanStore.persist.rehydrate();
  });
  try {
    await syncFromServer(email);
  } catch {
    // Offline: keep showing this device's cached copy; changes sync once back online.
  }
}

async function endLocalSession({ keepCache }: { keepCache: boolean }) {
  const user = currentUser();
  clearTimeout(saveTimer);
  await withoutSync(() => {
    useAuthStore.setState({ currentUser: null, status: 'signedOut', recoveryCode: null });
    useLoanStore.setState(initialLoanData);
  });
  if (user && !keepCache) {
    localStorage.removeItem(loanStorageKey(user));
    localStorage.removeItem(pendingKey(user));
  }
}

useLoanStore.subscribe(() => {
  const user = currentUser();
  if (applyingRemote || !user) return;
  changeVersion += 1;
  localStorage.setItem(pendingKey(user), '1');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(pushToServer, SAVE_DELAY_MS);
});

window.addEventListener('online', () => {
  const user = currentUser();
  if (user && localStorage.getItem(pendingKey(user))) void pushToServer();
});

export async function initSession() {
  try {
    const { email } = await api<{ email: string }>('/api/auth/me');
    if (email === currentUser()) {
      useAuthStore.setState({ status: 'signedIn' });
      await syncFromServer(email);
    } else {
      await startSession(email);
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === OFFLINE_STATUS) {
      useAuthStore.setState({ status: currentUser() ? 'signedIn' : 'signedOut' });
    } else {
      await endLocalSession({ keepCache: true });
    }
  }
}

interface AuthResponse {
  email: string;
  recoveryCode?: string;
}

async function completeSignIn(response: AuthResponse) {
  useAuthStore.setState({ recoveryCode: response.recoveryCode ?? null });
  await startSession(response.email);
}

export async function signUp(email: string, password: string) {
  await completeSignIn(await api<AuthResponse>('/api/auth/signup', { method: 'POST', body: { email, password } }));
}

export async function signIn(email: string, password: string) {
  await completeSignIn(await api<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } }));
}

export async function recoverAccount(email: string, recoveryCode: string, newPassword: string) {
  await completeSignIn(
    await api<AuthResponse>('/api/auth/recover', { method: 'POST', body: { email, recoveryCode, newPassword } })
  );
}

export async function regenerateRecoveryCode(password: string) {
  const { recoveryCode } = await api<{ recoveryCode: string }>('/api/auth/recovery-code', {
    method: 'POST',
    body: { password },
  });
  useAuthStore.setState({ recoveryCode });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await api('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword } });
}

export function dismissRecoveryCode() {
  useAuthStore.setState({ recoveryCode: null });
}

/** Returns false if unsaved changes couldn't reach the server and `force` wasn't set. */
export async function logout({ force = false } = {}): Promise<boolean> {
  const user = currentUser();
  if (user && localStorage.getItem(pendingKey(user)) && !(await pushToServer()) && !force) {
    return false;
  }
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  await endLocalSession({ keepCache: false });
  return true;
}
