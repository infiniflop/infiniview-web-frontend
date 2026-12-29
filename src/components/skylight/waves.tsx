"use client";

import { useEffect, useRef } from "react";

export function Waves() {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sky = art.current!;
    const hero = sky.parentElement!;
    const layers = sky.querySelectorAll("span");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let x = 0, y = 0, frame = 0, visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sky.toggleAttribute("data-offscreen", !visible);
      if (visible) queue();
    });
    observer.observe(sky);
    function update() {
      frame = 0;
      if (reduced.matches) return;
      const scroll = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      layers.forEach((layer, i) => {
        const depth = i === 2 ? 3 : 1;
        const lift = i === 2 ? 0 : scroll * 30;
        layer.style.transform = `translate3d(${x * depth * 7}px, ${y * depth * 3 + lift}px, 0)`;
      });
    }
    function queue() {
      if (visible && !frame && !reduced.matches) frame = requestAnimationFrame(update);
    }
    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      x = event.clientX / innerWidth * 2 - 1;
      y = event.clientY / innerHeight * 2 - 1;
      queue();
    }
    function reset() {
      x = y = 0;
      if (reduced.matches) layers.forEach((layer) => layer.style.removeProperty("transform"));
      else queue();
    }
    reset();
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", reset);
    window.addEventListener("scroll", queue, { passive: true });
    reduced.addEventListener("change", reset);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      window.removeEventListener("scroll", queue);
      reduced.removeEventListener("change", reset);
    };
  }, []);

  return (
    <div className="art" ref={art} aria-hidden>
      <span />
      <span />
      <span />
    </div>
  );
}
