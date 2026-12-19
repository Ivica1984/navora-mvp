// HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): a rule of the home in its own words beside
// the existing form. This module only reads and words what `institution_rule_notes` returns; whether a note acts is
// decided by the database (`effective`, computed against the snapshot at read time). Nothing here reads the note text
// for planning: the planner, the draft, verifyDraft and «übernehmen» read only the structured tables.
// Fixed, checkable rules; text → form = test substitute (empty form, no parser); no AI.
import { GRADE_LABEL, gradeLabel, withMessage, type Plan } from "./rules";

export const NOTE_MAX = 500;
export const NOTE_STATUSES = ["draft", "confirmed", "not_mappable"] as const;
export type NoteStatus = (typeof NOTE_STATUSES)[number];
export type NoteTarget = "staffing_rule" | "staff_wish";

export type StaffingValues = {
  station_id: string; shift_type_id: string; required_total: number; required_grade: string | null; required_grade_count: number;
};
export type WishValues = { staff_id: string; weekday: number; kind: "work" | "off"; shift_type_id: string | null };

export type RuleNote = {
  id: string;
  body: string;
  status: NoteStatus;
  station_id: string | null;
  shift_type_id: string | null;
  target: NoteTarget | null;
  confirmed_values: StaffingValues | WishValues | null;
  current_rule: { required_total: number; required_grade: string | null; required_grade_count: number } | null;
  effective: boolean;
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);

/**
 * The answer of `institution_rule_notes`, checked field by field. A note with an unknown status or target is dropped,
 * never shown as acting. `effective` is true only when the database says so AND the note is a well-formed confirmed
 * note (fail closed: a malformed answer can only hide «wirksam», never invent it).
 */
export function parseRuleNotes(data: unknown): RuleNote[] | null {
  if (!isObj(data) || data.result !== "ok" || !Array.isArray(data.notes)) return null;
  const out: RuleNote[] = [];
  for (const n of data.notes) {
    if (!isObj(n)) continue;
    const id = str(n.id);
    const body = str(n.body);
    const status = str(n.status);
    if (!id || body === null || !NOTE_STATUSES.includes(status as NoteStatus)) continue;
    const target = n.target === "staffing_rule" || n.target === "staff_wish" ? n.target : null;
    const values = parseValues(target, n.confirmed_values);
    const confirmed = status === "confirmed" && target !== null && values !== null;
    if (status === "confirmed" && !confirmed) continue;
    const cur = isObj(n.current_rule) && int(n.current_rule.required_total) !== null
      ? { required_total: int(n.current_rule.required_total) as number, required_grade: str(n.current_rule.required_grade),
          required_grade_count: int(n.current_rule.required_grade_count) ?? 0 }
      : null;
    out.push({
      id, body, status: status as NoteStatus, station_id: str(n.station_id), shift_type_id: str(n.shift_type_id),
      target: confirmed ? target : null, confirmed_values: confirmed ? values : null, current_rule: cur,
      effective: confirmed && n.effective === true,
    });
  }
  return out;
}

function parseValues(target: NoteTarget | null, v: unknown): StaffingValues | WishValues | null {
  if (!isObj(v)) return null;
  if (target === "staffing_rule") {
    const station = str(v.station_id), shift = str(v.shift_type_id), total = int(v.required_total);
    if (!station || !shift || total === null) return null;
    return { station_id: station, shift_type_id: shift, required_total: total, required_grade: str(v.required_grade),
             required_grade_count: int(v.required_grade_count) ?? 0 };
  }
  if (target === "staff_wish") {
    const staff = str(v.staff_id), day = int(v.weekday);
    if (!staff || day === null || (v.kind !== "work" && v.kind !== "off")) return null;
    return { staff_id: staff, weekday: day, kind: v.kind, shift_type_id: str(v.shift_type_id) };
  }
  return null;
}

export const notMappable = (notes: ReadonlyArray<RuleNote>): RuleNote[] => notes.filter((n) => n.status === "not_mappable");
export const drafts = (notes: ReadonlyArray<RuleNote>): RuleNote[] => notes.filter((n) => n.status === "draft");
export const confirmedNotes = (notes: ReadonlyArray<RuleNote>): RuleNote[] => notes.filter((n) => n.status === "confirmed");

export const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"] as const;
export const weekdayLabel = (d: number): string => WEEKDAYS[d - 1] ?? `Tag ${d}`;

