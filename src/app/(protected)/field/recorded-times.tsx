"use client";

import { computeVisitTimes, formatMinutes, type VisitEvent } from "@/features/field/time";

// F2: the recorded travel, care and pause minutes of one visit card on /field («Erfasste Zeit»), display only.
export default function RecordedTimes({ events }: { events: ReadonlyArray<VisitEvent>; renderedAt?: number }) {
  if (events.length === 0) return null;
  const times = computeVisitTimes(events);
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
