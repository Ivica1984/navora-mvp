// HD-3b (brief docs/agents/briefs/HD-3b.md scope (1), (2), (4), (9)): the pure parts of the stored proposal in /heim.
// No database call here (the server actions in commands.ts and the page call the functions); unit-tested on their own.
//
//   * `computeProposal`: the greedy draft of the plan, then `proposeDraft` (class guard against greedy, scope (5));
//   * `parseStoredProposal`: the read-back of `institution_draft_proposal`, checked fail-closed (an unknown solver,
//     reason or row shape is no proposal, never a guess);
//   * `handChoices`: for each proposed row and each open place, the persons the one rule source (`planState().blockFor`)
//     allows there. A convenience only: the database stays the judge of every hard rule at «übernehmen»;
//   * `editedRows`: the rows to send, read from the form against the STORED proposal (the hidden fields never carry the
//     proposal rows, so «übernommen» always compares with what the database recorded);
//   * `diffCounts` / `handChangeText`: the difference counts the database returned, as one line (no name, no person).
// Fixed, checkable rules plus mathematical optimization; no AI. Synthetic data only.
import { buildDraft, describeDraft, planState, rowOrder, type DraftGap, type DraftInput, type DraftResult, type DraftRow } from "./draft";
import { proposeDraft, type ProposeOutcome, type ProposeReason, type ProposeSolver } from "./propose";
import { missingGradeByShiftClass } from "./score";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SOLVERS: ReadonlyArray<ProposeSolver> = ["optimizer", "repair", "greedy"];
const REASONS: ReadonlyArray<ProposeReason> = [
  "improved", "no_improvement", "work_limit", "time_limit", "violation", "error", "base_invalid", "class_worse",
];
const CLASS_KEYS = ["early", "late", "night", "split", "none"];

export type ComputedProposal =
  | { result: "pensum_reference_missing" }
  | { result: "ok"; outcome: ProposeOutcome; ms: number };

/** The proposal of one period, computed once (the POST). `now` is injectable for the duration only. */
export function computeProposal(input: DraftInput, now: () => number = () => performance.now()): ComputedProposal {
  const started = now();
  const g = buildDraft(input);
  if (g.result !== "ok") return { result: g.result };
  const outcome = proposeDraft(input, g.rows);
  return { result: "ok", outcome, ms: Math.max(1, Math.round(now() - started)) };
}

export type StoredProposal = {
  id: string;
  from: string;
  to: string;
  solver: ProposeSolver;
  reason: ProposeReason;
  class_held: boolean;
  applied: boolean;
  diff: DiffCounts | null;
  /** Measured once when the proposal was computed (the POST), on the server that computed it. */
  compute_ms: number;
  /** A newer proposal of the same home and week (review 7267669143 (3)): this one can no longer be taken over. */
  newer_proposal_id: string | null;
  /** HD-3b-F1 (UXR-339): when the proposal was made (migration 0198); null from a database without 0198. */
  created_at: string | null;
  /** HD-3b-F-MONAT (migration 0199): first day of the newer, overlapping proposal; null when none or before 0199. */
  newer_from: string | null;
  rows: DraftRow[];
};

export type DiffCounts = {
  kept: number;
  changed: number;
  removed: number;
  added: number;
  refused_unchanged: number;
  refused_hand: number;
};

const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

/** The difference counts of `institution_apply_proposal` (or of the stored proposal); null when malformed or absent. */
export function diffCounts(v: unknown): DiffCounts | null {
  if (typeof v !== "object" || v === null) return null;
  const d = v as Record<string, unknown>;
  const keys: Array<keyof DiffCounts> = ["kept", "changed", "removed", "added", "refused_unchanged", "refused_hand"];
  if (!keys.every((k) => whole(d[k]))) return null;
  return Object.fromEntries(keys.map((k) => [k, d[k] as number])) as DiffCounts;
}

const isRow = (r: unknown): r is DraftRow => {
  if (typeof r !== "object" || r === null) return false;
  const x = r as Record<string, unknown>;
  if (Object.keys(x).length !== 4) return false;
  return typeof x.date === "string" && DATE.test(x.date) && typeof x.station_id === "string" && UUID.test(x.station_id)
    && typeof x.shift_type_id === "string" && UUID.test(x.shift_type_id) && typeof x.staff_id === "string" && UUID.test(x.staff_id);
};

