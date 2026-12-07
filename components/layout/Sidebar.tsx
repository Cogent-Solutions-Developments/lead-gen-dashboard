"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Phone,
  Database,
  Rocket,
  Plus,
  Upload,
  UserRound,
  LogOut,
  ShieldCheck,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import { clearPersona, type Persona } from "@/lib/persona";
import { usePersona } from "@/hooks/usePersona";
import { clearAuthSession, revokeAutocallSession } from "@/lib/auth";
import { canAccessAutocall } from "@/lib/autocall-access";
import { useAuth } from "@/hooks/useAuth";
import { SidebarNavItem } from "@/components/layout/SidebarNavItem";
import { MobileNavigation } from "@/components/layout/MobileNavigation";
import { SupernizoMark } from "@/components/brand/SupernizoMark";
import { SupernizoWordmark } from "@/components/brand/SupernizoWordmark";
import { toast } from "sonner";
import { CAMPAIGN_KIND_QUERY_PARAM, CAMPAIGN_UPLOAD_PATH, ROUNDTABLE_PATH } from "@/lib/campaignNavigation";

type SidebarLink = {
  name: string;
  href: string;
  icon: LucideIcon;
};

type SidebarNavItem = SidebarLink & { children?: SidebarLink[] };

const roundtableShoulders = "M9.6 7.2a3.8 3.8 0 0 1 4.8 0";
const RoundtableIcon = createLucideIcon("Roundtable", [
  ["circle", { cx: "12", cy: "12", r: "3.2", key: "table" }],
  ["path", { d: roundtableShoulders, key: "top-shoulders" }],
  ["path", { d: roundtableShoulders, transform: "rotate(120 12 12)", key: "right-shoulders" }],
  ["path", { d: roundtableShoulders, transform: "rotate(240 12 12)", key: "left-shoulders" }],
  ["circle", { cx: "12", cy: "3.5", r: "1.45", fill: "currentColor", stroke: "none", key: "top-head" }],
  ["circle", { cx: "19.36", cy: "16.25", r: "1.45", fill: "currentColor", stroke: "none", key: "right-head" }],
  ["circle", { cx: "4.64", cy: "16.25", r: "1.45", fill: "currentColor", stroke: "none", key: "left-head" }],
]);

const navItems: SidebarNavItem[] = [
  { name: "Autocall", href: "/autocall", icon: Phone },
  {
    name: "Campaigns",
    href: "/campaigns",
    icon: Rocket,
    children: [
      { name: "New Campaign", href: "/campaigns/new", icon: Plus },
      { name: "Upload Campaign", href: CAMPAIGN_UPLOAD_PATH, icon: Upload },
    ],
  },
  { name: "Roundtable", href: ROUNDTABLE_PATH, icon: RoundtableIcon },
  { name: "CS Database", href: "/leads", icon: Database },
  { name: "Admin Panel", href: "/admin", icon: ShieldCheck },
];

const workspaceLabels: Record<Persona, string> = {
  sales: "Sales",
  "delegate-sales": "Delegate Sales",
  delegates: "Delegates",
  production: "Production",
};

type SidebarProps = {
  isExpanded: boolean;
  onHoverChange: (next: boolean) => void;
};

