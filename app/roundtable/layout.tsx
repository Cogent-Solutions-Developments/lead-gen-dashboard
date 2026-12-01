"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { usePersona } from "@/hooks/usePersona";
import { canUserUsePersona } from "@/lib/auth";

export default function RoundtableLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { persona } = usePersona();
  const { user } = useAuth();
  const canAccess = persona === "sales" && canUserUsePersona(user, "sales");

  useEffect(() => {
    if (!canAccess) router.replace("/campaigns");
  }, [canAccess, router]);

  return canAccess ? children : null;
}