/** The read-back of `institution_draft_proposal` (fail closed: anything unexpected is no proposal). */
export function parseStoredProposal(data: unknown): StoredProposal | null {
  if (typeof data !== "object" || data === null) return null;
  const r = data as Record<string, unknown>;
  if (r.result !== "ok" || typeof r.proposal_id !== "string" || !UUID.test(r.proposal_id)) return null;
  if (typeof r.from !== "string" || !DATE.test(r.from) || typeof r.to !== "string" || !DATE.test(r.to)) return null;
  if (!SOLVERS.includes(r.solver as ProposeSolver) || !REASONS.includes(r.reason as ProposeReason)) return null;
  if (typeof r.class_held !== "boolean" || typeof r.applied !== "boolean" || !Array.isArray(r.rows) || !r.rows.every(isRow)) return null;
  if (!whole(r.compute_ms)) return null;
  // Present on every answer of migration 0195: null, or the id of the newer proposal (anything else is no proposal).
  if (!(r.newer_proposal_id === null || (typeof r.newer_proposal_id === "string" && UUID.test(r.newer_proposal_id)))) return null;
  // HD-3b-F1 (migration 0198): absent on a database before 0198 (null: the screen then names no time); present, it must
  // be a time, or the answer is no proposal (fail closed).
  if (r.created_at !== undefined && (typeof r.created_at !== "string" || Number.isNaN(Date.parse(r.created_at)))) return null;
  // HD-3b-F-MONAT (migration 0199): absent before 0199; present, null or an ISO date (anything else: no proposal).
  if (r.newer_from !== undefined && !(r.newer_from === null || (typeof r.newer_from === "string" && DATE.test(r.newer_from)))) return null;
  return {
    id: r.proposal_id, from: r.from, to: r.to, solver: r.solver as ProposeSolver, reason: r.reason as ProposeReason,
    class_held: r.class_held, applied: r.applied, diff: r.diff == null ? null : diffCounts(r.diff), compute_ms: r.compute_ms,
    newer_proposal_id: r.newer_proposal_id as string | null,
    created_at: typeof r.created_at === "string" ? r.created_at : null,
    newer_from: typeof r.newer_from === "string" ? r.newer_from : null,
    rows: (r.rows as DraftRow[]).map((x) => ({ date: x.date, station_id: x.station_id, shift_type_id: x.shift_type_id, staff_id: x.staff_id })),
  };
}

/** The arguments of `institution_record_draft_proposal` for one computed proposal (counts only; four-key rows). */
export function recordArgs(institutionId: string, proposalId: string, input: DraftInput, o: ProposeOutcome, ms: number) {
  const classes: Record<string, number> = {};
  for (const [k, v] of Object.entries(o.class_missing)) if (CLASS_KEYS.includes(k)) classes[k] = v;
  return {
    p_institution_id: institutionId, p_proposal_id: proposalId, p_from: input.from, p_to: input.to,
    p_solver: o.solver, p_reason: o.reason, p_class_held: o.class_held,
    p_rows: [...o.rows].sort(rowOrder).map((r) => ({ date: r.date, station_id: r.station_id, shift_type_id: r.shift_type_id, staff_id: r.staff_id })),
    p_class_missing: classes,
    p_compute_ms: Math.min(600_000, Math.max(0, Math.round(ms))),
  };
}

/** The code of the `draft.proposed` log event: solver, reason and the guard flag; no person (AUT-270, AUT-271). */
export function proposedCode(o: Pick<ProposeOutcome, "solver" | "reason" | "class_held">): string {
  return `${o.solver}:${o.reason}${o.class_held ? ":held" : ""}`;
}

/** One open place of the proposal that the lead may fill by hand («Person eintragen»). */
export type OpenPlace = {
  key: string; date: string; station_id: string; shift_type_id: string;
  /** Set when only the required grade is missing (the total is met): only that grade may fill it (else `cell_full`). */
  grade: string | null;
};
const cellKey = (c: { date: string; station_id: string; shift_type_id: string }) => `${c.date}|${c.station_id}|${c.shift_type_id}`;

/** The open places of a described proposal: one per missing place of an unfilled cell (no place for an external order). */
export function openPlaces(gaps: ReadonlyArray<DraftGap>): OpenPlace[] {
  const out: OpenPlace[] = [];
  for (const g of gaps) {
    if (g.kind !== "unfilled") continue;
    const n = Math.max(g.missing_total, g.missing_grade);
    const gradeOnly = g.missing_total === 0 ? g.grade : null;
    for (let i = 0; i < n; i++) {
      out.push({ key: `${cellKey(g)}|${i}`, date: g.date, station_id: g.station_id, shift_type_id: g.shift_type_id, grade: gradeOnly });
    }
  }
  return out;
}

