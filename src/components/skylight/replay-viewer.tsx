import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Maximize, Minimize } from "lucide-react";

const FullscreenControl = createContext<ReactNode>(null);

export function FullscreenButton() {
  return useContext(FullscreenControl);
}

type Mode = "inline" | "fullscreen" | "dialog";

// Fullscreen is unavailable in some embedded and mobile browsers. Use the
// browser's modal layer there so later sections can't paint or focus over it.
export function ReplayViewer({ compact, children }: { compact: boolean; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("inline");
  const frame = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef("");
  const followLink = useRef(false);
  const pending = useRef(false);
  const expanded = mode !== "inline";

  useEffect(() => {
    function sync() {
      if (viewer.current && document.fullscreenElement === viewer.current) setMode("fullscreen");
      else setMode((current) => (current === "fullscreen" ? "inline" : current));
    }
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function close() {
    if (document.fullscreenElement && document.fullscreenElement === viewer.current) {
      void document.exitFullscreen().catch(() => {
        if (!document.fullscreenElement) setMode("inline");
      });
    } else {
      setMode("inline");
    }
  }

  useEffect(() => {
    if (!expanded) return;
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [expanded]);

  useLayoutEffect(() => {
    const container = frame.current;
    if (!container || !opener.current) return;
    // The transport moves in the DOM at the mobile breakpoint. When a focused
    // control disappears, restore focus to a visible exit inside the viewer.
    if (expanded && (dialog.current?.open || mode === "fullscreen")) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && container.contains(active) && active.offsetWidth) return;
    }
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!expanded) container.style.height = "";
    const button = container.querySelector<HTMLButtonElement>(opener.current);
    if (!expanded) opener.current = "";

    if (!expanded && followLink.current) {
      // WebKit restores the original scroll position on fullscreen exit. Follow
      // the fragment only once the inline frame is back in the document.
      followLink.current = false;
      if (window.location.hash === "#findings") {
        const findings = document.getElementById("findings");
        findings?.focus({ preventScroll: true });
        findings?.scrollIntoView();
      } else {
        window.location.hash = "findings";
      }
      return;
    }
    const target = button?.offsetWidth
      ? button
      : container.querySelector<HTMLButtonElement>(".transport .expand");
    target?.focus();
  }, [compact, expanded, mode]);

  async function toggle(event: MouseEvent<HTMLButtonElement>) {
    if (expanded) return close();
    if (!frame.current || !viewer.current || pending.current) return;
    opener.current = event.currentTarget.closest(".transport")
      ? ".transport .expand"
      : ".run-title .expand";
    frame.current.style.height = frame.current.getBoundingClientRect().height + "px";
    if (document.fullscreenEnabled) {
      pending.current = true;
      try {
        await viewer.current.requestFullscreen();
        return;
      } catch {
        // Permissions policy can deny a request even when the API is present.
      } finally {
        pending.current = false;
      }
    }
    setMode("dialog");
  }

  function followFindings(event: MouseEvent<HTMLDivElement>) {
    if (!expanded || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target as Element).closest('a[href="#findings"]')) return;
    event.preventDefault();
    followLink.current = true;
    close();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!expanded) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
    if (event.key !== "Tab") return;
    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("a,button,input"),
    ).filter((el) => el.offsetWidth);
    const first = controls[0], last = controls.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }

  const button = (
    <button
      className="expand"
      aria-label={expanded ? "Exit full screen" : "Full screen"}
      onClick={toggle}
    >
      {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
    </button>
  );
  return (
    <FullscreenControl value={button}>
      <div className="replay-frame" ref={frame} onKeyDown={onKeyDown} onClick={followFindings}>
        {mode === "dialog" ? (
          <dialog
            ref={dialog}
            className="viewer relative text-left"
            data-expanded="true"
            aria-label="Browser QA replay"
            onCancel={close}
          >
            {children}
          </dialog>
        ) : (
          <div className="viewer relative text-left" ref={viewer} data-expanded={expanded}>
            {children}
          </div>
        )}
      </div>
    </FullscreenControl>
  );
}
