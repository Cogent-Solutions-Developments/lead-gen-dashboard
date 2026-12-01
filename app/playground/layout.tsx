import { AdminPanelShell } from "@/components/layout/AdminPanelShell";

export default function PlaygroundLayout({ children }: { children: React.ReactNode }) {
  return <AdminPanelShell>{children}</AdminPanelShell>;
}
