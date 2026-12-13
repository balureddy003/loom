"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const PROFILE_KEY = "loom.demo.profile.v1";
const SESSION_KEY = "loom.demo.signed-in.v1";

export type DemoProfile = {
  displayName: string;
  workspaceName: string;
  factoryName: string;
};

type DemoSession = {
  profile: DemoProfile | null;
  authenticated: boolean;
  loaded: boolean;
  createProfile(profile: DemoProfile): void;
  signIn(): boolean;
  signOut(): void;
  updateFactoryName(name: string): void;
};

const Ctx = createContext<DemoSession | null>(null);

export function DemoSessionProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PROFILE_KEY);
      const saved = raw ? JSON.parse(raw) as Partial<DemoProfile> : null;
      if (saved && typeof saved.displayName === "string" && typeof saved.workspaceName === "string" && typeof saved.factoryName === "string") {
        setProfile({ displayName: saved.displayName, workspaceName: saved.workspaceName, factoryName: saved.factoryName });
      }
      setAuthenticated(window.localStorage.getItem(SESSION_KEY) === "true");
    } catch {
      window.localStorage.removeItem(PROFILE_KEY);
      window.localStorage.removeItem(SESSION_KEY);
    } finally {
      setLoaded(true);
    }
  }, []);

  const value = useMemo<DemoSession>(() => ({
    profile,
    authenticated,
    loaded,
    createProfile(next) {
      const clean = { displayName: next.displayName.trim(), workspaceName: next.workspaceName.trim(), factoryName: next.factoryName.trim() };
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(clean));
      window.localStorage.setItem(SESSION_KEY, "true");
      setProfile(clean);
      setAuthenticated(true);
    },
    signIn() {
      if (!profile) return false;
      window.localStorage.setItem(SESSION_KEY, "true");
      setAuthenticated(true);
      return true;
    },
    signOut() {
      window.localStorage.removeItem(SESSION_KEY);
      setAuthenticated(false);
    },
    updateFactoryName(name) {
      if (!profile) return;
      const next = { ...profile, factoryName: name.trim() || profile.factoryName };
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
      setProfile(next);
    },
  }), [profile, authenticated, loaded]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemoSession() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useDemoSession must be inside DemoSessionProvider");
  return value;
}
