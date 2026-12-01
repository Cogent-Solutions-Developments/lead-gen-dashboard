"use client";
import { revokeAutocallSession } from "@/lib/auth";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Phone,
  Activity,
  BookOpenText,
  Brain,
  ChartBarIncreasing,
  ChartNoAxesCombined,
  Database,
  BriefcaseBusiness,
  Factory,
  Handshake,
  Megaphone,
  LayoutDashboard,
  Rocket,
  Plus,
  Upload,
  UserCog,
  UserRound,
  UsersRound,
  LogOut,
  ShieldCheck,
  BellRing,
  ClipboardList,
  Loader2,
  X,
  createLucideIcon,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { clearPersona, setPersona, type Persona } from "@/lib/persona";
import { usePersona } from "@/hooks/usePersona";
import { availablePersonasForUser, businessWorkspaceForRole, clearAuthSession, getAuthHeader, isBusinessRole, isManagerRole } from "@/lib/auth";
import { canAccessAutocall } from "@/lib/autocall-access";
import { useAuth } from "@/hooks/useAuth";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { SidebarNavItem } from "@/components/layout/SidebarNavItem";
import { MobileNavigation } from "@/components/layout/MobileNavigation";
import { SupernizoMark } from "@/components/brand/SupernizoMark";
import { SupernizoWordmark } from "@/components/brand/SupernizoWordmark";
import { toast } from "sonner";
import { getDailyDealBellMedia } from "@/lib/dealBellMedia";
import { CAMPAIGN_KIND_QUERY_PARAM, CAMPAIGN_UPLOAD_PATH, ROUNDTABLE_PATH } from "@/lib/campaignNavigation";

type SidebarLink = {
  name: string;
  normalLabel?: string;
  href: string;
  icon: LucideIcon;
  superOnly?: boolean;
  normalOnly?: boolean;
  managerOnly?: boolean;
  ceoOnly?: boolean;
  submissionViewerOnly?: boolean;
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
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Autocall", href: "/autocall", icon: Phone },
  {
    name: "Campaigns",
    normalLabel: "Conferences",
    href: "/campaigns",
    icon: Rocket,
    children: [
      { name: "New Campaign", href: "/campaigns/new", icon: Plus, superOnly: true },
      { name: "Upload Campaign", href: CAMPAIGN_UPLOAD_PATH, icon: Upload, superOnly: true },
    ],
  },
  { name: "Roundtable", href: ROUNDTABLE_PATH, icon: RoundtableIcon },
  // { name: "Completed", href: "/completed", icon: CheckCircle },
  { name: "CS Database", normalLabel: "CS Database", href: "/leads", icon: Database },
  { name: "My Leads", href: "/my-leads", icon: UserRound, normalOnly: true },
  { name: "Team Leads", href: "/team-leads", icon: UsersRound, managerOnly: true },
  { name: "Nizo AI", href: "/nizo-ai", icon: Brain, normalOnly: true },
  { name: "User Performance", href: "/manager/user-performance", icon: ChartNoAxesCombined, managerOnly: true },
  {
    name: "Event Inquiries",
    href: "/event-submissions",
    icon: ClipboardList,
    submissionViewerOnly: true,
  },
  { name: "User & Role Management", href: "/admin/users", icon: UserCog, ceoOnly: true },
  { name: "User Performance", href: "/admin/user-performance", icon: ChartBarIncreasing, ceoOnly: true },
  { name: "Knowledge Library", href: "/admin/knowledge", icon: BookOpenText, ceoOnly: true },
  { name: "System Monitor", href: "/settings/system-monitor", icon: Activity, ceoOnly: true },
  { name: "Admin Panel", href: "/admin", icon: ShieldCheck, superOnly: true },
];

const workspaceLabels: Record<Exclude<Persona, "ceo">, string> = {
  sales: "Sales",
  "delegate-sales": "Delegate Sales",
  delegates: "Delegate",
  production: "Production",
};

