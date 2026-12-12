/**
 * TEAM-AUTOPLAN-1 R6 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R6; `aia` AUT-335 reading rule): the screen model of
 * the week strip on /team/tagesplan. The database counts the lines per day (`team_week_plan`, migration 0214) and
 * records each run of the team (`team_plan_night_state`, 0212); this module only words what they return. It names no
 * person: the state line says when and by which trigger the week was proposed, never who pressed.
 *
 * Reading rule (AUT-335): a run is current when its first day is tomorrow (Zurich), i.e. it ran today. The newest
 * current run that proposed (`ok`) gives the state line; without one, the line names why last night's run did not
 * propose. A day with no current lines reads «nichts zu entscheiden» only when a current run proposed the week;
 * without a current run it reads «alles entschieden» when it has decided lines (finding R6-1), otherwise
 * «kein Vorschlag», so an empty day is never read as a decided one.
 * Wording: Engineering's texts, open for `uxa` at the gate window.
 */
import type { Database } from "@/lib/supabase/database.types";

type Fn = Database["public"]["Functions"];
export type WeekPlanRow = Fn["team_week_plan"]["Returns"][number];
export type NightStateRow = Fn["team_plan_night_state"]["Returns"][number];
/** R2 (CGR-144): a planned visit of the team whose responsible member overlaps another visit or her take (yes/no). */
export type OverlapRow = Fn["team_visit_overlaps"]["Returns"][number];

/** R2 (CGR-144, brief R2): the fact as the team reads it; the other visit is never named. */
export const OVERLAP_FACT = "überschneidet sich mit einem anderen Einsatz derselben Person";

export type WeekDay = {
  date: string;
  /** «Di 08.12.» */
  label: string;
  open: number;
  notFound: number;
  decided: number;
  /** R2: planned visits of the team that day whose responsible member overlaps another visit (a fact, no decision). */
  overlaps: number;
  /** The day's line: «2 offen · 1 ohne Vorschlag», «nichts zu entscheiden», «alles entschieden» or «kein Vorschlag», then the overlaps. */
  text: string;
  /** Something for the team to look at (an open or a «kein Vorschlag» line, or an overlap). */
  attention: boolean;
};

export type WeekStrip = {
  /** One line, no person: «Vorschlag von heute Nacht, 02:15» or «Heute Nacht nicht berechnet: …». */
  stateLine: string;
  /** A run of today proposed the week (the days may read «nichts zu entscheiden»). */
  current: boolean;
  days: WeekDay[];
};

const WEEKDAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"] as const;

/** ADR-249 (7), P4 of TEAM-AUTOPLAN-0: until QUAL1-20 the qualification check reads categories, not activities. */
export const QUAL1_CATEGORY_LABEL = "Qualifikation geprüft nach Kategorie, nicht nach Tätigkeit";

const NOT_COMPUTED: Readonly<Record<string, string>> = {
  team_off: "der Tagesvorschlag ist für euer Team ausgeschaltet",
  agent_off: "Vorschlag zurzeit nicht verfügbar",
  agent_stopped: "Vorschlag zurzeit nicht verfügbar",
  "failed:plan2": "der Einsatzplan eines Falls konnte nicht erstellt werden; die bisherigen Vorschläge bleiben",
  "failed:proposal": "technischer Fehler; die bisherigen Vorschläge bleiben",
};

export function addDays(isoDate: string, n: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const [, m, day] = isoDate.split("-");
  return `${WEEKDAY[d.getUTCDay()]} ${day}.${m}.`;
}

/** hh:mm in Zurich. */
export function zurichTime(iso: string): string {
  return new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    new Date(iso),
  );
}

function newer(a: NightStateRow | null, b: NightStateRow | null): NightStateRow | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b.finished_at) > Date.parse(a.finished_at) ? b : a;
}

