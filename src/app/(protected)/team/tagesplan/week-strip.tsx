"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { proposeWeek } from "@/features/planning/day-plan-commands";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { weekRunLine, type WeekStrip as WeekStripModel } from "@/features/planning/week-strip";

const button = "min-h-11 rounded-lg px-3 text-sm font-semibold disabled:opacity-60";

function dayHref(teamId: string, date: string): string {
  return `/team/tagesplan?${new URLSearchParams({ team: teamId, datum: date }).toString()}`;
}

/**
 * TEAM-AUTOPLAN-1 R6: the coming week of the team at a glance (390 px first, one row per day, no horizontal scroll).
 * One state line without a person; per day the open and «ohne Vorschlag» lines, else «nichts zu entscheiden» (only
 * when a run of today proposed the week), «alles entschieden» (decided lines, no current run; finding R6-1) or
 * «kein Vorschlag». A day opens its list below. R5 «Woche jetzt vorschlagen»
 * for a member when the team and the agent are on (the database decides again and refuses with a reason).
 */
export default function WeekStrip({
  teamId,
  strip,
  failed,
  selectedDate,
  canPropose,
}: {
  teamId: string;
  strip: WeekStripModel | null;
  failed: boolean;
  selectedDate: string | null;
  canPropose: boolean;
}) {
  const router = useRouter();
  const hydrated = useHydrated(); // F3-R2 (TEAM-1-F3): a tap before hydration would be lost silently
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function proposeNow() {
    setPending(true);
    setMessage(null);
    setError(null);
    const result = await proposeWeek({ teamId, idempotencyKey: crypto.randomUUID() });
    setPending(false);
    if (result.ok) {
      // AUT-335: a duplicate key names no counts («0 Zeilen» would be wrong); the reloaded state line tells.
      if (!result.duplicate) setMessage(weekRunLine(result));
    } else {
      setError(result.error);
    }
    // AUT-335: also after `too_soon` the page reloads, so the state line shows the run a colleague just made.
    router.refresh();
  }

  return (
    <section aria-label="Diese Woche" data-testid="week-strip" className="grid gap-2 rounded-2xl bg-white p-3 text-sm shadow-sm">
      <h2 className="text-lg font-bold">Nächste 7 Tage</h2>
      {failed || !strip ? (
        <p data-testid="week-strip-error" className="text-secondary">
          Die Wochenübersicht konnte nicht geladen werden. Einzelne Tage kannst du unten wählen.
        </p>
      ) : (
        <>
          <p data-testid="week-strip-state" className={strip.current ? "" : "font-semibold"}>
            {strip.stateLine}
          </p>
          {strip.days.length > 0 && (
            <ol aria-label="Tage der nächsten Woche" className="grid gap-1">
              {strip.days.map((d) => (
                <li key={d.date}>
                  <Link
                    href={dayHref(teamId, d.date)}
                    aria-current={d.date === selectedDate ? "date" : undefined}
                    data-testid="week-strip-day"
                    data-date={d.date}
                    className={`flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 ${
                      d.date === selectedDate ? "border-emerald-900 bg-emerald-50" : "border-stone-200"
                    }`}
                  >
                    <span className="font-semibold">{d.label}</span>
                    <span data-testid="week-strip-day-text" className={`min-w-0 text-right ${d.attention ? "font-semibold" : "text-secondary"}`}>
                      {d.text}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {canPropose && (
        <button
          type="button"
          data-testid="week-propose"
          disabled={pending || !hydrated}
          onClick={proposeNow}
          className={`${button} border border-stone-400 bg-white`}
        >
          {pending ? "Woche wird vorgeschlagen …" : "Woche jetzt vorschlagen"}
        </button>
      )}
      <div role="status" aria-live="polite" data-testid="week-propose-status">
        {message && <p className="rounded border border-stone-300 bg-stone-50 p-2">{message}</p>}
      </div>
      {error && (
        <p role="alert" data-testid="week-propose-error" className="rounded border border-rose-300 bg-white p-2 font-semibold text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
}