const workspaceIcons: Record<Exclude<Persona, "ceo">, LucideIcon> = {
  sales: BriefcaseBusiness,
  "delegate-sales": Megaphone,
  delegates: Handshake,
  production: Factory,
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
  const { isCeo, isSuperAdmin, user } = useAuth();
  const isManager = isManagerRole(user?.role);
  const isBusiness = isBusinessRole(user?.role);
  const availablePersonas = availablePersonasForUser(user).filter(
    (value): value is Exclude<Persona, "ceo"> => value !== "ceo",
  );
  const canSwitchWorkspace = !isBusiness && !isSuperAdmin && !isCeo && availablePersonas.length > 1;
  const businessWorkspace = businessWorkspaceForRole(user?.role);
  const businessLabel =
    businessWorkspace === "operations"
      ? "Operations"
      : businessWorkspace === "finance"
        ? "Finance"
        : "Marketing";
  const businessNavItems: SidebarNavItem[] = businessWorkspace
    ? [{ name: `${businessLabel} Workspace`, href: `/business/${businessWorkspace}`, icon: BriefcaseBusiness }]
    : [];
  const [ringingBell, setRingingBell] = useState(false);
  const [ringBellModalOpen, setRingBellModalOpen] = useState(false);
  const personaLabel =
    persona === "ceo"
      ? "CEO"
      : persona === "delegate-sales"
        ? "Delegate Sales"
        : persona === "delegates"
        ? "Delegates"
        : persona === "production"
          ? "Production"
          : "Sales";
  const dealBellMedia = useMemo(
    () => getDailyDealBellMedia(user?.id || user?.username),
    [user?.id, user?.username]
  );
  const canShowNavItem = (item: SidebarLink) => {
    if (item.href === "/autocall") return canAccessAutocall(user);
    if (item.href === ROUNDTABLE_PATH) return persona === "sales" && availablePersonas.includes("sales");
    if (isBusiness) return true;
    if (item.submissionViewerOnly) return !isSuperAdmin && (isCeo || isManager);
    if (isSuperAdmin) {
      return item.href !== "/dashboard" && !item.normalOnly && !item.managerOnly && !item.ceoOnly;
    }
    if (isCeo) return !item.superOnly && !item.managerOnly;
    if (item.superOnly || item.ceoOnly) return false;
    if (item.managerOnly) return isManager;
    return true;
  };
  const toNavLink = (item: SidebarLink) => ({
    href: item.href,
    name: isSuperAdmin || item.ceoOnly ? item.name : item.normalLabel ?? item.name,
    icon: item.icon,
    isActive: activePath === item.href || (item.href === ROUNDTABLE_PATH && activePath.startsWith(`${ROUNDTABLE_PATH}/`)),
  });
  const workspaceNavItems: SidebarNavItem[] = isBusiness
    ? [...businessNavItems, { name: "Autocall", href: "/autocall", icon: Phone }]
    : navItems;
  const visibleNavItems = workspaceNavItems.filter(canShowNavItem).map((item) => ({
    ...toNavLink(item),
    children: item.children?.filter(canShowNavItem).map(toNavLink),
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

  const handleRingBell = async () => {
    if (ringingBell) return;

    const userName = user?.fullName?.trim() || user?.username?.trim() || "A sales user";
    setRingingBell(true);
    try {
      const response = await fetch("/api/ring-bell", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeader() },
        body: JSON.stringify({
          userName,
          userId: user?.id || "",
          username: user?.username || "",
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = typeof data?.detail === "string" ? data.detail : "Could not send the bell email.";
        throw new Error(detail);
      }

      toast.success("Bell rung", {
        description: `${userName} successfully closed a deal.`,
      });
      setRingBellModalOpen(false);
    } catch (error) {
      toast.error("Bell failed", {
        description: error instanceof Error ? error.message : "Could not send the bell email.",
      });
    } finally {
      setRingingBell(false);
    }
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
        {canSwitchWorkspace ? (
          <div className="mt-4 border-t border-white/10 pt-4">
            <p
              className={`mb-2 px-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35 transition-all duration-200 ${
                isExpanded ? "opacity-100" : "opacity-0"
              }`}
            >
              Workspaces
            </p>
            {availablePersonas.map((workspace) => {
              const WorkspaceIcon = workspaceIcons[workspace];
              const isCurrent = workspace === persona;
              return (
                <button
                  key={workspace}
                  type="button"
                  disabled={isCurrent}
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={isCurrent ? `Current workspace: ${workspaceLabels[workspace]}` : `Switch to ${workspaceLabels[workspace]}`}
                  title={isCurrent ? `Current workspace: ${workspaceLabels[workspace]}` : `Switch to ${workspaceLabels[workspace]}`}
                  onClick={() => {
                    setPersona(workspace);
                    router.replace("/campaigns");
                  }}
                  className={`group flex w-full min-w-0 items-center py-3.5 text-left transition-all duration-300 disabled:cursor-default ${
                    isCurrent ? "bg-white/14 text-white" : "text-white/40 hover:bg-white/5 hover:text-white/80"
                  } ${isExpanded ? "gap-4 px-5" : "justify-center px-0"}`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
                      isCurrent ? "bg-white/15 text-white" : "text-white/35 group-hover:bg-white/6 group-hover:text-white/70"
                    }`}
                  >
                    <WorkspaceIcon className="h-5 w-5" />
                  </span>
                  <span
                    className={`min-w-0 truncate whitespace-nowrap text-base tracking-tight transition-all duration-200 ${
                      isExpanded ? "flex-1 opacity-100" : "w-0 overflow-hidden opacity-0"
                    }`}
                  >
                    {workspaceLabels[workspace]}
                    {isCurrent ? <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-white/45">Current</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </nav>

      {!isBusiness && !isSuperAdmin && !isCeo && (persona === "sales" || persona === "delegate-sales") ? (
        <div className={`${isExpanded ? "-mx-2" : "mx-0"} pb-6 transition-all duration-300`}>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 * navItems.length }}
            className="flex justify-center"
          >
            <motion.button
              type="button"
              onClick={() => setRingBellModalOpen(true)}
              disabled={ringingBell}
              initial={false}
              animate={{
                width: isExpanded ? 196 : 44,
                height: isExpanded ? 56 : 44,
              }}
              transition={{ type: "spring", stiffness: 360, damping: 34, mass: 0.75 }}
              className={`group relative overflow-hidden rounded-full border border-white/18 bg-white/12 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_18px_34px_-30px_rgba(2,10,27,0.72)] backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300 hover:border-white/32 hover:bg-white/18 disabled:cursor-not-allowed disabled:opacity-60 ${
                isExpanded
                  ? "flex items-center gap-4 px-3.5 text-left"
                  : "mx-auto flex items-center justify-center gap-0 px-0"
              }`}
            >
              <span className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.24),transparent_38%)] opacity-70" />
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/28 bg-[#071f68]/92 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_16px_26px_-18px_rgba(1,10,45,0.95)] backdrop-blur-xl">
                <BellRing className={`h-[18px] w-[18px] ${ringingBell ? "animate-pulse" : ""}`} />
              </span>
              <AnimatePresence initial={false}>
                {isExpanded ? (
                  <motion.span
                    key="bell-label"
                    initial={{ opacity: 0, x: -8, width: 0 }}
                    animate={{ opacity: 1, x: 0, width: 124 }}
                    exit={{ opacity: 0, x: -8, width: 0 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="relative min-w-0 overflow-hidden whitespace-nowrap"
                  >
                    <span className="block text-sm font-medium tracking-tight">Ring the deal bell</span>
                    <span className="mt-0 block text-[11px] font-light text-white/58">Let the team know</span>
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </motion.button>
          </motion.div>
        </div>
      ) : null}

      {/* 3. Bottom Section */}
      <div className="mt-auto flex min-w-0 flex-col gap-3 border-t border-white/10 pt-5">
        {isSuperAdmin ? (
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
                  {isCeo ? `CEO - ${personaLabel}` : `Account - ${personaLabel}`}
                </span>
              </button>
            </Link>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className={isExpanded ? "" : "flex justify-center"}
          >
            <Link href="/profile">
              <button
                className={`group flex min-w-0 items-center text-sm font-light tracking-tight text-white/40 transition-all hover:text-white ${
                  isExpanded ? "gap-5 px-2" : "h-8 w-8 justify-center px-0"
                }`}
              >
                <UserAvatar
                  user={user}
                  size="sm"
                  className="border-white/10 bg-white/8 text-white/70 transition-colors group-hover:bg-white/12"
                  showIconFallback
                />
                <span className={`min-w-0 truncate whitespace-nowrap transition-all duration-200 ${isExpanded ? "flex-1 opacity-100" : "w-0 overflow-hidden opacity-0"}`}>
                  {user?.fullName?.trim() || user?.username || "Profile"}
                </span>
              </button>
            </Link>
          </motion.div>
        )}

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
      title={isBusiness ? `${businessLabel} Workspace` : `${personaLabel} Workspace`}
      items={visibleNavItems}
      accountHref={isSuperAdmin ? "/choose-persona" : "/profile"}
      accountLabel={isSuperAdmin ? "Workspaces" : user?.fullName?.trim() || user?.username || "Profile"}
      onSignOut={handleSignOut}
    >
      {canSwitchWorkspace ? (
        <div className="mt-4 space-y-1 border-t border-white/15 pt-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">Workspaces</p>
          {availablePersonas.map((workspace) => {
            const WorkspaceIcon = workspaceIcons[workspace];
            const isCurrent = workspace === persona;
            return (
              <button key={workspace} type="button" disabled={isCurrent} aria-label={isCurrent ? `Current workspace: ${workspaceLabels[workspace]}` : `Switch to ${workspaceLabels[workspace]}`} onClick={() => {
                setPersona(workspace);
                router.replace("/campaigns");
              }} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-white ${isCurrent ? "bg-white/15 text-white" : "text-white/90 hover:bg-white/10"}`}>
                <WorkspaceIcon className="size-5 shrink-0" />
                <span>{workspaceLabels[workspace]}{isCurrent ? <span className="ml-2 text-xs text-white/70">Current</span> : null}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {!isBusiness && !isSuperAdmin && !isCeo && (persona === "sales" || persona === "delegate-sales") ? (
        <button type="button" disabled={ringingBell} onClick={() => setRingBellModalOpen(true)} className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-left text-sm text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white">
          <BellRing className="size-5 shrink-0" />Ring the deal bell
        </button>
      ) : null}
    </MobileNavigation>
    {ringBellModalOpen ? (
      <div className="fixed inset-0 z-[90] flex items-center justify-center p-6 font-sans">
        <button
          type="button"
          aria-label="Close ring bell dialog"
          className="absolute inset-0 bg-zinc-950/30 backdrop-blur-[3px]"
          onClick={() => {
            if (!ringingBell) setRingBellModalOpen(false);
          }}
        />

        <div className="relative z-[1] flex max-h-[calc(100dvh-3rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-300 bg-white shadow-[0_32px_90px_-54px_rgba(2,10,27,0.82)]">
          <button
            type="button"
            disabled={ringingBell}
            aria-label="Close ring bell dialog"
            className="absolute right-5 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-zinc-300 bg-white p-0 text-zinc-500 shadow-none transition-colors hover:border-zinc-900 hover:text-zinc-950 disabled:cursor-not-allowed disabled:opacity-60"
            onClick={() => setRingBellModalOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>

          <div className="shrink-0 px-7 pb-4 pt-7 sm:px-8 sm:pt-8">
            <div className="max-w-xl pr-12">
              <h2 className="text-4xl font-light leading-none tracking-tighter text-zinc-950">
                Ring the deal bell
              </h2>
              <p className="mt-3 text-sm font-light leading-6 text-zinc-500">
                Celebrate the closed deal and notify the team.
              </p>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-8 sm:pb-8 scrollbar-modern">
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_18px_38px_-34px_rgba(15,23,42,0.6)]">
              <div className="relative h-[min(27rem,calc(100dvh-18rem))] w-full overflow-hidden bg-zinc-950">
                <Image
                  src={dealBellMedia.src}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="(min-width: 640px) 56rem, calc(100vw - 3rem)"
                  unoptimized
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-zinc-950/30 via-zinc-950/5 to-transparent" />
              </div>

              <div className="grid gap-5 border-t border-zinc-100 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-400">Deal bell</p>
                  <p className="mt-3 text-2xl font-light tracking-tight text-zinc-950">
                    Let the whole team know.
                  </p>
                  <p className="mt-2 text-sm font-light leading-6 text-zinc-500">
                    This sends the bell notification using your profile.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    disabled={ringingBell}
                    onClick={() => setRingBellModalOpen(false)}
                    className="h-11 rounded-full border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-600 shadow-none transition-colors hover:border-zinc-900 hover:text-zinc-950 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={ringingBell}
                    onClick={() => void handleRingBell()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-emerald-500/20 bg-[#22c55e] px-5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_22px_-14px_rgba(34,197,94,0.85)] transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {ringingBell ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <BellRing className="h-4 w-4" />
                    )}
                    Ring bell
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    ) : null}
    </>
  );
}