/**
 * For each proposed row (index) and each open place (key): the ids of the persons the rule source allows there, in id
 * order. A row's own person is always first. Convenience only; the database re-checks every row.
 */
export function handChoices(input: DraftInput, rows: ReadonlyArray<DraftRow>, places: ReadonlyArray<OpenPlace>): {
  rows: string[][];
  places: Map<string, string[]>;
} {
  const inCell = (c: OpenPlace | DraftRow, except: number) =>
    new Set(rows.filter((r, j) => j !== except && cellKey(r) === cellKey(c)).map((r) => r.staff_id));
  const allowed = (st: ReturnType<typeof planState>, c: OpenPlace | DraftRow, taken: Set<string>, grade: string | null = null) => {
    const t = st.types.get(c.shift_type_id);
    if (!t) return [];
    const out: string[] = [];
    for (const p of st.persons.values()) {
      if (!p.active || taken.has(p.id) || (grade !== null && p.grade !== grade)) continue;
      if (st.blockFor(p, c.date, t) === null) out.push(p.id);
    }
    return out;
  };
  const rowLists = rows.map((r, i) => {
    const st = planState(input, rows.filter((_, j) => j !== i));
    const list = allowed(st, r, inCell(r, i)).filter((id) => id !== r.staff_id);
    return [r.staff_id, ...list];
  });
  const all = planState(input, rows);
  const placeLists = new Map<string, string[]>();
  for (const p of places) placeLists.set(p.key, allowed(all, p, inCell(p, -1), p.grade));
  return { rows: rowLists, places: placeLists };
}

export type EditedRows = { ok: true; rows: DraftRow[] } | { ok: false; error: "input_not_valid" | "duplicate_row" | "nothing_to_apply" };

/**
 * The rows to send. `field(name)` reads the form: `r<i>` is the person of proposed row i ("" = removed; absent = kept),
 * `p<k>` / `pc<k>` the person and the cell of open place k ("" = stays open). The proposal rows come from the stored
 * proposal, never from the form.
 */
export function editedRows(stored: ReadonlyArray<DraftRow>, field: (name: string) => string | null, maxPlaces = 400): EditedRows {
  const out: DraftRow[] = [];
  for (let i = 0; i < stored.length; i++) {
    const v = field(`r${i}`);
    if (v === null) out.push({ ...stored[i] });
    else if (v === "") continue;
    else if (UUID.test(v)) out.push({ ...stored[i], staff_id: v.toLowerCase() });
    else return { ok: false, error: "input_not_valid" };
  }
  for (let k = 0; k < maxPlaces; k++) {
    const cell = field(`pc${k}`);
    if (cell === null) break;
    const v = field(`p${k}`);
    if (v === null || v === "") continue;
    const [date, station, type] = cell.split("|");
    if (!DATE.test(date ?? "") || !UUID.test(station ?? "") || !UUID.test(type ?? "") || !UUID.test(v)) {
      return { ok: false, error: "input_not_valid" };
    }
    out.push({ date, station_id: station.toLowerCase(), shift_type_id: type.toLowerCase(), staff_id: v.toLowerCase() });
  }
  const keys = new Set(out.map((r) => `${r.staff_id}|${r.date}|${r.shift_type_id}`));
  if (keys.size !== out.length) return { ok: false, error: "duplicate_row" };
  if (out.length === 0) return { ok: false, error: "nothing_to_apply" };
  return { ok: true, rows: out.sort(rowOrder) };
}

/** Rows changed by hand (changed + removed + added), the number the screen names after «übernehmen». */
export const handChanged = (d: DiffCounts): number => d.changed + d.removed + d.added;

/**
 * The lines for the screen after «übernehmen» (counts only). UXR-337: the hand changes stay a neutral line; refusals by
 * the database are their own line (`refused`, null without a refusal), because a refused row is a place that is now open
 * and needs the lead next. UXR-342: «bleibt offen» for one row.
 */
