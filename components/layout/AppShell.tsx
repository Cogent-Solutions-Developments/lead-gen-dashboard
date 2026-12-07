"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import {
  clearAuthSession,
  fetchCurrentAuthUser,
  getStoredAuthSession,
  onAuthSessionChange,
  type AuthSession,
} from "@/lib/auth";
import { clearPersona, getStoredPersona, onPersonaChange } from "@/lib/persona";
import { validateSessionOnReload, watchSessionValidation } from "@/lib/session-validation";

function isAdminAreaPath(pathname: string) {
  return ["/admin", "/playground", "/settings"].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  ) || pathname === "/replies";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isChooser = pathname === "/" || pathname === "/choose-persona";
  const isAuthRoute = pathname === "/sign-in";
  const isAutocall = pathname === "/autocall";
  const isAdminArea = isAdminAreaPath(pathname);
  const needsPersona = !isAuthRoute && !isChooser && !isAutocall && !isAdminArea;
  const [hasWorkspace, setHasWorkspace] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);

  useEffect(() => {
    const syncWorkspace = () => {
      setHasWorkspace(getStoredPersona() !== null);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "persona" || event.key === null) syncWorkspace();
    };

    syncWorkspace();
    const unsubscribe = onPersonaChange(syncWorkspace);
    window.addEventListener("storage", onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    const sync = () => setSession(getStoredAuthSession());
    const unsubscribe = onAuthSessionChange(sync);
    let active = true;

    const boot = async () => {
      const current = getStoredAuthSession();
      setSession(current);
      if (current) {
        await validateSessionOnReload({
          refresh: fetchCurrentAuthUser,
          isCurrent: () => active && getStoredAuthSession()?.accessToken === current.accessToken,
          invalidate: () => {
            clearAuthSession();
            clearPersona();
          },
        });
      }
      if (active) setAuthChecked(true);
    };

    const stopValidation = watchSessionValidation(boot);
    return () => {
      active = false;
      stopValidation();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (!session && !isAuthRoute) {
      router.replace("/sign-in");
    } else if (session && (isAuthRoute || (needsPersona && !hasWorkspace))) {
      router.replace("/choose-persona");
    }
  }, [authChecked, hasWorkspace, isAuthRoute, needsPersona, router, session]);

  if (!authChecked) return null;
  if (!session) {
    return isAuthRoute ? <main className="min-h-screen bg-transparent">{children}</main> : null;
  }
  if (isAuthRoute || (needsPersona && !hasWorkspace)) return null;
  if (isAutocall) return <main className="min-h-screen">{children}</main>;

  return (
    <>
      {needsPersona && <Sidebar isExpanded={sidebarHovered} onHoverChange={setSidebarHovered} />}
      {isAdminArea ? children : (
        <main
          className={needsPersona
            ? `min-h-screen min-w-0 bg-transparent p-4 pt-24 [--app-sidebar-width:0rem] transition-[margin] duration-300 ease-out sm:px-6 lg:p-6 ${
              sidebarHovered ? "lg:ml-72 lg:[--app-sidebar-width:18rem]" : "lg:ml-24 lg:[--app-sidebar-width:6rem]"
            }`
            : "min-h-screen bg-transparent"}
        >
          {children}
        </main>
      )}
      <NotificationCenter key={session.user.id} sessionKey={session.user.id} />
    </>
  );
}
