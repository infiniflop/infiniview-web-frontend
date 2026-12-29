import { useEffect } from "react";

// A shorter answer or tab can put the current scroll offset past the end of
// the document. Keep only the visible extent, releasing it as we scroll up.
export function useViewportFloor() {
  useEffect(() => {
    const body = document.body;
    function release() {
      body.style.removeProperty("min-height");
    }
    function trim() {
      const floor = parseFloat(body.style.minHeight);
      if (floor > scrollY + innerHeight) {
        if (scrollY === 0) release();
        else body.style.minHeight = `${scrollY + innerHeight}px`;
      }
    }
    window.addEventListener("scroll", trim, { passive: true });
    window.addEventListener("resize", release);
    return () => {
      window.removeEventListener("scroll", trim);
      window.removeEventListener("resize", release);
      release();
    };
  }, []);

  return () => {
    if (scrollY > 0) document.body.style.minHeight = `${scrollY + innerHeight}px`;
  };
}
