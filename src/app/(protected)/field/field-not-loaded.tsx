"use client";

import { useEffect, useState } from "react";
import NotLoaded from "@/components/feedback/NotLoaded";
import HintsUnavailableNotice from "@/components/visits/HintsUnavailableNotice";
import { APPEARS_AT, fieldNoticeLines, triedAgainText, type FieldMissing } from "@/features/field/not-loaded";
import { FOCUS_TARGET_CLASS, focusInView } from "@/lib/ui/focus-target";
import { useRenderMarker } from "@/lib/ui/write-guard";

/**
 * FIELD-DEGRADE-1b (ADR-272): the one box of /field for everything that could not be read. Always mounted, so it knows that
 * she tapped «Erneut laden» (UXR-482): still missing after the page was read again: the box says so, with the time;
 * everything there: the focus goes to the first part that appeared. A focus she has moved herself is never taken.
 * The hint list alone keeps its notice of PERF1.
 */
export default function FieldNotLoaded({ missing }: { missing: readonly FieldMissing[] }) {
  const marker = useRenderMarker();
  const [tapped, setTapped] = useState<{ marker: number | undefined; missing: readonly FieldMissing[] } | null>(null);
  const readAgain = tapped !== null && tapped.marker !== marker;
  const back = readAgain && missing.length === 0;

  useEffect(() => {
    if (!back || !tapped) return;
    const timer = setTimeout(() => setTapped(null));
    if (document.activeElement === null || document.activeElement === document.body) {
      const selector = [...tapped.missing.map((m) => APPEARS_AT[m]), "main h2"].find((s) => s !== null && document.querySelector(s) !== null);
      const target = selector ? document.querySelector<HTMLElement>(selector) : null;
      if (target && !target.matches("a, button, summary, [tabindex]")) {
        target.tabIndex = -1;
        target.classList.add(...FOCUS_TARGET_CLASS.split(" "));
      }
      focusInView(target);
    }
    return () => clearTimeout(timer);
  }, [back, tapped]);

  if (missing.length === 0) return null;
  if (!tapped && missing.length === 1 && missing[0] === "visitAlerts") return <HintsUnavailableNotice />;
  return (
    <div className="mb-4">
      <NotLoaded testId="field-not-loaded" buttonFirst onTap={() => setTapped({ marker, missing })}
        lines={[...fieldNoticeLines(missing), ...(readAgain && marker !== undefined ? [triedAgainText(marker)] : [])]} />
    </div>
  );
}
