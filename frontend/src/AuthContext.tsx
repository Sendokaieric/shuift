import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "./api";
import { setToken, clearToken, getToken } from "./storage";
import type { User } from "./types";

type AuthContextType = {
  user: User | null | undefined; // undefined = loading
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User) => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    const t = await getToken();
    if (!t) {
      setUserState(null);
      return;
    }
    try {
      const u = await api<User>("/auth/me");
      setUserState(u);
    } catch {
      await clearToken();
      setUserState(null);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = async (email: string, password: string) => {
    const res = await api<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    await setToken(res.token);
    setUserState(res.user);
  };

  const signUp = async (email: string, password: string, name: string) => {
    const res = await api<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body: { email, password, name },
      auth: false,
    });
    await setToken(res.token);
    setUserState(res.user);
  };

  const signOut = async () => {
    await clearToken();
    setUserState(null);
  };

  const setUser = (u: User) => setUserState(u);

  return (
    <AuthContext.Provider value={{ user, signIn, signUp, signOut, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
