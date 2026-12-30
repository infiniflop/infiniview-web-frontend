export const SITE_URL = "https://infiniview.dev";

export const DASHBOARD_URL = "https://app.infiniview.dev/?from=site";

// A navigation hint only. The app checks the session and invitation.
export function hasDashboardHint(host: string | null, hint?: string) {
  return host?.toLowerCase() === "infiniview.dev" && hint === "1";
}
