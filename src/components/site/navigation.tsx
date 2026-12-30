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
  useEffect(() => {
    const bar = document.querySelector<HTMLElement>(".marketing-nav");
    if (!bar) return;
    let pivot = Math.max(0, scrollY);
    const update = () => {
      const y = Math.max(0, scrollY);
      const nearTop = y <= bar.offsetHeight;
      const tucked = bar.hasAttribute("data-tucked");
      bar.toggleAttribute("data-floating", y > 0);
      // Count the reversal from the furthest point, even during slow touch scrolling.
      if (nearTop || (tucked ? y <= pivot - 6 : y >= pivot + 6)) {
        bar.toggleAttribute("data-tucked", !nearTop && !tucked);
        pivot = y;
      } else {
        pivot = tucked ? Math.max(pivot, y) : Math.min(pivot, y);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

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
