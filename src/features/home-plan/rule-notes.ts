// HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): a rule of the home in its own words beside
// the existing form. This module only reads and words what `institution_rule_notes` returns; whether a note acts is
// decided by the database (`effective`, computed against the snapshot at read time). Nothing here reads the note text
// for planning: the planner, the draft, verifyDraft and «übernehmen» read only the structured tables.
// Fixed, checkable rules; text → form = test substitute (empty form, no parser); no AI.
import { GRADE_LABEL, gradeLabel, type Plan } from "./rules";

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
    if (n.effective) return { effective: true, text: `Wirksam als Mindestbesetzung: ${where}: ${ruleText(v)}.` };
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
