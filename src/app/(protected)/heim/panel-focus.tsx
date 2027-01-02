"use client";

import { useEffect } from "react";

// HEIM-VIEWS UXR-380 (#2124): opening a shift (a box of the week, «Dienst öffnen» of the day, or a write that returns
// to it) is a page load; on the phone the panel is rendered below the list. This brings the panel into view and moves
// focus to its heading, so a person sees the change and a screen reader announces it. Below `lg` (1024 px) the panel
// goes to the top of the viewport (the page's scroll padding keeps it clear of the sticky header and the tab bar); from
// `lg` on it stands beside the table and is only scrolled if it is not already in view. Display only: no data, no action.
// The page mounts this with a new `key` on each server render, so a write that returns to the same URL runs it again.
export function PanelFocus({ targetId, headingId }: { targetId: string; headingId: string }) {
  useEffect(() => {
    const panel = document.getElementById(targetId);
    if (!panel) return;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    panel.scrollIntoView({ block: wide ? "nearest" : "start" });
    document.getElementById(headingId)?.focus({ preventScroll: true });
  }, [targetId, headingId]);
  return null;
}
