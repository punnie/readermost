import { useEffect } from "react";

/**
 * Publishes the *visible* viewport as `--app-vh` (height) and `--app-vt`
 * (its offset from the top of the layout viewport).
 *
 * On iOS the on-screen keyboard overlays the page without changing `100dvh`,
 * so a bottom-anchored control — a dialog's buttons, a reply box, the tab bar —
 * ends up underneath it and cannot be reached. visualViewport reports the area
 * actually left over, which is what the app should size itself to. iOS also
 * pans that area down to reveal the focused field, so the app has to follow the
 * offset too or its top slides out of view.
 *
 * While the page is zoomed the visual viewport is smaller in CSS pixels for a
 * reason that has nothing to do with the keyboard; sizing the app to it then
 * shrinks the whole shell. Those updates are skipped.
 */
export function useViewportHeight(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement.style;

    const apply = () => {
      if (viewport && viewport.scale > 1.01) return;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport ? Math.max(0, viewport.offsetTop) : 0;
      root.setProperty("--app-vh", `${height}px`);
      root.setProperty("--app-vt", `${top}px`);
    };

    apply();

    if (!viewport) {
      window.addEventListener("resize", apply);
      return () => window.removeEventListener("resize", apply);
    }

    viewport.addEventListener("resize", apply);
    // Scrolling the visual viewport happens when the keyboard pans the page.
    viewport.addEventListener("scroll", apply);
    return () => {
      viewport.removeEventListener("resize", apply);
      viewport.removeEventListener("scroll", apply);
    };
  }, []);
}