export function handChangeParts(d: DiffCounts, reasons: ReadonlyArray<string> | null = null): { hand: string; refused: string | null } {
  const n = handChanged(d);
  const rows = (k: number) => `${k} ${k === 1 ? "Zeile" : "Zeilen"}`;
  const hand = n === 0 ? "Keine Zeile von Hand geändert." : `${rows(n)} von Hand geändert.`;
  const k = d.refused_unchanged + d.refused_hand;
  if (k === 0) return { hand, refused: null };
  // HD-TXT-F4 (CGR-313, corrected by CGR-317): «offen» for every refusal except `cell_full`, the only one whose place is
  // already staffed. A cell with an external order (`cell_has_order`, state prepared or sent) is NOT covered and counts
  // as open; its row names the order. When the reason of every refused row is known, the line counts the open ones;
  // without the reasons (the run could not be read) the former wording stays: it may over-report, never under-report.
  if (reasons === null || reasons.length !== k) return { hand, refused: `${rows(k)} vom System abgelehnt (${k === 1 ? "bleibt" : "bleiben"} offen).` };
  const open = reasons.filter((r) => !COVERED_REFUSALS.has(r)).length;
  const tail = open === k ? ` (${k === 1 ? "bleibt" : "bleiben"} offen)`
    : open === 0 ? ` (${k === 1 ? "Platz ist" : "Plätze sind"} schon besetzt)`
    : `, davon ${open} offen`;
  return { hand, refused: `${rows(k)} vom System abgelehnt${tail}.` };
}

/**
 * CGR-313/CGR-317: refusals whose place is already staffed (database codes of institution_apply_draft). Only `cell_full`:
 * an external order in state prepared or sent does not staff the place (`cell_has_order` is never counted as covered).
 */
const COVERED_REFUSALS: ReadonlySet<string> = new Set(["cell_full"]);

/**
 * CGR-313/CGR-317: the short reason after a refused row's day and shift. `cell_has_order` names the external order
 * without claiming cover (wording proposed by `cra` CGR-317 (1); the week shows the order as E or A).
 */
export function refusedRowReason(reason: string): string {
  if (reason === "cell_full") return "schon besetzt";
  if (reason === "cell_has_order") return "externer Auftrag vorbereitet oder versandt, siehe Woche";
  return "bleibt offen";
}

/** Both parts as one line (log and older callers). */
export function handChangeText(d: DiffCounts): string {
  const p = handChangeParts(d);
  return p.refused === null ? p.hand : `${p.hand} ${p.refused}`;
}

/** The one line when the class guard kept back a plan (scope (5)): no class weight, no clinical label. */
// UXR-338 (b): the reference is the simple plan of the same input, not an earlier proposal the lead has never seen.
export const CLASS_HELD_TEXT =
  "Die App hat einen anderen Plan nicht angeboten: Er hätte in einer Schichtklasse (Früh, Spät, Nacht oder geteilt) "
  + "mehr Plätze ohne die verlangte Stufe offen gelassen als der einfache Plan.";

/** The stored proposal described as the screen shows it (gaps and wishes of exactly the stored rows). */
export function describeStored(input: DraftInput, stored: StoredProposal): DraftResult {
  return describeDraft(input, stored.rows);
}

// ---------------------------------------------------------------------------------------------------------------------
// HD-3b-F1 CGR-301 / AUT-275: a hand change can take the required grade out of a cell that still needs it. The database
// accepts that today when the total is not met (pgTAP 197 §3; whether it should refuse is a Clinical Owner question,
// D-27). The screen therefore (b) marks, in each select, the persons without the grade the cell still needs, and (a)
// after «übernehmen» names per shift class how many more places are without the required grade than in the proposal.
// Counts only, no weight between classes, no person in the line. Fixed, checkable rule; no AI.

const CLASS_ORDER = ["early", "late", "night", "split", "none"] as const;
const CLASS_NAME: Record<string, string> = { early: "Früh", late: "Spät", night: "Nacht", split: "Geteilt", none: "Ohne Klasse" };

/**
 * For each row (index): the grade its cell still needs from this row, or null. «Still needs» = with this row's person
 * taken out, the cell has fewer persons of the required grade than its rule asks (the other rows of the proposal,
 * the stored assignments of that grade and a covered external order of that grade count).
 */
export function rowGradeNeeds(input: DraftInput, rows: ReadonlyArray<DraftRow>): Array<string | null> {
  const cell = new Map(input.cells.map((c) => [cellKey(c), c]));
  const grade = new Map(input.staff.map((p) => [p.id, p.grade]));
  return rows.map((r, i) => {
    const c = cell.get(cellKey(r));
    if (!c || c.required_total === null || !c.required_grade) return null;
    const ext = c.order?.cover_state === "covered" && c.order?.grade === c.required_grade ? 1 : 0;
    const others = rows.filter((x, j) => j !== i && cellKey(x) === cellKey(r) && grade.get(x.staff_id) === c.required_grade).length;
    return c.required_grade_count - c.grade_present - ext - others > 0 ? c.required_grade : null;
  });
}

