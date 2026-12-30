"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { watchUser } from "@/models/userModel";
import type { Role, UserDoc } from "@/models/types";

interface AuthState {
  user: User | null;
  profile: UserDoc | null;
  loading: boolean;
}

const Ctx = createContext<AuthState>({ user: null, profile: null, loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, profile: null, loading: true });

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stop = onAuthStateChanged(auth, (user) => {
      stopProfile?.();
      if (!user) return setState({ user: null, profile: null, loading: false });
      setState((s) => ({ ...s, user, loading: true }));
      stopProfile = watchUser(user.uid, (profile) => setState({ user, profile, loading: false }));
    });
    return () => {
      stop();
      stopProfile?.();
    };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

const HOME: Record<Role, string> = { kepala: "/kepala", superrole: "/admin", anggota: "/anggota" };

export const beranda = (u: UserDoc) => (u.status === "Menunggu" ? "/menunggu" : HOME[u.role]);
