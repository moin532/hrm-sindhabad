"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LoginResponse } from "@/lib/api";

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  user: LoginResponse["user"] | null;
  activeCompany: LoginResponse["activeCompany"] | null;
  companies: LoginResponse["companies"];
  permissions: string[];
  _hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
  setSession: (payload: LoginResponse) => void;
  patchCompany: (payload: {
    accessToken: string;
    refreshToken: string;
    activeCompany: LoginResponse["activeCompany"];
    permissions: string[];
  }) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  can: (permission: string | string[]) => boolean;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      activeCompany: null,
      companies: [],
      permissions: [],
      _hasHydrated: false,
      setHasHydrated: (v) => set({ _hasHydrated: v }),
      setSession: (payload) =>
        set({
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          user: payload.user,
          activeCompany: payload.activeCompany,
          companies: payload.companies,
          permissions: payload.permissions,
        }),
      patchCompany: (payload) =>
        set({
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          activeCompany: payload.activeCompany,
          permissions: payload.permissions,
        }),
      setTokens: (accessToken, refreshToken) =>
        set({ accessToken, refreshToken }),
      logout: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          activeCompany: null,
          companies: [],
          permissions: [],
        }),
      can: (permission) => {
        const perms = get().permissions ?? [];
        const needed = Array.isArray(permission) ? permission : [permission];
        return needed.some((p) => perms.includes(p));
      },
    }),
    {
      name: "electi.auth",
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        activeCompany: state.activeCompany,
        companies: state.companies,
        permissions: state.permissions,
      }),
      onRehydrateStorage: () => (state, _error) => {
        // Always mark hydrated so AppShell never sticks on "Loading session…"
        if (state) state.setHasHydrated(true);
        else useAuthStore.setState({ _hasHydrated: true });
      },
    },
  ),
);
