export type SettingsSection = "playground" | "outreach" | "whatsapp" | "credentials" | "automated-outreach" | "opt-out" | null;

export function parseSettingsSection(value: string | null): SettingsSection {
  return value === "playground" || value === "outreach" || value === "whatsapp" || value === "credentials" || value === "automated-outreach" || value === "opt-out" ? value : null;
}

export function buildSettingsHref(search: string, section: SettingsSection): string {
  const params = new URLSearchParams(search);
  if (section) {
    params.set("section", section);
  } else {
    params.delete("section");
  }
  const query = params.toString();
  return query ? `/settings?${query}` : "/settings";
}
