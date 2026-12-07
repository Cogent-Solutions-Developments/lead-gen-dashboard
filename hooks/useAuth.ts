"use client";

import { useEffect, useState } from "react";
import { getStoredAuthSession, isSuperAdminRole, onAuthSessionChange } from "@/lib/auth";

export function useAuth() {
  const [session, setSession] = useState(getStoredAuthSession);

  useEffect(() => {
    const sync = () => setSession(getStoredAuthSession());
    sync();
    return onAuthSessionChange(sync);
  }, []);

  return { session, user: session?.user ?? null, isSuperAdmin: isSuperAdminRole(session?.user.role) };
}
