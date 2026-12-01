export const PLAYGROUND_DEPARTMENTS = [
  { key: "sales", slug: "sales", label: "Sales", persona: "sales", href: "/playground/sales" },
  { key: "delegate_sales", slug: "delegate-sales", label: "Delegate Sales", persona: "delegate-sales", href: "/playground/delegate-sales" },
  { key: "delegate", slug: "delegate", label: "Delegate", persona: "delegates", href: "/playground/delegate" },
  { key: "production", slug: "production", label: "Production", persona: "production", href: "/playground/production" },
] as const;

export function getPlaygroundDepartment(pathname: string) {
  return PLAYGROUND_DEPARTMENTS.find(department => pathname === department.href || pathname.startsWith(department.href + "/"));
}

export function playgroundDepartmentHref(key: string): string {
  return PLAYGROUND_DEPARTMENTS.find(department => department.key === key)?.href ?? "/playground";
}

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
    const department = getPlaygroundDepartment(window.location.pathname);
    if (department) {
      return href.replace(/^\/campaigns(?=\/)/, department.href + "/campaigns")
        .replace(/^\/campaigns(?=\?|$)/, department.href);
    }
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