/** The state line and whether a run of today proposed the week (AUT-335). */
export function weekState(runs: readonly NightStateRow[], today: string): { line: string; current: boolean } {
  const tomorrow = addDays(today, 1);
  const currentRuns = runs.filter((r) => r.first_day === tomorrow);
  const proposed = currentRuns.filter((r) => r.status === "ok").reduce<NightStateRow | null>((a, r) => newer(a, r), null);
  if (proposed) {
    const at = zurichTime(proposed.finished_at);
    return {
      // TEAM-AUTOPLAN-3 R6: a run right after an absence (trigger `absence`, 0220) names its trigger, never the person.
      line:
        proposed.trigger === "night" ? `Vorschlag von heute Nacht, ${at}`
        : proposed.trigger === "absence" ? `Vorschlag nach Abwesenheit, ${at}`
        : `Vorschlag von heute, ${at} (im Team angefordert)`,
      current: true,
    };
  }
  const night = currentRuns.find((r) => r.trigger === "night") ?? null;
  if (!night) return { line: "Heute Nacht nicht berechnet: kein Nachtlauf für euer Team erfasst", current: false };
  const key = night.status === "failed" ? `failed:${night.failed_step ?? "proposal"}` : night.status;
  return { line: `Heute Nacht nicht berechnet: ${NOT_COMPUTED[key] ?? NOT_COMPUTED["failed:proposal"]}`, current: false };
}

/**
 * `eng` review finding R6-1 (#2261 comment 7472470197): a day whose lines are all decided reads «alles entschieden»
 * even when no run of today proposed (night failed, stopped or off, no member run), so the team does not plan an
 * already confirmed day again by hand. «kein Vorschlag» stays for a day with no lines at all and no current run.
 */
function dayText(open: number, notFound: number, decided: number, overlaps: number, current: boolean): string {
  const parts: string[] = [];
  if (open > 0) parts.push(`${open} offen`);
  if (notFound > 0) parts.push(`${notFound} ohne Vorschlag`);
  if (parts.length === 0) parts.push(current ? "nichts zu entscheiden" : decided > 0 ? "alles entschieden" : "kein Vorschlag");
  if (overlaps > 0) parts.push(`${overlaps} ${overlaps === 1 ? "Überschneidung" : "Überschneidungen"}`);
  return parts.join(" · ");
}

/**
 * The seven days from tomorrow. A day the reader did not return (it returns every day for a member) reads as zero; an
 * empty reader result (no member of the team, or the read refused) gives no days at all.
 */
export function buildWeekStrip(
  week: readonly WeekPlanRow[],
  runs: readonly NightStateRow[],
  today: string,
  overlaps: readonly OverlapRow[] = [],
): WeekStrip {
  const { line, current } = weekState(runs, today);
  if (week.length === 0) return { stateLine: line, current, days: [] };
  const byDate = new Map(week.map((r) => [r.plan_date, r]));
  const overlapsByDate = new Map<string, number>();
  for (const o of overlaps) overlapsByDate.set(o.visit_date, (overlapsByDate.get(o.visit_date) ?? 0) + 1);
  const days: WeekDay[] = [];
  for (let i = 1; i <= 7; i++) {
    const date = addDays(today, i);
    const r = byDate.get(date);
    const open = r?.open_lines ?? 0;
    const notFound = r?.not_found ?? 0;
    const decided = r?.decided ?? 0;
    const ov = overlapsByDate.get(date) ?? 0;
    days.push({
      date,
      label: dayLabel(date),
      open,
      notFound,
      decided,
      overlaps: ov,
      text: dayText(open, notFound, decided, ov, current),
      attention: open + notFound + ov > 0,
    });
  }
  return { stateLine: line, current, days };
}

/** R2: the overlapping visits of one day, in time order (the reader orders them), for the day list. */
export function overlapsOn(overlaps: readonly OverlapRow[], date: string): OverlapRow[] {
  return overlaps.filter((o) => o.visit_date === date);
}

/**
 * After «Woche jetzt vorschlagen» (AUT-335, `eng` R5 review findings 1 and 2): `too_soon` and `duplicate` do not report
 * counts of this press; the page reloads and the state line shows the run that is there. Only `ok` names counts.
 */
export function weekRunLine(r: { lines: number; kept: number; notFound: number }): string {
  // `lines` counts every line written by this press, the «kein Vorschlag» lines included (plan3_propose).
  const changed = r.lines;
  let text = `${changed} ${changed === 1 ? "Zeile neu" : "Zeilen neu"}`;
  if (r.notFound > 0) text += ` (davon ${r.notFound} ohne Vorschlag)`;
  if (r.kept > 0) text += `, ${r.kept} unverändert`;
  return `Woche vorgeschlagen: ${text}.`;
}
