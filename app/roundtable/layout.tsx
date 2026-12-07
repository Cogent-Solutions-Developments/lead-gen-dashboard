"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { usePersona } from "@/hooks/usePersona";

export default function RoundtableLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { persona } = usePersona();
  const { isSuperAdmin } = useAuth();
  const canAccess = persona === "sales" && isSuperAdmin;

  useEffect(() => {
    if (!canAccess) router.replace("/campaigns");
  }, [canAccess, router]);

  return canAccess ? children : null;
}
