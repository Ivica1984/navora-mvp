"use client";

import { useEffect, useRef, useState } from "react";
import NotLoaded from "@/components/feedback/NotLoaded";
import HintsUnavailableNotice from "@/components/visits/HintsUnavailableNotice";
import { BACK_FOCUS_AT, answersTap, fieldNoticeLines, triedAgainLine, type FieldMissing, type ReadAgainTap } from "@/features/field/not-loaded";
import { FOCUS_TARGET_CLASS, focusInView } from "@/lib/ui/focus-target";
import { useRenderMarker } from "@/lib/ui/write-guard";

/**
 * FIELD-DEGRADE-1b (ADR-272): the one box of /field for everything that could not be read. Always mounted, so it knows that
 * she tapped «Erneut laden». FIELD-DEGRADE-1-F1 (ADR-279):
 * - UXR-485: the line «erneut versucht» stands only in the read that answered her tap, on the day of the tap, and only for
 *   what was missing at her tap; a later carried read or another day shows no such line.
 * - UXR-484 (replaces the focus of UXR-482): everything back after her tap: the focus goes to the first link under «Zu
 *   erledigen», otherwise to her first visit; if she has scrolled since her tap the page does not move. A focus she has
 *   moved herself is never taken.
 * - UXR-486: the hint list alone keeps its notice of PERF1 and gets the same line and button behaviour.
 * - UXR-483: in the long box «Erneut laden» stands above the lines.
 */
const SCROLL_KEYS = new Set(["PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);

export default function FieldNotLoaded({ missing, day }: { missing: readonly FieldMissing[]; day: string }) {
  const marker = useRenderMarker();
  const [tapped, setTapped] = useState<ReadAgainTap | null>(null);
  // UXR-484: she scrolled herself after her tap (wheel, touch or a scroll key); the page then does not move. Input events,
  // not `scrollY`: the box that goes away above her shifts `scrollY` by itself (scroll anchoring).
  const herScroll = useRef(false);
  // The first read after her tap is its answer; it is kept so that later reads are not taken for it.
  const answering = tapped !== null && tapped.answer === undefined && marker !== undefined && marker !== tapped.marker;
  const tap = answering ? { ...tapped, answer: marker } : tapped;
  const back = answersTap(tap, marker, day) && missing.length === 0;

  useEffect(() => {
    if (!answering) return;
    const timer = setTimeout(() => setTapped((s) => (s && s.answer === undefined ? { ...s, answer: marker } : s)));
    return () => clearTimeout(timer);
  }, [answering, marker]);

  useEffect(() => {
    if (!tapped) return;
    const mark = () => { herScroll.current = true; };
    const key = (e: KeyboardEvent) => { if (SCROLL_KEYS.has(e.key)) mark(); };
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchmove", mark);
      window.removeEventListener("keydown", key);
    };
  }, [tapped]);

  useEffect(() => {
    if (!back) return;
    const timer = setTimeout(() => setTapped(null));
    if (document.activeElement === null || document.activeElement === document.body) {
      const target = BACK_FOCUS_AT.map((s) => document.querySelector<HTMLElement>(s)).find((e) => e !== null) ?? null;
      if (target && !target.matches("a, button, summary, [tabindex]")) {
        target.tabIndex = -1;
        target.classList.add(...FOCUS_TARGET_CLASS.split(" "));
      }
      if (herScroll.current) target?.focus({ preventScroll: true });
      else focusInView(target);
    }
    return () => clearTimeout(timer);
  }, [back]);

  if (missing.length === 0) return null;
  const line = triedAgainLine(tap, marker, day, missing);
  const onTap = () => {
    herScroll.current = false;
    setTapped({ marker, missing, day });
  };
  if (missing.length === 1 && missing[0] === "visitAlerts") return <HintsUnavailableNotice onTap={onTap} line={line} />;
  return (
    <div className="mb-4">
      <NotLoaded testId="field-not-loaded" buttonFirst onTap={onTap} lines={[...fieldNoticeLines(missing), ...(line ? [line] : [])]} />
    </div>
  );
}
