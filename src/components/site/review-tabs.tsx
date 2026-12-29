"use client";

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
