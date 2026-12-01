"use client";

import { useRouter } from "next/navigation";
import { OutreachMailWebhookSettings } from "@/components/settings/OutreachMailWebhookSettings";

export default function PlaygroundMailWebhooksPage() {
  const router = useRouter();
  return <OutreachMailWebhookSettings playground onBack={() => router.push("/playground")} />;
}
