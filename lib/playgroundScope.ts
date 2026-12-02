export const LEGACY_PLAYGROUND_DEPARTMENTS = ["sales", "delegate-sales", "delegate", "production"] as const;

export function playgroundApiUrl(url: string, pathname: string, search = ""): string {
  if (/^https?:\/\//.test(url)) {
    const parsed = new URL(url);
    return parsed.origin + playgroundApiUrl(parsed.pathname + parsed.search, pathname, search);
  }
  const active = pathname === "/playground" || pathname.startsWith("/playground/") ||
    (pathname === "/settings" && new URLSearchParams(search).get("section") === "playground");
  if (!active || url.startsWith("/api/admin/playground/")) return url;
  if (/^\/api\/(?:admin\/settings\/outreach\/mail-webhooks|(?:(?:delegates|productions|delegate-sales)\/)?(?:campaigns|leads|uploads)(?:\/|$))/.test(url)) {
    return url.replace(/^\/api/, "/api/admin/playground");
  }
  return url;
}

export function playgroundHref(href: string): string {
  if (typeof window !== "undefined" && window.location.pathname.startsWith("/playground")) {
    return href.replace(/^\/campaigns(?=\/|\?|$)/, "/playground/campaigns");
  }
  return href;
}

export function scopePlaygroundRequest<T extends { url?: string }>(config: T): T {
  if (typeof window !== "undefined" && config.url) {
    config.url = playgroundApiUrl(config.url, window.location.pathname, window.location.search);
  }
  return config;
}
