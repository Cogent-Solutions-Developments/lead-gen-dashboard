import Link from "next/link";
import { AdminLeadInventoryDashboard } from "@/components/dashboard/AdminLeadInventoryDashboard";

export default function AdminDashboardPage() {
  return (
    <>
      <div className="px-4 pt-4">
        <Link href="/admin/campaign-email" className="inline-flex rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100">
          Campaign email delivery
        </Link>
      </div>
      <AdminLeadInventoryDashboard />
    </>
  );
}
