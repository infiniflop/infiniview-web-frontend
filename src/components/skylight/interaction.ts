import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

function inView(element: Element) {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.top < window.innerHeight && box.bottom > 0;
}

// Back restores the viewport, but it can leave focus in the form or replay
// link destination. Keep the browser's scroll and resume Tab at the source.
export function useFragmentFocus() {
  useEffect(() => {
    const landingState = history.state;
    const sources = new Map<string, { hash: string; trigger: HTMLElement; expanded: boolean }>();
    function remember(event: MouseEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link || link.hash === location.hash) return;
      const menu = link.closest(".menu")?.querySelector("button");
      sources.set(location.hash, {
        hash: link.hash,
        trigger: menu?.offsetWidth ? menu : link,
        expanded: !!link.closest('.viewer[data-expanded="true"]'),
      });
    }
    function restore(event: HashChangeEvent) {
      // Native fragment entries have no state, so the App Router skips them
      // when returning from the sample. Preserve the route without adding a step.
      if (history.state === null) history.replaceState(landingState, "");
      const source = sources.get(location.hash);
      if (source && source.hash === new URL(event.oldURL).hash) {
        // Exiting the replay dialog replaces its link with the inline one.
        const trigger = source.trigger.isConnected
          ? source.trigger
          : Array.from(document.links).find((link) => link.hash === source.hash);
        // The fullscreen link was visible when activated even if its inline
        // counterpart is just below the restored viewport on a short screen.
        if (trigger && (source.expanded || inView(trigger))) {
          trigger.focus({ preventScroll: true });
          return;
        }
      }
      if (document.activeElement && !inView(document.activeElement)) {
        document.getElementById(location.hash.slice(1))?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("click", remember, true);
    window.addEventListener("hashchange", restore);
    return () => {
      document.removeEventListener("click", remember, true);
      window.removeEventListener("hashchange", restore);
    };
  }, []);
}

// CSS lays out the server render. Match the keyboard order to the visible order
// after hydration, including when a breakpoint changes with the page open.
export function useCompact(maxWidth: number) {
  const media = useMemo(() => {
    if (typeof window === "undefined") return null;
    return window.matchMedia(`(max-width: ${maxWidth}px)`);
  }, [maxWidth]);
  const subscribe = useCallback(
    (notify: () => void) => {
      media?.addEventListener("change", notify);
      return () => media?.removeEventListener("change", notify);
    },
    [media],
  );
  return useSyncExternalStore(
    subscribe,
    () => media?.matches ?? false,
    () => false,
  );
}

// Fixed panels never compensate scroll. Only bring back a keyboard target
// that was scrolled completely out of view before activation.
export function revealKeyboardTarget(button: HTMLButtonElement) {
  if (!inView(button)) button.scrollIntoView({ block: "center", behavior: "instant" });
}

// When an earlier row folds, keep the activated heading under the pointer.
// Measure the actual displacement so browser scroll anchoring is counted once.
export function useAnchoredRow(initial: number) {
  const [active, setActive] = useState(initial);
  const anchor = useRef<{ element: HTMLElement; top: number } | null>(null);

  function select(next: number, element: HTMLElement) {
    if (next === active) return;
    const { top, bottom, height } = element.getBoundingClientRect();
    // A keyboard user can scroll a focused row out of view before pressing Enter.
    const offscreen = bottom <= 0 || top >= window.innerHeight;
    anchor.current = { element, top: offscreen ? (window.innerHeight - height) / 2 : top };
    setActive(next);
  }

  useLayoutEffect(() => {
    if (!anchor.current) return;
    const { element, top } = anchor.current;
    anchor.current = null;
    const delta = element.getBoundingClientRect().top - Math.max(0, top);
    if (Math.abs(delta) >= 1) window.scrollBy({ top: delta, behavior: "instant" });
  }, [active]);

  return [active, select] as const;
}
