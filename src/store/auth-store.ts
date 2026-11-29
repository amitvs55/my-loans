import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Account {
  salt: string;
  hash: string;
  createdAt: string;
}

interface AuthState {
  accounts: Record<string, Account>;
  currentUser: string | null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (): AuthState => ({
      accounts: {},
      currentUser: null,
    }),
    { name: 'my-loans-auth' }
  )
);
