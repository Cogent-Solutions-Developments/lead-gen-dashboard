"use client";

import dynamic from "next/dynamic";
import { AdminPanelShell } from "@/components/layout/AdminPanelShell";

const LiveSystemMonitor = dynamic(() => import("@/components/settings/LiveSystemMonitor"), {
  loading: () => <div className="p-6 text-sm text-muted-foreground" role="status">Loading System Monitor…</div>,
});

export default function SystemMonitorPage() {
  return <AdminPanelShell><LiveSystemMonitor /></AdminPanelShell>;
}
