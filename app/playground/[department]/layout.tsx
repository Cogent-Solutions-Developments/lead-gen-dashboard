import { notFound } from "next/navigation";
import { LEGACY_PLAYGROUND_DEPARTMENTS } from "@/lib/playgroundScope";

export default async function PlaygroundDepartmentLayout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  if (!LEGACY_PLAYGROUND_DEPARTMENTS.some(item => item === department)) notFound();
  return children;
}