/** Fixed wording (`uxa` to confirm; the two sentences in «» are from the brief). */
export const NOTE_TEXT = {
  noAi: "Keine KI. Formular selbst ausfüllen.",
  privacy: "Keine Gesundheitsangaben. Namen nur, wenn nötig.",
  notConsidered: "Der Plan beachtet diese Punkte nicht.",
  notMappable: "nicht als Regel abbildbar",
  onlyForm: "Wirksam für den Plan ist nur die bestätigte Formularregel. Der Text bleibt daneben als Quelle.",
  deleteKeepsRule: "Löschen entfernt nur die Notiz. Eine bestätigte Regel bleibt, wie sie ist.",
  // CGR-305 (a): a staffing rule has no weekday or date; the form says so before and after the confirmation.
  everyDay: "Eine Mindestbesetzung gilt an jedem Tag (Montag bis Sonntag). Der Plan beachtet nur diese Felder, nichts anderes aus dem Text, auch keine Wochentage oder Daten.",
  onlyFields: "Der Plan beachtet nur diese Werte, nichts anderes aus dem Text.",
  lowerTitle: "Das senkt die Mindestbesetzung an jedem Tag.",
  lowerStays: "Nichts ist gespeichert. Die Notiz bleibt Entwurf, bis Sie das Senken bestätigen.",
  // HD-3c-0-S1 (CGR-309): the same box for the plain staffing-rule form.
  ruleLowerStays: "Nichts ist gespeichert, bis Sie das Senken bestätigen.",
} as const;

type Names = Pick<Plan, "stations" | "shift_types" | "staff">;
const stationName = (p: Names, id: string | null) => p.stations.find((s) => s.id === id)?.name ?? "Station gelöscht";
const shiftName = (p: Names, id: string | null) => p.shift_types.find((t) => t.id === id)?.label ?? "Dienstart gelöscht";
const staffName = (p: Names, id: string | null) => p.staff.find((s) => s.id === id)?.display_name ?? "Person gelöscht";

function ruleText(v: { required_total: number; required_grade: string | null; required_grade_count: number }): string {
  const n = `${v.required_total} ${v.required_total === 1 ? "Person" : "Personen"}`;
  return v.required_grade && v.required_grade_count > 0 ? `${n}, davon mindestens ${v.required_grade_count} ${gradeLabel(v.required_grade)}` : n;
}

