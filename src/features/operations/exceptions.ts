// OPS1 exception center — pure helpers (ADR-002). Exceptions themselves are derived in the
// database (public.operations_exceptions, migration 0019); this only formats and groups them.

import { RESPONSIBLE_ABSENT_NOTE } from "@/features/lifecycle/rules";
import { TAKE_ENDED } from "@/features/signals/rules";

export type ExceptionLike = {
  priority: string;
  since: string;
  taken: boolean;
  taken_by_me: boolean;
  /** ADM1: display name of whoever took it over (null without a profile). */
  owner_name?: string | null;
  /** CSR1 / CGR-06: false for safety exceptions (P1 or escalating to P1); they close only with their cause. */
  closable?: boolean | null;
};

export const PRIORITY_LABEL: Record<string, string> = {
  P1: "Sicherheit",
  P2: "Kontinuität",
  P3: "Administration",
};

/**
 * "seit 3 h", "seit 2 T", "in 5 h" (an uncovered visit lies in the future). OPS-AGE-HYDRATE: `now` has no default, so a
 * render cannot read the device clock by accident; a client component passes the server's render instant until hydration
 * (`src/lib/ui/use-render-instant.ts`).
 */
export function formatAge(sinceIso: string, now: number): string {
  const minutes = Math.round((now - Date.parse(sinceIso)) / 60_000);
  const future = minutes < 0;
  const m = Math.abs(minutes);
  const text = m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} T`;
  return future ? `in ${text}` : `seit ${text}`;
}

export function countByPriority(items: ExceptionLike[]): Record<"P1" | "P2" | "P3", number> {
  const counts = { P1: 0, P2: 0, P3: 0 };
  for (const item of items) {
    if (item.priority === "P1" || item.priority === "P2" || item.priority === "P3") counts[item.priority] += 1;
  }
  return counts;
}

/** Who handles it: nobody, me, or a colleague. */
export function handlerLabel(item: ExceptionLike): string {
  if (!item.taken) return "offen – niemand übernommen";
  if (item.taken_by_me) return "von dir übernommen";
  return item.owner_name ? `von ${item.owner_name} übernommen` : "von Operations übernommen";
}

/**
 * CSR1 / CGR-06: whether a person may close it. Only an explicit `true` from the database allows it, so a
 * missing value never offers a close for a safety exception.
 */
export function canClose(item: Pick<ExceptionLike, "closable">): boolean {
  return item.closable === true;
}

// Shown where the database says closable = false: safety exceptions (CSR1 / CGR-06, 0039) and uncovered visits
// (CSR1 / CGR-22, 0044, provisional until D-28), open report corrections (CSR1 / CGR-30, 0047, provisional until D-28).
export const CLOSES_WITH_CAUSE =
  "Kein Schliessen von Hand: schliesst automatisch, sobald die Ursache behoben ist (z. B. jemand zuständig, Einsatz begonnen oder abgesagt, Ergebnis erfasst, Ereignis abgeschlossen, Berichtskorrektur abgeschlossen).";

// CSR1 / CGR-25 (0045, provisional until D-31): an interrupted visit closes only with a follow-up decision.
export const CLOSES_WITH_FOLLOWUP =
  "Kein Schliessen von Hand: schliesst, sobald das Team oder Operations über die noch fällige Pflege entschieden hat (Folgeeinsatz geplant, nicht mehr nötig oder anderer Grund mit Notiz).";

export type Comment = { text: string; at: string; mine: boolean };

export function parseComments(raw: unknown): Comment[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (c): c is Comment => !!c && typeof c === "object" && typeof (c as Comment).text === "string" && typeof (c as Comment).at === "string",
  );
}

// CSR1 / CGR-32 (migration 0053): flags on an overdue visit, computed in the database from the absence (never
// stored). Fixed labels only; NAVORA stores no reason for an absence, so none can be shown.
export const ALERT_FLAG_LABEL: Record<string, string> = {
  responsible_absent: "Zuständige Person abwesend gemeldet",
  // CSR1 / CGR-34 (migration 0054): stored on the cancellation of a flagged past visit, shown on a late team cancellation.
  not_done_responsible_absent: RESPONSIBLE_ABSENT_NOTE,
  // LEAVE1-C4 (migration 0080): the take of a person whose access has ended; the item reads as untaken, no name.
  take_access_ended: TAKE_ENDED,
};

/** Labels for the known flags of one alert, each once, in the order given; unknown flags are not shown. */
export function alertFlagLabels(flags: readonly string[] | null | undefined): string[] {
  const out: string[] = [];
  for (const f of flags ?? []) {
    const label = ALERT_FLAG_LABEL[f];
    if (label && !out.includes(label)) out.push(label);
  }
  return out;
}