/** For each open place (key): the grade its cell still needs, or null (the gap counts of the described proposal). */
export function placeGradeNeeds(gaps: ReadonlyArray<DraftGap>, places: ReadonlyArray<OpenPlace>): Map<string, string | null> {
  const needs = new Map<string, string | null>();
  for (const g of gaps) if (g.kind === "unfilled") needs.set(cellKey(g), g.missing_grade > 0 ? g.grade : null);
  return new Map(places.map((p) => [p.key, p.grade ?? needs.get(cellKey(p)) ?? null]));
}

/** The mark of an option whose person lacks the grade the cell still needs (wording: `uxa`, `cra` in the gate). */
export const WITHOUT_GRADE_MARK = "ohne verlangte Stufe";
export function withoutGrade(need: string | null, personGrade: string | null | undefined): boolean {
  return need !== null && personGrade !== need;
}

/**
 * CGR-301 (a): per shift class, how many more places are without the required grade in the applied rows than in the
 * stored proposal (only classes that got worse; empty when none). `applied` = the sent rows the database did not refuse.
 */
export function gradeDelta(input: DraftInput, proposed: ReadonlyArray<DraftRow>, applied: ReadonlyArray<DraftRow>): Record<string, number> {
  const before = missingGradeByShiftClass(input, proposed);
  const after = missingGradeByShiftClass(input, applied);
  const out: Record<string, number> = {};
  for (const k of CLASS_ORDER) {
    const d = (after[k] ?? 0) - (before[k] ?? 0);
    if (d > 0) out[k] = d;
  }
  return out;
}

/** The sent rows minus the rows the database refused (same four keys, case-insensitive ids). */
export function appliedRows(sent: ReadonlyArray<DraftRow>, refused: unknown): DraftRow[] {
  const key = (r: { date?: unknown; station_id?: unknown; shift_type_id?: unknown; staff_id?: unknown }) =>
    `${String(r.date)}|${String(r.station_id).toLowerCase()}|${String(r.shift_type_id).toLowerCase()}|${String(r.staff_id).toLowerCase()}`;
  const out = new Set(Array.isArray(refused) ? refused.filter((x) => typeof x === "object" && x !== null).map((x) => key(x as Record<string, unknown>)) : []);
  return sent.filter((r) => !out.has(key(r)));
}

/** The line of CGR-301 (a), e.g. «Nach Ihren Änderungen sind mehr Plätze ohne verlangte Stufe als im Vorschlag: Nacht 1. …»; null when no class got worse. */
export function gradeDeltaText(delta: Readonly<Record<string, number>>): string | null {
  const parts = CLASS_ORDER.filter((k) => (delta[k] ?? 0) > 0)
    .map((k) => `${CLASS_NAME[k]} ${delta[k]}`);
  if (parts.length === 0) return null;
  // HD-TXT-F4 (UXR-366): the qualifier first, then the list; (UXR-365) the next step, true because every such place is
  // a cell the week view shows as «… fehlt» (cellStatusText).
  return `Nach Ihren Änderungen sind mehr Plätze ohne verlangte Stufe als im Vorschlag: ${parts.join(", ")}. Die Dienste sind in der Woche markiert.`;
}

/** HD-TXT-F4 (CGR-314 (1), AUT-291): the neutral line when the input could not be read before the write (no count). */
export const GRADE_UNCHECKED_TEXT = "Stufe nach Ihren Änderungen nicht geprüft.";

/**
 * UXR-339: «Vorgeschlagen am Di 1.12., 01:40» (Europe/Zurich) from the stored `created_at`; null when the time is absent
 * or not readable (the line is then left out, never guessed).
 */
export function proposedAtText(iso: string | null): string | null {
  if (iso === null) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const parts = new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich", weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(t));
  const v = (k: string) => parts.find((p) => p.type === k)?.value ?? "";
  return `Vorgeschlagen am ${v("weekday").replace(/\.$/, "")} ${v("day")}.${v("month")}., ${v("hour")}:${v("minute")}`;
}

/** HD-3b-F-MONAT: the counts of one day in the day group («3 Dienste · 1 Lücke»; a zero part is left out). */
export function dayCounts(rows: number, gaps: number): string {
  const parts: string[] = [];
  if (rows > 0) parts.push(`${rows} ${rows === 1 ? "Dienst" : "Dienste"}`);
  if (gaps > 0) parts.push(`${gaps} ${gaps === 1 ? "Lücke" : "Lücken"}`);
  return parts.length > 0 ? parts.join(" · ") : "nichts vorzuschlagen";
}
