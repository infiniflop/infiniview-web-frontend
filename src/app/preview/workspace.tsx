"use client";

import { glideTo } from "@/components/skylight/interaction";
import Link from "next/link";
import { ArrowLeft, History as HistoryIcon, ListChecks, Settings as Gear, Diamond, Menu, Plus, RotateCcw, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { Findings, History, Settings, cleanFilters } from "./screens";
import { defaults, LiveRun, makeRun, NewReview, stages, type Scan } from "./simulation";
import { FindingDetail } from "./finding-detail";
import { ReviewDetail, Reviews } from "./review-views";
import { findingsBySeverity, reviewHref, repository, reviews, type Review } from "./reviews";

function Wordmark() {
  return (
    <a className="wordmark" href="/preview" aria-label="Infiniview reviews">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <image href="/icon.svg" width="32" height="32" />
      </svg>
      Infiniview
    </a>
  );
}

function Navigation({ current, count }: { current: string; count: number }) {
  return (
    <nav aria-label="Workspace">
      {Object.entries({ Reviews: ListChecks, Findings: Diamond, History: HistoryIcon, Settings: Gear }).map(([label, Icon]) => (
        <a key={label} href={label === "Reviews" ? "/preview" : `/preview?view=${label.toLowerCase()}`}
          aria-current={current === label.toLowerCase() ? "page" : undefined}><Icon size={18} />{label}{label === "Findings" && <small aria-hidden="true">{count}</small>}</a>
      ))}
    </nav>
  );
}

function SearchReviews({ items }: { items: Review[] }) {
  const [query, setQuery] = useState("");
  const results = items.filter(item =>
    [item.name, item.branch, repository].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const matches = findingsBySeverity(items.filter(review => review.status === "Completed"))
    .filter(({ item, review }) =>
      [item.title, item.file, item.category, item.source, review.branch].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <input type="search" placeholder="Search reviews and findings" aria-label="Search reviews and findings"
        value={query} onChange={event => setQuery(event.target.value)} />
      {!!results.length && <h2>Reviews</h2>}
      {results.map(item => <a key={item.id} href={reviewHref(item)}>{item.name}<code>{item.branch}</code></a>)}
      {matches.length > 0 && <h2>Findings</h2>}
      {matches.map(({ item, review }) => <a key={review.id + item.id}
        href={`/preview?view=findings&review=${review.id}&finding=${item.id}`}>{item.title}<code>{review.branch}</code></a>)}
      {!results.length && !matches.length && <p role="status">No reviews or findings match your search.</p>}
    </>
  );
}

export function Workspace() {
  const params = useSearchParams();
  const [items, setItems] = useState(reviews);
  const [filter, setFilter] = useState("All");
  const [suppressed, setSuppressed] = useState<string[]>([]);
  const [overlay, setOverlay] = useState<"Search" | "Menu" | "New review" | Review | null>(null);
  const [action, setAction] = useState<"Rename review" | "Feedback" | null>(null);
  const [notice, setNotice] = useState(true);
  const [settings, setSettings] = useState(defaults);
  const [filters, setFilters] = useState(cleanFilters);
  const [archived, setArchived] = useState(false);
  const sequence = useRef(0);
  const active = items.filter(item => !item.archived);
  const available = active.filter(item => item.status === "Completed");
  const count = available.flatMap(item => item.findings).filter(item => !suppressed.includes(item.id)).length;
  const running = items.some(item => item.status === "Running");

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setItems(current => current.map(item => {
        if (item.status !== "Running" || !item.started) return item;
        const stage = Math.min(stages.length - 1, Math.floor((now - item.started) / 1200));
        if (stage === item.stage) return item;
        return { ...item, stage, status: stage === stages.length - 1 ? "Completed" : "Running" };
      }));
    }, 300);
    return () => clearInterval(timer);
  }, [running]);
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  // Keep the previous calendar links useful, including without JavaScript.
  const view = params.get("view");
  const legacy = view === "evidence" || view === "impact" || view === "remediation";
  const review = items.find(item => item.id === params.get("review")) ?? (legacy ? items.find(item => item.id === "reschedule") : undefined);
  const finding = review?.findings.find(item => item.id === params.get("finding")) ??
    (legacy ? review?.findings[0] : undefined);
  const section = view && ["findings", "history", "settings"].includes(view) ? view : "reviews";
  const live = review && (review.status === "Running" || (params.has("live") && review.status === "Completed"));
  const screen = finding && review ? `${review.id}-${finding.id}` : live ? `live-${review.id}` : review?.id ?? section;
  const previous = useRef(screen);

  useLayoutEffect(() => {
    if (location.hash === "#data-and-privacy" && section === "settings") {
      previous.current = screen;
      const target = document.getElementById("data-and-privacy");
      if (target) glideTo(target);
      return;
    }
    if (previous.current === screen) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      main.current?.animate([{ opacity: .7 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
    }
    const row = document.getElementById(`row-${previous.current.replace(/^live-/, "")}`);
    previous.current = screen;
    window.scrollTo(0, 0);
    const target = row ?? main.current?.querySelector("h1");
    target?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  }, [screen, section]);

  useEffect(() => {
    if (!overlay) return;
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>("input, .feedback button")?.focus();
  }, [overlay, action]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else setOverlay("Search");
      } else if (event.key === "Escape") {
        if (dialog.current?.open) {
          // Capture Escape before the search input consumes it to clear its value.
          event.preventDefault();
          dialog.current.close();
          return;
        }
        main.current?.querySelector<HTMLAnchorElement>("[data-back]")?.click();
      }
    }
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, []);

  function navigate(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || link.pathname !== "/preview" || link.download || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.current?.close();
    if (link.hash && link.search === location.search) {
      const target = document.getElementById(link.hash.slice(1));
      if (target) glideTo(target);
    }
    if (link.href !== location.href) history.pushState(null, "", link.href);
    else if (!link.hash && main.current) glideTo(main.current);
  }

  function start(config: Scan, source?: Review) {
    const run = makeRun(`scan-${++sequence.current}`, config, settings, source);
    setItems(current => [run, ...current]);
    setSettings({ ...settings, timezone: config.timezone });
    setFilter("All");
    setFilters(cleanFilters);
    setArchived(false);
    dialog.current?.close();
    history.pushState(null, "", `/preview?review=${run.id}&live=1`);
  }

  function rerun(item: Review) {
    start({ branch: item.branch, paths: item.paths ?? [], timezone: settings.timezone }, item);
  }

  function update(item: Review, patch: Partial<Review>) {
    setItems(current => current.map(entry => entry.id === item.id ? { ...entry, ...patch } : entry));
  }

  function actions(item: Review) {
    setAction(null);
    setOverlay(item);
  }

  function reset() {
    setNotice(true);
    setItems(reviews);
    setFilter("All");
    setSuppressed([]);
    setSettings(defaults);
    setFilters(cleanFilters);
    setArchived(false);
    if (location.search) history.pushState(null, "", "/preview");
    window.scrollTo(0, 0);
  }

  return (
    <div onClick={navigate}>
      <div className="chrome">
        <header>
          <div className="column topbar">
            <Wordmark />
            <Navigation current={section} count={count} />
            <div className="tools">
              <button className="search" aria-label="Search reviews" onClick={() => setOverlay("Search")}>
                <Search size={15} /><span>Search</span><kbd>Ctrl K</kbd>
              </button>
              <a className="avatar" href="/preview?view=settings" aria-label="Guest settings">G</a>
              <button className="mobile-menu" aria-label="Open menu" onClick={() => setOverlay("Menu")}><Menu size={18} /></button>
            </div>
          </div>
        </header>
        <div className="column return-bar">
          <Link prefetch={false} href="/home" aria-label="Back to homepage"><ArrowLeft size={14} /><span>Home</span></Link>
          <span>Sample data</span>
          <button onClick={reset} aria-label="Reset demo"><RotateCcw size={13} /><span>Reset demo</span></button>
          <Link prefetch={false} href="/home#waitlist">Get early access</Link>
        </div>
      </div>

      <main id="main" className="column" tabIndex={-1} ref={main}>
        {notice && (
          <div className="early-access" role="region" aria-label="Infiniview early access notice">
            <span>Early access · Check findings before use.</span>
            <span className="notice-links">
              <a href="https://docs.infiniview.dev">Limitations</a> · <a href="/preview?view=settings#data-and-privacy">Data handling</a> · <a href="mailto:support@infiniview.dev?subject=Infiniview%20early%20access%20feedback">Feedback</a>
            </span>
            <button aria-label="Hide the early access notice" onClick={() => setNotice(false)}><X size={14} /></button>
          </div>
        )}
        {!review && section === "reviews" && (
          <button className="button primary create" onClick={() => setOverlay("New review")}>
            <Plus size={17} />New review
          </button>
        )}
        {review && finding ? (
          <FindingDetail key={screen} review={review} finding={finding}
            initialView={view} live={Boolean(live)}
            suppressed={suppressed.includes(finding.id)}
            toggle={() => setSuppressed(ids => ids.includes(finding.id)
              ? ids.filter(id => id !== finding.id) : [...ids, finding.id])} />
        ) : review && live ? (
          <LiveRun suppressed={suppressed} run={review} history={section === "history"} stop={() => update(review, { status: "Stopped", findings: [], summary: "Checks that had not run were skipped." })} />
        ) : review ? (
          <ReviewDetail key={review.id} review={review} rerun={rerun} suppressed={suppressed} actions={actions} history={section === "history"} />
        ) : section === "findings" ? (
          <Findings items={available} suppressed={suppressed} filters={filters} change={setFilters} />
        ) : section === "history" ? (
          <History suppressed={suppressed} items={items} archived={archived} setArchived={setArchived} restore={item => update(item, { archived: false })} />
        ) : section === "settings" ? (
          <Settings value={settings} change={setSettings} />
        ) : (
          <Reviews items={active} suppressed={suppressed} filter={filter} setFilter={setFilter} actions={actions} />
        )}
      </main>

      <dialog ref={dialog} aria-labelledby="dialog-heading" data-kind={typeof overlay === "string" ? overlay : "actions"} onClose={event => {
        // A queued close event can arrive after the next dialog has opened.
        if (!event.currentTarget.open) setOverlay(null);
      }}>
        {overlay && (
          <>
            <div className="dialog-heading">
              <h2 id="dialog-heading">{typeof overlay === "string" ? overlay : action ?? overlay.name}</h2>
              <button onClick={() => dialog.current?.close()} aria-label="Close"><X size={16} /></button>
            </div>
            {overlay === "Menu" ? <Navigation current={section} count={count} /> : overlay === "Search" ? <SearchReviews items={active} />
              : overlay === "New review" ? <NewReview settings={settings} start={start} close={() => dialog.current?.close()} />
              : action === "Feedback" ? (
                <div className="feedback">
                  <h2>Was this scan useful?</h2>
                  <div role="group" aria-label="Rate this scan">
                    {["Useful", "Not useful"].map(label => (
                      <button key={label} className="button" aria-pressed={review?.rating === label} onClick={() => {
                        update(overlay, { rating: review?.rating === label ? undefined : label });
                      }}>{label}</button>
                    ))}
                  </div>
                  <p>Demo only. Your rating stays in this tab. No scan data is sent.</p>
                </div>
              ) : !action ? (
                <div className="row-actions">
                  <a href={reviewHref(overlay)}>Open review</a>
                  {review && <button onClick={() => setAction("Feedback")}>Feedback</button>}
                  <button onClick={() => setAction("Rename review")}>Rename review</button>
                  {overlay.manual && overlay.status !== "Running" && <button onClick={() => rerun(overlay)}>Run again</button>}
                  <button onClick={() => {
                    update(overlay, { archived: !overlay.archived });
                    dialog.current?.close();
                    if (review) history.pushState(null, "", "/preview");
                  }}>{overlay.archived ? "Restore review" : "Archive review"}</button>
                </div>
              ) : (
              <form onSubmit={event => {
                event.preventDefault();
                const name = String(new FormData(event.currentTarget).get("name")).trim();
                if (name) update(overlay, { name });
                dialog.current?.close();
              }}>
                <input aria-label="Review name" name="name" defaultValue={overlay.name} maxLength={80} required />
                <button className="button primary" >Save</button>
              </form>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
