"use client";

import { computeVisitTimes, formatMinutes, type VisitEvent } from "@/features/field/time";
import { useRenderInstant } from "@/lib/ui/use-render-instant";

// F2: the recorded travel, care and pause minutes of one visit card on /field («Erfasste Zeit»), display only.
// UX1-20 from /field (ci 48045319881): a running visit counts up to "now". The server HTML and the hydration pass count
// to the instant the server rendered at (`renderedAt`), so the text matches and React keeps the server HTML; after
// hydration the card counts to the device clock, on the unchanged path (`computeVisitTimes` default), as before.
export default function RecordedTimes({ events, renderedAt }: { events: ReadonlyArray<VisitEvent>; renderedAt?: number }) {
  const now = useRenderInstant(renderedAt);
  if (events.length === 0) return null;
  const times = now === undefined ? computeVisitTimes(events) : computeVisitTimes(events, new Date(now));
  return (
    <section aria-label="Erfasste Zeit" className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-2 text-center text-sm">
      <TimeCell label="Anfahrt" value={formatMinutes(times.travelMinutes)} />
      <TimeCell label="Pflege" value={formatMinutes(times.careMinutes)} />
      <TimeCell label="Pause" value={formatMinutes(times.pauseMinutes)} />
      {times.inconsistent && (
        <p className="col-span-3 text-xs font-semibold text-amber-800">
          Zeitfolge unstimmig – bitte im Team prüfen.
        </p>
      )}
    </section>
  );
}

function TimeCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-bold tabular-nums">{value}</p>
      <p className="text-xs text-secondary">{label}</p>
    </div>
  );
}
