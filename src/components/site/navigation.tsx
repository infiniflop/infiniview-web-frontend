"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { useFragmentFocus } from "../skylight/interaction";
import { Header } from "../skylight/site-links";

export function SiteAnalytics() {
  return usePathname() === "/preview" ? null : <Analytics />;
}

export function Navigation() {
  const pathname = usePathname();
  useFragmentFocus(pathname);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.getElementById("main")?.animate([{ opacity: .65 }, { opacity: 1 }], {
      duration: 170, easing: "ease-out",
    });
  }, [pathname]);
  if (pathname === "/" || pathname === "/home" || pathname === "/preview") return null;
  return (
    <div className="skylight site-header">
      <Header pricing={pathname === "/pricing"} />
    </div>
  );
}
