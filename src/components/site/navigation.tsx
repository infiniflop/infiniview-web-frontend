"use client";
import { usePathname } from "next/navigation";
import { Mark, Arrow } from "../skylight/brand";
import Link from "next/link";
import { Menu, Moon, Sun, Monitor } from "lucide-react";
import { useEffect, useRef } from "react";
import { applyTheme, themeKey } from "@/lib/site/theme";

export function Navigation() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return <SiteNavigation preview={pathname === "/preview"} />;
}

function SiteNavigation({ preview }: { preview: boolean }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    select.current!.value = document.documentElement.dataset.preference ?? "system";
    media.addEventListener("change", applyTheme);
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
      media.removeEventListener("change", applyTheme);
      mobile.removeEventListener("change", closeMenu);
      window.removeEventListener("popstate", closeMenu);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  const links = (
    <>
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/#post-quantum">Post-quantum</Link>
      <Link href="/pricing">Pricing</Link>
      <a href="https://docs.infiniview.dev/">Docs</a>
    </>
  );
  return (
    <header>
      <div className="wrap bar">
        <Link className="brand" href="/">
          <Mark size={28} />
          Infiniview
        </Link>
        <nav>{links}</nav>
        <label className="theme">
          <Monitor />
          <Sun />
          <Moon />
          <select
            ref={select}
            aria-label="Theme"
            defaultValue="system"
            onChange={(e) => {
              const value = e.target.value;
              document.documentElement.dataset.preference = value;
              applyTheme();
              try {
                localStorage.setItem(themeKey, value);
              } catch {}
            }}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <Link className="btn" href={preview ? "/#waitlist" : "/preview"}>
          {preview ? "Early access" : "View sample"} <Arrow small />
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
            {links}
            <Link href="/#waitlist">Get early access</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
