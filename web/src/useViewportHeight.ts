import { useEffect } from "react";

/** Fields that bring up the on-screen keyboard. */
function isTextField(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;
  return !["button", "checkbox", "radio", "range", "submit", "reset", "file", "color"].includes(
    element.type,
  );
}

/**
 * Publishes the *visible* viewport as `--app-vh` (height) and `--app-vt`
 * (its offset from the top of the layout viewport), and marks the document
 * with `typing` while a text field has focus.
 *
 * On iOS the on-screen keyboard overlays the page without changing `100dvh`,
 * so a bottom-anchored control — a dialog's buttons, a reply box, the tab bar —
 * ends up underneath it and cannot be reached. visualViewport reports the area
 * actually left over, which is what the app should size itself to. iOS also
 * pans that area down to reveal the focused field, so the app has to follow the
 * offset too or its top slides out of view.
 *
 * Shrinking the app does not move its scrolled content, though: a reply box
 * near the bottom of an article is then left below the new, shorter pane. So
 * once the viewport settles the focused field is scrolled back into view
 * ourselves.
 *
 * While the page is zoomed the visual viewport is smaller in CSS pixels for a
 * reason that has nothing to do with the keyboard; sizing the app to it then
 * shrinks the whole shell. Those updates are skipped.
 */
export function useViewportHeight(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    const html = document.documentElement;
    let frame = 0;
    let settleTimer = 0;

    const revealFocused = () => {
      const focused = document.activeElement;
      if (!isTextField(focused)) return;
      // After the new height has laid out.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        focused.scrollIntoView({ block: "center", inline: "nearest" });
      });
    };

    const apply = () => {
      if (viewport && viewport.scale > 1.01) return;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport ? Math.max(0, viewport.offsetTop) : 0;
      html.style.setProperty("--app-vh", `${height}px`);
      html.style.setProperty("--app-vt", `${top}px`);
    };

    const onResize = () => {
      apply();
      revealFocused();
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isTextField(event.target as Element)) return;
      html.classList.add("typing");
      // The keyboard animates in over ~300ms and the resize events that come
      // with it are not guaranteed, so check again once it has finished.
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        apply();
        revealFocused();
      }, 350);
    };

    const onFocusOut = () => {
      // Moving straight from one field to another fires focusout then focusin;
      // wait a tick so the bars don't flash in between.
      setTimeout(() => {
        if (!isTextField(document.activeElement)) html.classList.remove("typing");
      }, 0);
    };

    apply();
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);

    const target: EventTarget = viewport ?? window;
    target.addEventListener("resize", onResize);
    // Scrolling the visual viewport happens when the keyboard pans the page.
    viewport?.addEventListener("scroll", apply);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      target.removeEventListener("resize", onResize);
      viewport?.removeEventListener("scroll", apply);
      html.classList.remove("typing");
    };
  }, []);
}