/** Where a note belongs (optional station and shift type of the note, or its confirmed rule). */
export function noteScope(p: Names, n: Pick<RuleNote, "station_id" | "shift_type_id">): string | null {
  const parts = [n.station_id ? stationName(p, n.station_id) : null, n.shift_type_id ? shiftName(p, n.shift_type_id) : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/**
 * The state line of a confirmed note. «wirksam» only when the database says the current rule equals the snapshot;
 * otherwise it names what acts now, so a rule that no longer acts is never shown as acting (`cra`, brief Gates).
 */
export function confirmedText(p: Names, n: RuleNote): { effective: boolean; text: string } {
  const v = n.confirmed_values;
  if (n.target === "staffing_rule" && v && "required_total" in v) {
    const where = `${stationName(p, v.station_id)} · ${shiftName(p, v.shift_type_id)}`;
    if (n.effective) {
      return { effective: true, text: `Wirksam als Mindestbesetzung an jedem Tag: ${where}: ${ruleText(v)}. ${NOTE_TEXT.onlyFields}` };
    }
    const now = n.current_rule ? `Aktuell gilt: ${ruleText(n.current_rule)}.` : "Aktuell gilt keine Vorgabe.";
    return { effective: false, text: `Nicht mehr wie bestätigt wirksam (${where}: bestätigt ${ruleText(v)}). ${now}` };
  }
  if (n.target === "staff_wish" && v && "weekday" in v) {
    const what = v.kind === "off" ? "frei" : `Dienst ${shiftName(p, v.shift_type_id)}`;
    const wish = `${staffName(p, v.staff_id)}, ${weekdayLabel(v.weekday)}: ${what}`;
    return n.effective
      ? { effective: true, text: `Wirksam als Wunsch: ${wish}. Ein Wunsch ordnet nur, er bricht keine Pflichtregel.` }
      : { effective: false, text: `Nicht mehr wie bestätigt wirksam (Wunsch ${wish}). Der Wunsch ist nicht mehr gesetzt.` };
  }
  return { effective: false, text: "Nicht wirksam." };
}

/** The grade options of the form (the database refuses every other value). */
export const NOTE_GRADES = Object.keys(GRADE_LABEL);

// --- CGR-305 (b): a confirmation that would lower the cell's minimum comes back as `would_lower` and writes nothing. The
// URL then carries only the note id and the entered values (no name, no text); the page shows «bisher → neu» with the
// current rule read from the plan at render time, and a second button sends `confirmLower`. The database decides again.
export type LowerRequest = { note: string; station: string; shift: string; total: number; grade: string | null; count: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SMALL = /^(?:[0-9]|[1-4][0-9]|50)$/;

/** The return path after `would_lower` (or `stale`): message code plus the request (whole numbers 0-50, known grade or «-»). */
export function withLowerRequest(back: string, r: LowerRequest, code: "note_would_lower" | "note_lower_stale" = "note_would_lower"): string {
  const extra = new URLSearchParams({
    senken: r.note, senken_station: r.station, senken_dienst: r.shift,
    senken_wert: `${r.total}.${r.grade ?? "-"}.${r.count}`,
  });
  return `${withMessage(back, code)}&${extra.toString()}`;
}

// HD-3c-0-S1 (CGR-309): the plain staffing-rule form asks before it lowers, with the same «bisher → neu» box.
export type RuleLowerRequest = Omit<LowerRequest, "note">;
export function withRuleLowerRequest(back: string, r: RuleLowerRequest, code: "rule_would_lower" | "rule_lower_stale"): string {
  const extra = new URLSearchParams({
    regel_station: r.station, regel_dienst: r.shift, regel_wert: `${r.total}.${r.grade ?? "-"}.${r.count}`,
  });
  return `${withMessage(back, code)}&${extra.toString()}`;
}
export function parseRuleLowerRequest(get: (k: string) => string | undefined): RuleLowerRequest | null {
  if (get("meldung") !== "rule_would_lower" && get("meldung") !== "rule_lower_stale") return null;
  const station = get("regel_station"), shift = get("regel_dienst");
  const parts = (get("regel_wert") ?? "").split(".");
  if (!station || !shift || !UUID.test(station) || !UUID.test(shift) || parts.length !== 3) return null;
  const [t, g, c] = parts;
  if (!SMALL.test(t) || !SMALL.test(c) || (g !== "-" && !(g in GRADE_LABEL))) return null;
  return { station, shift, total: Number(t), grade: g === "-" ? null : g, count: Number(c) };
}

/**
 * HD-3c-0-S1 (CGR-308 (b)): the value a box or form showed, as the database compares it (`p_expected_previous`);
 * null when the cell had no rule. Sent as one hidden field and read back fail-closed.
 */
export function shownRuleValue(cell: RuleValues | null): string {
  return cell && cell.required_total !== null
    ? `${cell.required_total}.${cell.required_grade ?? "-"}.${cell.required_grade_count}`
    : "none";
}
export function parseShownRule(v: string | null): { ok: true; value: RuleValues | null } | { ok: false } {
  if (v === "none") return { ok: true, value: null };
  const parts = (v ?? "").split(".");
  if (parts.length !== 3) return { ok: false };
  const [t, g, c] = parts;
  if (!SMALL.test(t) || !SMALL.test(c) || (g !== "-" && !(g in GRADE_LABEL))) return { ok: false };
  return { ok: true, value: { required_total: Number(t), required_grade: g === "-" ? null : g, required_grade_count: Number(c) } };
}

/** Reads the request back from the URL; anything malformed gives null (no box, nothing preset). */
export function parseLowerRequest(get: (k: string) => string | undefined): LowerRequest | null {
  // HD-3c-0-S1: also after `stale` (the box is shown again with the rule the plan holds now).
  if (get("meldung") !== "note_would_lower" && get("meldung") !== "note_lower_stale") return null;
  const note = get("senken"), station = get("senken_station"), shift = get("senken_dienst");
  const parts = (get("senken_wert") ?? "").split(".");
  if (!note || !station || !shift || !UUID.test(note) || !UUID.test(station) || !UUID.test(shift) || parts.length !== 3) return null;
  const [t, g, c] = parts;
  if (!SMALL.test(t) || !SMALL.test(c) || (g !== "-" && !(g in GRADE_LABEL))) return null;
  return { note, station, shift, total: Number(t), grade: g === "-" ? null : g, count: Number(c) };
}

type RuleValues = { required_total: number | null; required_grade: string | null; required_grade_count: number };

/** «Station · Dienst: bisher … → neu …», with the rule the plan holds now (or «keine Vorgabe»). */
export function lowerText(p: Names, r: Omit<LowerRequest, "note">, current: RuleValues | null): string {
  const before = current && current.required_total !== null
    ? ruleText({ required_total: current.required_total, required_grade: current.required_grade, required_grade_count: current.required_grade_count })
    : "keine Vorgabe";
  const after = ruleText({ required_total: r.total, required_grade: r.grade, required_grade_count: r.count });
  return `${stationName(p, r.station)} · ${shiftName(p, r.shift)}: bisher ${before} → neu ${after}.`;
}
