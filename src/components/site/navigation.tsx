"use client";

import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { Header } from "../skylight/site-links";

export function SiteAnalytics() {
  return usePathname() === "/preview" ? null : <Analytics />;
}

export function Navigation() {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/home" || pathname === "/preview") return null;
  return (
    <div className="skylight site-header">
      <Header pricing={pathname === "/pricing"} />
    </div>
  );
}
