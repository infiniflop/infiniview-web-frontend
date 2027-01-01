import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

function inView(element: Element) {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.top < window.innerHeight && box.bottom > 0;
}

let stopGlide: (() => void) | undefined;

// Native smooth scrolling doesn't expose duration or reliable interruption.
export function glideTo(target: HTMLElement) {
  stopGlide?.();
  const top = scrollY;
  const header = document.querySelector("header");
  const offset = header && ["sticky", "fixed"].includes(getComputedStyle(header).position)
    ? header.offsetHeight : 0;
  const end = target.id === "main" && target.matches(".pricing") ? 0 : Math.max(0, Math.min(top + target.getBoundingClientRect().top - offset,
    document.documentElement.scrollHeight - innerHeight));
  if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  const distance = end - top;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || Math.abs(distance) < 2) {
    window.scrollTo({ top: end, behavior: "instant" });
    return;
  }

  const duration = Math.min(800, 350 + Math.abs(distance) / 9);
  const start = performance.now();
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };
  let frame = requestAnimationFrame(step);
  function stop() {
    controller.abort();
    cancelAnimationFrame(frame);
    stopGlide = undefined;
  }
  stopGlide = stop;
  for (const name of ["wheel", "touchstart", "pointerdown", "keydown", "popstate", "resize"]) {
    window.addEventListener(name, stop, options);
  }
  motion.addEventListener("change", stop, options);
  function step(now: number) {
    const t = Math.max(0, Math.min(1, (now - start) / duration));
    window.scrollTo({ top: top + distance * t * t * (3 - 2 * t), behavior: "instant" });
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  }
}

export function followFragment(hash: string) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  if (hash !== location.hash) history.pushState(null, "", hash);
  glideTo(target);
}

// Back restores the viewport, but it can leave focus in the form or replay
// link destination. Keep the browser's scroll and resume Tab at the source.
export function useFragmentFocus(pathname: string) {
  useEffect(() => {
    function navigate(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link || link.target || link.hasAttribute("download") || !document.getElementById(link.hash.slice(1))) return;
      event.preventDefault();
      followFragment(link.hash);
    }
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
      const source = sources.get(location.hash);
      if (source && source.hash === new URL(event.oldURL).hash) {
        // Exiting the replay dialog replaces its link with the inline one.
        const trigger = source.trigger.isConnected
          ? source.trigger
          : Array.from(document.links).find((link) => link.hash === source.hash);
        // The fullscreen link was visible when activated even if its inline
        // counterpart is just below the restored viewport on a short screen.
        if (trigger && (source.expanded || trigger.closest(".marketing-nav") || inView(trigger))) {
          trigger.focus({ preventScroll: true });
          return;
        }
      }
      if (document.activeElement && (document.activeElement.closest(".marketing-nav") || !inView(document.activeElement))) {
        document.getElementById(location.hash.slice(1))?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("click", navigate);
    document.addEventListener("click", remember, true);
    window.addEventListener("hashchange", restore);
    return () => {
      stopGlide?.();
      document.removeEventListener("click", navigate);
      document.removeEventListener("click", remember, true);
      window.removeEventListener("hashchange", restore);
    };
  }, [pathname]);
}

// CSS lays out the server render. Match the keyboard order to the visible order
// after hydration, including when a breakpoint changes with the page open.
export function useMedia(query: string, onChange?: () => void) {
  const media = useMemo(() => {
    if (typeof window === "undefined") return null;
    return window.matchMedia(query);
  }, [query]);
  const subscribe = useCallback(
    (notify: () => void) => {
      function changed() {
        onChange?.();
        notify();
      }
      media?.addEventListener("change", changed);
      return () => media?.removeEventListener("change", changed);
    },
    [media, onChange],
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
