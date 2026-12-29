"use client";
import { usePathname } from "next/navigation";
import { Brand, SiteLinks } from "../skylight/site-links";
import { Arrow } from "../skylight/brand";
import Link from "next/link";
import { Menu } from "lucide-react";
import { useEffect, useRef } from "react";

export function Navigation() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <SiteNavigation preview={pathname === "/preview"} />;
}

function SiteNavigation({ preview }: { preview: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const mobile = matchMedia("(max-width: 900px)");
    function closeMenu() {
      menu.current?.removeAttribute("open");
    }
    function dismiss(e: Event) {
      if (!menu.current?.contains(e.target as Node)) closeMenu();
    }
    mobile.addEventListener("change", closeMenu);
    window.addEventListener("popstate", closeMenu);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      mobile.removeEventListener("change", closeMenu);
      window.removeEventListener("popstate", closeMenu);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <header>
      <div className="wrap bar">
        <Brand />
        <nav><SiteLinks /></nav>
        <Link className="btn" href={preview ? "/#waitlist" : "#waitlist"}>
          Get early access <Arrow small />
        </Link>
        <details
          ref={menu}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              menu.current!.open = false;
              menu.current!.querySelector("summary")?.focus();
            }
          }}
        >
          <summary aria-label="Navigation">
            <Menu />
          </summary>
          <nav onClick={() => (menu.current!.open = false)}>
            <SiteLinks />
            <Link href={preview ? "/#waitlist" : "#waitlist"}>Get early access</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
