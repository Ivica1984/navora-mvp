import type { Locator, Page } from "@playwright/test";

// Layout measurements for texts beside a badge (TEAM-WIDTH-390-F1).

/** How far the page is wider than the screen, in px (0 or less: no sideways scroll). */
export const sideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** The lines an element's text really takes on the screen, for example ["Anna", "Muster"]. */
export const shownLines = (target: Locator) => target.evaluate((element) => {
  const lines: string[] = [];
  let top: number | null = null;
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < (node.textContent ?? "").length; i++) {
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      if (top === null || Math.abs(rect.top - top) > 4) {
        lines.push("");
        top = rect.top;
      }
      lines[lines.length - 1] += node.textContent![i];
    }
  }
  return lines.map((line) => line.trim()).filter(Boolean);
});

/** How far the right edge of `inner` lies past the right edge of `outer`, in px (0 or less: inside). */
export async function past(inner: Locator, outer: Locator): Promise<number> {
  const [a, b] = [await inner.boundingBox(), await outer.boundingBox()];
  if (!a || !b) throw new Error("text-fit: an element has no box");
  return Math.round(a.x + a.width - (b.x + b.width));
}

/** Elements whose right edge lies past the screen, innermost first, so a red run names the cause; empty: nothing sticks out. */
export const stickingOut = (page: Page) => page.evaluate(() => {
  if (document.documentElement.scrollWidth <= window.innerWidth) return [];
  const wide = [...document.body.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5);
  return wide.filter((el) => !wide.some((other) => other !== el && el.contains(other))).slice(0, 8)
    .map((el) => `${Math.round(el.getBoundingClientRect().right - window.innerWidth)} px: <${el.tagName.toLowerCase()}> ${(el.textContent ?? "").trim().slice(0, 60)}`);
});