export function Sidebar({ isExpanded, onHoverChange }: SidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isRoundtableUpload = pathname === CAMPAIGN_UPLOAD_PATH && searchParams.get(CAMPAIGN_KIND_QUERY_PARAM) === "roundtable";
  const activePath = isRoundtableUpload ? ROUNDTABLE_PATH : pathname;
  const router = useRouter();
  const { persona } = usePersona();
  const { user } = useAuth();
  const personaLabel = workspaceLabels[persona];
  const toNavLink = (item: SidebarLink) => ({
    href: item.href,
    name: item.name,
    icon: item.icon,
    isActive: activePath === item.href || (item.href === ROUNDTABLE_PATH && activePath.startsWith(`${ROUNDTABLE_PATH}/`)),
  });
  const visibleNavItems = navItems.filter((item) => {
    if (item.href === "/autocall") return canAccessAutocall(user);
    if (item.href === ROUNDTABLE_PATH) return persona === "sales";
    return true;
  }).map((item) => ({
    ...toNavLink(item),
    children: item.children?.map(toNavLink),
  }));

  const handleSignOut = async () => {
    try {
      await revokeAutocallSession();
      clearAuthSession();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to sign out.";
      toast.error("Sign out failed", { description: message });
      return;
    }

    clearPersona();
    router.replace("/sign-in");
  };

  return (
    <>
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.3 }}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      className={`sidebar-modern fixed left-0 top-0 z-40 hidden h-screen min-w-0 flex-col overflow-hidden font-sans text-white shadow-[22px_0_45px_-34px_rgba(2,10,27,0.65)] transition-[width,padding] duration-300 ease-out lg:flex ${
        isExpanded ? "w-72 px-6 py-8" : "w-24 p-6"
      }`}
    >
      <div
        className={`pointer-events-none !absolute top-[50%] !z-0 -translate-y-1/2 rotate-12 opacity-40 transition-all duration-300 ${
          isExpanded ? "-right-40" : "-right-72"
        }`}
      >
        <SupernizoMark className="h-[46rem] w-[46rem] text-white/14" />
      </div>

      <SupernizoWordmark
        className={`mb-8 min-h-8 px-1 transition-all duration-300 ${isExpanded ? "opacity-100" : "opacity-0"}`}
      />

      {/* 1. Navigation Items (Scrollable if needed) */}
      <nav
        aria-label="Main navigation"
        className={`scrollbar-hide min-w-0 flex-1 overflow-y-auto overflow-x-hidden pt-2 transition-[margin] duration-300 ${
          isExpanded ? "-mx-4" : "-mx-6"
        }`}
      >
        <ul>
          {visibleNavItems.map((item, index) => (
            <motion.li
              key={item.href}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * index }}
            >
              <SidebarNavItem
                href={item.href}
                label={item.name}
                icon={item.icon}
                isActive={item.isActive}
                expanded={isExpanded}
                activeIndicatorId="sidebar-active-bar"
              />
              {item.children?.length ? (
                <ul className={`border-l border-white/20 ${isExpanded ? "ml-9" : "mx-3"}`}>
                  {item.children.map((child) => (
                    <li key={child.href}>
                      <SidebarNavItem
                        href={child.href}
                        label={child.name}
                        icon={child.icon}
                        isActive={child.isActive}
                        expanded={isExpanded}
                        compact
                        activeIndicatorId="sidebar-active-bar"
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </motion.li>
          ))}
        </ul>
      </nav>

      {/* 3. Bottom Section */}
      <div className="mt-auto flex min-w-0 flex-col gap-3 border-t border-white/10 pt-5">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className={isExpanded ? "" : "flex justify-center"}
          >
            <Link href="/choose-persona">
              <button
                className={`group flex min-w-0 items-center text-sm font-light tracking-tight text-white/40 transition-all hover:text-white ${
                  isExpanded ? "gap-5 px-2" : "justify-center px-0"
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 transition-colors group-hover:bg-white/10">
                  <UserRound className="h-4 w-4 opacity-50" />
                </div>
                <span className={`min-w-0 truncate whitespace-nowrap transition-all duration-200 ${isExpanded ? "flex-1 opacity-100" : "w-0 overflow-hidden opacity-0"}`}>
                  Account - {personaLabel}
                </span>
              </button>
            </Link>
          </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className={isExpanded ? "" : "flex justify-center"}
        >
          <button
            onClick={handleSignOut}
            className={`group flex min-w-0 items-center text-sm font-light tracking-tight text-white/40 transition-all hover:text-white ${
              isExpanded ? "gap-5 px-2" : "h-8 w-8 justify-center px-0"
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 transition-colors group-hover:bg-white/10">
              <LogOut className="h-4 w-4 opacity-50" />
            </div>
            <span className={`min-w-0 truncate whitespace-nowrap transition-all duration-200 ${isExpanded ? "flex-1 opacity-100" : "w-0 overflow-hidden opacity-0"}`}>
              Sign out
            </span>
          </button>
        </motion.div>
      </div>
    </motion.aside>
    <MobileNavigation
      title={`${personaLabel} Workspace`}
      items={visibleNavItems}
      accountHref="/choose-persona"
      accountLabel="Workspaces"
      onSignOut={handleSignOut}
    />
    </>
  );
}
