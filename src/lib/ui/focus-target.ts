// F1-FOCUS-ROW (brief docs/agents/briefs/FIELD-57014.md; contract `eng` on #2432, approved by `po` 2026-12-10 12:39).
// Shared look and move for a programmatic focus target (an element with `tabIndex={-1}` that receives focus after an act).
// Fixed screen behaviour; no rule, no AI.

/**
 * UXR-431: the one focus look of a programmatic focus target (the `/team` take-sentence look): no browser outline, an
 * emerald ring when focus is visible. Applied in F1-FOCUS-ROW to the `/field` targets only (card heading, time-line row
 * label, `move-day-changed` notes); aligning `/team`, `/heim`, `/admin` and `/operations` is a follow-up item for `po`.
 */
export const FOCUS_TARGET_CLASS = "outline-none focus-visible:ring-2 focus-visible:ring-emerald-900";

/**
 * UXR-430: moves focus to `target` without the browser's own scroll jump, then scrolls it into view only if it lies
 * outside the viewport (`block: "nearest"`: the smallest move). A target already in view does not move the page.
 */
export function focusInView(target: HTMLElement | null): void {
  if (!target) return;
  target.focus({ preventScroll: true });
  const rect = target.getBoundingClientRect();
  const height = window.innerHeight || document.documentElement.clientHeight;
  const width = window.innerWidth || document.documentElement.clientWidth;
  const outside = rect.top < 0 || rect.bottom > height || rect.left < 0 || rect.right > width;
  if (outside) target.scrollIntoView({ block: "nearest" });
}
