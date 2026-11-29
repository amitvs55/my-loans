import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthState {
  status: AuthStatus;
  currentUser: string | null;
  recoveryCode: string | null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (): AuthState => ({
      status: 'loading',
      currentUser: null,
      recoveryCode: null,
    }),
    {
      name: 'my-loans-session',
      partialize: (state) => ({ currentUser: state.currentUser }),
    }
  )
);
