import { redirect } from "next/navigation";

export default async function LegacyPlaygroundPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  redirect(`/playground/campaigns/${encodeURIComponent(id)}` + (query.size ? `?${query}` : ""));
}
