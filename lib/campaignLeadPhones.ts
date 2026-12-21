export function campaignLeadPhones(primary: unknown, channels: unknown): string[] {
  const entries = channels && typeof channels === "object" && "phones" in channels && Array.isArray(channels.phones)
    ? channels.phones : [];
  const phones = new Map<string, string>();

  for (const raw of [primary, ...entries.map((item) => item?.value)]) {
    if (typeof raw !== "string") continue;
    const phone = raw.trim();
    const digits = phone.replace(/\D/g, "").replace(/^00/, "");
    if (digits && !phones.has(digits)) phones.set(digits, phone);
  }

  return [...phones.values()];
}
