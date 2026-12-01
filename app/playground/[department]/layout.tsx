import { notFound } from "next/navigation";
import { PLAYGROUND_DEPARTMENTS } from "@/lib/playgroundScope";

export default async function PlaygroundDepartmentLayout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ department: string }>;
}) {
  const { department } = await params;
  if (!PLAYGROUND_DEPARTMENTS.some(item => item.slug === department)) notFound();
  return children;
}
