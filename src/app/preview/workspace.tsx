"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Menu, Plus, RotateCcw, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { FindingDetail } from "./finding-detail";
import { ReviewDetail, Reviews } from "./review-views";
import { repository, reviews, type Review } from "./reviews";

function Wordmark() {
  return (
    <a className="wordmark" href="/preview" aria-label="Infiniview reviews">
      <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="28" height="28" rx="9" stroke="currentColor" strokeWidth="2.2" />
        <rect x="8.5" y="8.5" width="15" height="15" rx="4.5" stroke="currentColor" strokeWidth="2.2" opacity=".8" />
        <rect x="13" y="13" width="6" height="6" rx="1.8" fill="currentColor" />
      </svg>
      infiniview
    </a>
  );
}

function Navigation() {
  return (
    <nav aria-label="Workspace">
      <a href="/preview" aria-current="page">Reviews</a>
      {["Findings", "History", "Settings"].map(label => (
        <span key={label} aria-disabled="true" title="Unavailable in this preview">{label}</span>
      ))}
    </nav>
  );
}

function SearchReviews({ items }: { items: Review[] }) {
  const [query, setQuery] = useState("");
  const results = items.filter(item =>
    [item.name, item.branch, repository].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <input type="search" placeholder="Search reviews" aria-label="Search reviews"
        value={query} onChange={event => setQuery(event.target.value)} />
      {results.map(item => <a key={item.id} href={`/preview?review=${item.id}`}>{item.name}</a>)}
      {!results.length && <p role="status">No matching reviews</p>}
    </>
  );
}

export function Workspace() {
  const params = useSearchParams();
  const [items, setItems] = useState(reviews);
  const [filter, setFilter] = useState("All");
  const [suppressed, setSuppressed] = useState<string[]>([]);
  const [overlay, setOverlay] = useState<"Search" | "Menu" | Review | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  // Keep the previous calendar links useful, including without JavaScript.
  const view = params.get("view");
  const legacy = view === "evidence" || view === "impact" || view === "remediation";
  const review = items.find(item => item.id === params.get("review")) ?? (legacy ? items[0] : undefined);
  const finding = review?.findings.find(item => item.id === params.get("finding")) ??
    (legacy ? review?.findings[0] : undefined);
  const screen = finding?.id ?? review?.id ?? "reviews";
  const previous = useRef(screen);

  useLayoutEffect(() => {
    if (previous.current === screen) return;
    const row = document.getElementById(`row-${previous.current}`);
    previous.current = screen;
    window.scrollTo(0, 0);
    const target = row ?? main.current?.querySelector("h1");
    target?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  }, [screen]);

  useEffect(() => {
    if (!overlay) return;
    dialog.current?.showModal();
    dialog.current?.querySelector("input")?.focus();
  }, [overlay]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else setOverlay("Search");
      } else if (event.key === "Escape" && !dialog.current?.open) {
        main.current?.querySelector<HTMLAnchorElement>("[data-back]")?.click();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  function navigate(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || link.pathname !== "/preview" || link.download || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.current?.close();
    if (link.href !== location.href) history.pushState(null, "", link.href);
    else window.scrollTo(0, 0);
  }

  function reset() {
    setItems(reviews);
    setFilter("All");
    setSuppressed([]);
    if (location.search) history.pushState(null, "", "/preview");
    window.scrollTo(0, 0);
  }

  return (
    <div onClick={navigate}>
      <div className="chrome">
        <header>
          <div className="column topbar">
            <Wordmark />
            <Navigation />
            <div className="tools">
              <button className="search" aria-label="Search reviews" onClick={() => setOverlay("Search")}>
                <Search size={15} /><span>Search</span><kbd>Ctrl K</kbd>
              </button>
              <button className="button primary create" disabled aria-label="New review" title="Unavailable in this preview">
                <Plus size={16} /><span>New review</span>
              </button>
              <span className="avatar" title="Guest">G</span>
              <button className="mobile-menu" aria-label="Open menu" onClick={() => setOverlay("Menu")}><Menu size={18} /></button>
            </div>
          </div>
        </header>
        <div className="column return-bar">
          <Link href="/" aria-label="Back to homepage"><ArrowLeft size={14} /><span>Home</span></Link>
          <span>Sample data</span>
          <button onClick={reset} aria-label="Reset demo"><RotateCcw size={13} /><span>Reset demo</span></button>
          <Link href="/#waitlist">Early Access <ArrowUpRight size={14} /></Link>
        </div>
      </div>

      <main id="main" className="column" tabIndex={-1} ref={main}>
        {review && finding ? (
          <FindingDetail key={finding.id} review={review} finding={finding}
            initialView={view}
            suppressed={suppressed.includes(finding.id)}
            toggle={() => setSuppressed(ids => ids.includes(finding.id)
              ? ids.filter(id => id !== finding.id) : [...ids, finding.id])} />
        ) : review ? (
          <ReviewDetail key={review.id} review={review} suppressed={suppressed} rename={setOverlay} />
        ) : (
          <Reviews items={items} filter={filter} setFilter={setFilter} rename={setOverlay} />
        )}
      </main>

      <dialog ref={dialog} aria-labelledby="dialog-heading" onClose={event => {
        // A queued close event can arrive after the next dialog has opened.
        if (!event.currentTarget.open) setOverlay(null);
      }}>
        {overlay && (
          <>
            <div className="dialog-heading">
              <h2 id="dialog-heading">{typeof overlay === "string" ? overlay : "Rename review"}</h2>
              <button onClick={() => dialog.current?.close()} aria-label="Close"><X size={16} /></button>
            </div>
            {overlay === "Menu" ? <Navigation /> : overlay === "Search" ? <SearchReviews items={items} /> : (
              <form onSubmit={event => {
                event.preventDefault();
                const name = String(new FormData(event.currentTarget).get("name")).trim();
                if (name) setItems(items.map(item => item.id === overlay.id ? { ...item, name } : item));
                dialog.current?.close();
              }}>
                <input aria-label="Review name" name="name" defaultValue={overlay.name} maxLength={80} required />
                <button className="button primary">Save</button>
              </form>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
