export const themeKey = "infiniview-theme";
export function applyTheme() {
  const root = document.documentElement;
  root.dataset.theme =
    root.dataset.preference === "system"
      ? matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : root.dataset.preference;
}
export const bootScript = `(() => {
 let p;
 try { p = localStorage.getItem("${themeKey}") } catch {}
 document.documentElement.dataset.preference = p === "dark" || p === "light" ? p : "system";
 (${applyTheme.toString()})();
})();`;
