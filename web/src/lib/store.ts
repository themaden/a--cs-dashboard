"use client";
import { create } from "zustand";

type Workspace = { id: number; name: string; role?: string };

type AuthState = {
  token?: string;
  workspace?: Workspace;
  setAuth: (token: string, workspace: Workspace) => void;
  clear: () => void;
};

export const useAuth = create<AuthState>((set) => ({
  token: undefined,
  workspace: undefined,
  setAuth: (token, workspace) => set({ token, workspace }),
  clear: () => set({ token: undefined, workspace: undefined }),
}));
