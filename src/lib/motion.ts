/** Rolagem suave, menos para quem pede menos movimento. */
export function softScroll(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}
