"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { views, detailUrl, type View } from "@/lib/site/review";
import { useViewportFloor } from "./use-viewport-floor";

export function ReviewTabs({ view }: { view: View }) {
  const keepViewport = useViewportFloor();
  return (
    <div className="tabs" aria-label="Finding details" role="group">
      {views.map((v) => (
        <Link
          key={v}
          scroll={false}
          onClick={keepViewport}
          aria-current={view === v ? "page" : undefined}
          href={detailUrl(v)}
        >
          {v}
        </Link>
      ))}
    </div>
  );
}

// Animate the outer clip so the ledger and text keep their natural proportions.
// An interrupted navigation starts at the current height, even mid-collapse.
export function ReviewPanel({ view, children }: { view: View; children: ReactNode }) {
  const clip = useRef<HTMLDivElement>(null);
  const previous = useRef(0);
  useLayoutEffect(() => {
    const box = clip.current!;
    const content = box.firstElementChild!;
    const height = content.getBoundingClientRect().height;
    const from = previous.current;
    const observer = new ResizeObserver(() => {
      previous.current = content.getBoundingClientRect().height;
    });
    observer.observe(content);
    const animation = from && from !== height && !matchMedia("(prefers-reduced-motion: reduce)").matches
      ? box.animate([{ height: from + "px" }, { height: height + "px" }], {
          duration: 340,
          easing: "cubic-bezier(.24,.82,.27,1)",
        })
      : null;
    return () => {
      observer.disconnect();
      if (animation?.playState === "running") previous.current = box.getBoundingClientRect().height;
      animation?.cancel();
    };
  }, [view]);
  return (
    <div ref={clip} className="panel-clip">
      <div key={view} className="panel">{children}</div>
    </div>
  );
}
