"use client";

import { useEffect } from "react";

// HEIM-VIEWS-F2 (UXR-387, design system §5 v151: closing an opened detail returns focus to the item it came from):
// «Dienst schliessen» links to the shift's own box (`#heim-box-<date>-<shift>`); Next scrolls it into view but leaves
// focus where it was. Mounted only while no shift is open, so it runs once after the close: when the URL hash names a
// box of the week (its link) or a card of the day (its «Dienst öffnen» link), that link takes focus without a second
// scroll. Any other hash is ignored. Display only: no data, no action.
export function BoxFocus({ prefix }: { prefix: string }) {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id.startsWith(prefix)) return;
    const box = document.getElementById(id);
    if (!box) return;
    const target = box instanceof HTMLAnchorElement ? box : box.querySelector<HTMLAnchorElement>("a[href]");
    target?.focus({ preventScroll: true });
  }, [prefix]);
  return null;
}
