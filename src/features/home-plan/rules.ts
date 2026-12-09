// HD-1 / HD-2 (migration 0159): pure rules of the home's own staff plan (/heim). No Next or Supabase imports,
// unit-tested (tests/unit/hd1-home-plan.test.ts). The database decides every status (`institution_plan`); this module
// only orders and words it. Fixed rules, no AI.

export const HOME_PLAN_PATH = "/heim";

export type PlanView =
  | "uebersicht" | "tag" | "woche" | "monat" | "personal" | "einstellungen" | "auftrag" | "vorschlag" | "ersatz";
/**
 * HEIM-VIEWS (founder order 2026-12-02, design canvas proposal A): the four areas of /heim. «Stationen» is the station
 * view (day, week or month of one station); its own switch picks the period.
 */
export type PlanArea = "uebersicht" | "stationen" | "personal" | "einstellungen";
export const PLAN_AREAS: ReadonlyArray<{ key: PlanArea; label: string; view: PlanView }> = [
  { key: "uebersicht", label: "Übersicht", view: "uebersicht" },
  { key: "stationen", label: "Stationen", view: "woche" },
  { key: "personal", label: "Mitarbeitende", view: "personal" },
  { key: "einstellungen", label: "Einstellungen", view: "einstellungen" },
];
export const STATION_PERIODS: ReadonlyArray<{ key: "tag" | "woche" | "monat"; label: string }> = [
  { key: "tag", label: "Tag" },
  { key: "woche", label: "Woche" },
  { key: "monat", label: "Monat" },
];
/** The area a view belongs to (for the header navigation); the flows (proposal, replacement, order) sit under «Stationen». */
export function areaOf(view: PlanView): PlanArea {
  if (view === "uebersicht") return "uebersicht";
  if (view === "personal") return "personal";
  if (view === "einstellungen") return "einstellungen";
  return "stationen";
}
/** Kept for the views a URL may name (`ansicht=`). */
export const PLAN_VIEWS: ReadonlyArray<{ key: PlanView; label: string }> = [
  { key: "uebersicht", label: "Übersicht" },
  { key: "tag", label: "Tag" },
  { key: "woche", label: "Woche" },
  { key: "monat", label: "Monat" },
  { key: "personal", label: "Mitarbeitende" },
  { key: "einstellungen", label: "Einstellungen" },
];

// HEIM-ACL (founder 2026-12-02, migration 0202): `station_lead` and `staff` are bound to one station; the database
// returns them only that station (institution_plan) and refuses every write outside it.
export type InstitutionRole = "lead" | "planner" | "viewer" | "station_lead" | "staff";
export const STATION_ROLES = ["station_lead", "staff"] as const;
export type StationRole = (typeof STATION_ROLES)[number];
export type Station = { id: string; name: string };
// HD-3a: `shift_class` (0172), `pensum_pct` and `shift_model` (0171) as `institution_plan` returns them; optional so an
// older plan answer still reads.
// HD-3s (0182): a split shift has `shift_class` `split` and the two block fields (block 1 = starts_at..block1_ends_at,
// block 2 = block2_starts_at..ends_at); NULL for a shift with one block.
export type ShiftType = {
  id: string; code: string; label: string; starts_at: string; ends_at: string; shift_class?: string | null;
  block1_ends_at?: string | null; block2_starts_at?: string | null;
};
export type Staff = {
  id: string; display_name: string; grade: string; home_station_id: string | null; active: boolean;
  pensum_pct?: number | null; shift_model?: string | null;
};
export type Absence = { id: string; staff_id: string; starts_on: string; ends_on: string };
/**
 * One assigned person in a cell, as `institution_plan` returns it. `absent`: an absence day touches the shift (also the
 * night into an absence day, HD-1 R3). `inactive`: the person is no longer active; she stays listed but never counts as
 * present (HD-1 R1). The database decides both; this module only words them.
 */
export type AssignedPerson = {
  assignment_id: string;
  staff_id: string;
  display_name: string;
  grade: string;
  absent: boolean;
  inactive: boolean;
  /** HD-3a Q3 (migration 0173): the planning rules this shift breaks now (`private.institution_rule_breaches`). */
  rules?: PlanningRule[];
  /** HD-3a Q3: the rules a person confirmed by hand when the shift was saved (warning, not a block), or null. */
  override_rules?: PlanningRule[] | null;
  /**
   * HEIM-VIEWS-F2 (CGR-321, review R-1): how many rule codes this app does not know (a newer migration before the app
   * deploy, ADR-232 point 5) the shift breaks now without a confirmation by hand. Set by `withKnownRules` only when > 0,
   * so an unknown open breach still reads as «nicht bestätigt» (fail closed), never as confirmed or as no warning.
   */
  unknown_open?: number;
};
export type CellStatus = "ok" | "gap" | "no_rule";
/**
 * HD-2 (migration 0162): the active external order of a cell. `state` is the home's draft state; `cover_state` and
 * `cover_detail` are the order's cover as /order reads it (`private.order_client_state`, one source). Only
 * `cover_state === "covered"` fills a slot (`external_covered`); the database decides that, this module only words it.
 */
export type CellOrder = {
  gap_order_id: string;
  state: "prepared" | "sent";
  order_id: string | null;
  grade: string | null;
  grade_fixed: boolean;
  starts_at: string | null;
  cover_state: string | null;
  cover_detail: string | null;
  latest_cover_at: string | null;
};
export type PlanCell = {
  date: string;
  station_id: string;
  shift_type_id: string;
  required_total: number | null;
  required_grade: string | null;
  required_grade_count: number;
  example: boolean;
  assigned: AssignedPerson[];
  present: number;
  grade_present: number;
  missing: number;
  status: CellStatus;
  /** HD-2: persons of an external order that are confirmed and checked (G); 0 or 1. */
  external_covered?: number;
  /** HD-2: the active external order of this cell, or null. */
  order?: CellOrder | null;
};
export type Plan = {
  institution: {
    id: string;
    display_name: string;
    simulation: boolean;
    role: InstitutionRole;
    /** HEIM-ACL: the one station of a station lead or staff member; NULL (or absent) for the home-wide roles. */
    station_id?: string | null;
    /** HD-2: the home's postcode for its orders (set by the home), and whether this person may send orders. */
    order_postcode?: string | null;
    can_order?: boolean;
    /** HD-3a (0171, 0172): the home's planning limits; NULL = not entered. */
    min_rest_hours?: number | null;
    max_consecutive_days?: number | null;
    weekly_target_hours?: number | null;
    /** HD-3s S5 (0182): «Arbeitstage pro Woche», default 5; the daily target is a hint only. */
    work_days_per_week?: number | null;
    /** HD-3a-F3 (0189): «Abweichungsschwelle (Stunden)»; NULL = every deviation is shown. */
    monthly_target_deviation_hours?: number | null;
  };
  from: string;
  to: string;
  stations: Station[];
  shift_types: ShiftType[];
  staff: Staff[];
  absences: Absence[];
  cells: PlanCell[];
  /** HD-3a-F3 (0189): per person and calendar month of the range; absent in an older answer (T-1: database numbers). */
  month_targets?: MonthTarget[];
};
/** One `month_targets` entry of `institution_plan` (minutes; NULL where the database has no value). */
export type MonthTarget = {
  staff_id: string;
  month: string;
  target_minutes: number | null;
  planned_minutes: number;
  remaining_minutes: number | null;
  comparison_minutes: number | null;
  deviates: boolean | null;
};
/** The entry of one person for the month of `date` (the plan's own read), or null. */
export function monthTargetOf(plan: Pick<Plan, "month_targets">, staffId: string, date: string): MonthTarget | null {
  const month = `${date.slice(0, 7)}-01`;
  return (plan.month_targets ?? []).find((m) => m.staff_id === staffId && m.month === month) ?? null;
}

export const GRADE_LABEL: Record<string, string> = { ags_eba: "AGS", fage_efz: "FaGe", nurse_hf_fh: "HF" };
export const GRADE_CHOICES = [
  { value: "nurse_hf_fh", label: "HF" },
  { value: "fage_efz", label: "FaGe" },
  { value: "ags_eba", label: "AGS" },
] as const;

export const gradeLabel = (code: string | null): string => (code ? (GRADE_LABEL[code] ?? code) : "");

/**
 * HD-3a (FE-119, FE-120; migration 0171): the four neutral absence kinds. The database refuses every other value; there
 * is no sickness kind and no reason field (no health data). Fixed list, no AI.
 */
export const ABSENCE_KINDS = ["vacation", "training", "compensation", "absent"] as const;
export type AbsenceKind = (typeof ABSENCE_KINDS)[number];
const ABSENCE_KIND_LABEL: Record<AbsenceKind, string> = {
  vacation: "Ferien",
  training: "Weiterbildung",
  compensation: "Kompensation",
  absent: "Abwesend",
};
export const absenceKindLabel = (kind: AbsenceKind): string => ABSENCE_KIND_LABEL[kind];

export const canPlan = (role: InstitutionRole): boolean => role === "lead" || role === "planner";
export const canSettle = (role: InstitutionRole): boolean => role === "lead";
/**
 * HEIM-ACL: who may assign, unassign and record absences by hand. A station lead may, in her own station only (the
 * database checks the station again); the proposal, external orders, staff data and settings stay `canPlan`.
 */
export const canEditPlan = (role: InstitutionRole): boolean => canPlan(role) || role === "station_lead";
/** HEIM-ACL: a staff member reads her station's plan without colleagues' Pensum, targets and rule codes. */
export const isStaffRole = (role: InstitutionRole): boolean => role === "staff";
export const isStationRole = (role: InstitutionRole): boolean => (STATION_ROLES as ReadonlyArray<string>).includes(role);
const ROLE_LABEL: Record<InstitutionRole, string> = {
  lead: "Heimleitung",
  planner: "Planung",
  viewer: "Nur lesen",
  station_lead: "Stationsleitung",
  staff: "Mitarbeitende",
};
export const roleLabel = (role: InstitutionRole): string => ROLE_LABEL[role] ?? role;

/**
 * HEIM-ACL: the header line that always names what this person sees: her role and, for a station role, her one
 * station; the home-wide roles see «alle Stationen». NULL station for a station role cannot happen (table check); the
 * line then names no station rather than guessing one.
 */
export function scopeText(plan: Pick<Plan, "institution" | "stations">): string {
  const role = plan.institution.role;
  if (!isStationRole(role)) return `${roleLabel(role)} · alle Stationen`;
  const station = plan.stations.find((s) => s.id === plan.institution.station_id);
  return station ? `${roleLabel(role)} · Station ${station.name}` : roleLabel(role);
}

export type AccessMember = { user_id: string; email: string; role: StationRole; station_id: string; station_name: string };

/** Shown wherever the plan is edited: the database checks no working-time law (ArG), only absence and overlap. */
// HD-3a Q3: rest time, days in a row, Pensum and shift model are checked on every hand assignment (warning, not a
// block); the values are the home's, rest and days in a row are founder parameters not checked against the law.
export const WORKING_TIME_NOTE =
  "Beim Einteilen prüft Yunelora Schichtmodell, Ruhezeit, Arbeitstage in Folge und Pensum nach den Werten des Heims " +
  "(Arbeitszeitgesetz nicht abschliessend geprüft). Ein Verstoss ist eine Warnung; Abwesenheit und Doppelbelegung sind gesperrt.";

/**
 * HD-3a Q3: the planning rules a shift can break, in the database's fixed order. HD-3a-F3 (FE-135 option A, migration
 * 0189): `month_target_full` replaces `pensum_full` for a person with a monthly target in the shift's month (never both).
 * HD-PEN-HAND (ENG-PH1, migration 0190): `hours_unknown` when neither applies (no monthly target for the month and no
 * Pensum or no Wochensoll): the hours cannot be checked, a warning to confirm or cancel. Exactly one of the three.
 */
export const PLANNING_RULES = ["shift_model", "rest", "consecutive", "pensum_full", "month_target_full", "hours_unknown"] as const;
export type PlanningRule = (typeof PLANNING_RULES)[number];
const RULE_TEXT: Record<PlanningRule, string> = {
  shift_model: "Schichtmodell der Person passt nicht zu dieser Dienstart",
  rest: "Ruhezeit zu kurz",
  consecutive: "zu viele Arbeitstage in Folge",
  pensum_full: "über dem Pensum dieser Woche",
  month_target_full: "über dem Monatssoll dieses Monats",
  // HD-PEN-HAND-F1 UXR-317: the rule is a label only; which value is missing is said once, by `hoursUnknownNext` (the
  // reason in the warning box), so the stored-shift mark reads «Regel: Stunden nicht prüfbar» with one colon. Wording
  // placeholder until the `cra` gate.
  hours_unknown: "Stunden nicht prüfbar",
};
export const ruleText = (r: PlanningRule): string => RULE_TEXT[r];
export function isPlanningRule(v: unknown): v is PlanningRule {
  return typeof v === "string" && (PLANNING_RULES as ReadonlyArray<string>).includes(v);
}
/** A comma list from a form or URL to known rules only (unknown words are dropped, order as in the database). */
export function parseRules(v: unknown): PlanningRule[] {
  if (typeof v !== "string") return [];
  const words = new Set(v.split(","));
  return PLANNING_RULES.filter((r) => words.has(r));
}
/** HEIM-VIEWS-F2 (review R-1): the words for rule codes this app version does not know yet. */
export const UNKNOWN_RULE_TEXT = "Regel in dieser App-Version unbekannt";
/**
 * HEIM-VIEWS-F3 (CGR-324 (a), PO amendment 2026-12-03 15:39 criterion 6): the rules of an assigned person are readable
 * only as an array. `null`, a missing key or any other value is unreadable and counts as an open breach the app cannot
 * name (the F2 R-1 path, `UNKNOWN_RULE_TEXT`), never as «no rule» (fail closed). `rules: []` is readable: no rule.
 */
export function rulesReadable<T extends { rules?: unknown }>(a: T): a is T & { rules: PlanningRule[] } {
  return Array.isArray(a.rules);
}
/**
 * The warning line of a stored shift: the rules it breaks now; «bestätigt» when every one was confirmed by hand. A rule
 * this app does not know and nobody confirmed (`unknown_open`) is named in words and keeps the line unconfirmed.
 */
export function ruleWarning(a: Pick<AssignedPerson, "rules" | "override_rules" | "unknown_open">): string | null {
  // HEIM-VIEWS-F3 (CGR-324 (a)): `rules` that is not an array cannot be read; it is open, never «no rule».
  const now = rulesReadable(a) ? a.rules : [];
  const unknown = !rulesReadable(a) || (a.unknown_open ?? 0) > 0;
  if (now.length === 0 && !unknown) return null;
  const confirmed = new Set(a.override_rules ?? []);
  const all = !unknown && now.every((r) => confirmed.has(r));
  const words = [...now.map(ruleText), ...(unknown ? [UNKNOWN_RULE_TEXT] : [])];
  return `Regel: ${words.join(", ")}${all ? " (von Hand bestätigt)" : ""}`;
}
/**
 * HD-PEN-HAND (ADR-232 point 5): the plan answer is cast from JSON, so a rule code this app does not know (a newer
 * migration before the app deploy) would render as «undefined». Keeps only known codes on every assigned person;
 * returns a new plan, the input is not changed. HEIM-VIEWS-F2 (review R-1): the unknown codes the shift breaks now and
 * that are not confirmed by hand are counted in `unknown_open` (only when > 0), read from the raw arrays before the
 * filter, so dropping a code never turns an open breach into a confirmed one or into no warning.
 */
export function withKnownRules(plan: Plan): Plan {
  const known = (v: unknown): PlanningRule[] => (Array.isArray(v) ? v.filter(isPlanningRule) : []);
  const unknownOpen = (rules: unknown, overrides: unknown): number => {
    // HEIM-VIEWS-F3 (CGR-324 (a)): unreadable `rules` (null, missing, not an array) is one open unknown breach.
    if (!Array.isArray(rules)) return 1;
    const confirmed = new Set(Array.isArray(overrides) ? overrides : []);
    return new Set(rules.filter((r) => !isPlanningRule(r) && !confirmed.has(r))).size;
  };
  return {
    ...plan,
    cells: (plan.cells ?? []).map((c) => ({
      ...c,
      assigned: (c.assigned ?? []).map((a) => {
        const open = unknownOpen(a.rules, a.override_rules);
        return {
          ...a,
          rules: known(a.rules),
          override_rules: a.override_rules == null ? null : known(a.override_rules),
          ...(open > 0 ? { unknown_open: open } : {}),
        };
      }),
    })),
  };
}
export const EXAMPLE_NOTE = "Beispielwert des Heims (synthetisch), keine Vorgabe von Yunelora.";

// --- Dates (calendar dates as YYYY-MM-DD; no time zone involved) ------------------------------------------------------
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: unknown): s is string {
  if (typeof s !== "string" || !ISO.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// HD-3b-0-H: both helpers are pure and called millions of times by the planners' searches, so their results are kept
// in a bounded cache (same result; an invalid date still throws, because only results are stored).
const DAY_CACHE_MAX = 50_000;
const addDaysCache = new Map<string, string>();
const weekStartCache = new Map<string, string>();

export function addDays(date: string, n: number): string {
  const key = `${date}|${n}`;
  const hit = addDaysCache.get(key);
  if (hit !== undefined) return hit;
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  const out = d.toISOString().slice(0, 10);
  if (addDaysCache.size >= DAY_CACHE_MAX) addDaysCache.clear();
  addDaysCache.set(key, out);
  return out;
}

/** Monday of the ISO week of `date`. */
export function weekStart(date: string): string {
  const hit = weekStartCache.get(date);
  if (hit !== undefined) return hit;
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const out = addDays(date, -((day + 6) % 7));
  if (weekStartCache.size >= DAY_CACHE_MAX) weekStartCache.clear();
  weekStartCache.set(date, out);
  return out;
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function monthEnd(date: string): string {
  const [y, m] = date.slice(0, 7).split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The date range a view reads (the month is at most 31 days; the database refuses more than 42). */
export function rangeFor(view: PlanView, date: string): { from: string; to: string } {
  if (view === "uebersicht" || view === "tag" || view === "woche" || view === "einstellungen" || view === "auftrag" || view === "vorschlag" || view === "ersatz") {
    const from = weekStart(date);
    return { from, to: addDays(from, 6) };
  }
  return { from: monthStart(date), to: monthEnd(date) };
}

/**
 * HD-PEN-HAND-F1-F1 CGR-293 (a): the words for the shown week. «in dieser Woche» only for the week that contains today
 * (Europe/Zurich, `zurichToday`); any other week is named by its ISO 8601 number, as in the week title («KW 48 · Mo …»),
 * so a past or future week never reads as the current one. Wording `uxa`.
 */
export function weekRangeText(from: string, today: string): string {
  if (weekStart(from) === weekStart(today)) return "in dieser Woche";
  // HD-PEN-HAND-F1-F2 UXR-326 (b): a week of another ISO year carries that year («in KW 1/2028»), so a week about a year
  // ahead or behind never reads as a week of this year. The year is the ISO 8601 week-numbering year (the year of the
  // week's Thursday), never the calendar year of `from`: 2025-12-29 is KW 1 of 2026. Wording `uxa` (UXR-326).
  const year = isoWeekYear(from);
  return year === isoWeekYear(today) ? `in KW ${isoWeek(from)}` : `in KW ${isoWeek(from)}/${year}`;
}
/**
 * HD-TXT-F1 (`uxa` UXR-328, HD-WEEK-YEAR): the week title on /heim («KW 48 · Mo 23.11. bis So 29.11.») and of the
 * «Planvorschlag». A week of another ISO 8601 week-numbering year carries that year («KW 1/2028 · …») under exactly the
 * condition of `weekRangeText`, so the title and the count and gap lines name the same week the same way. The current
 * week and weeks of the same ISO year keep the title without a year. Never the calendar year of `from`.
 */
export function weekTitle(from: string, to: string, today: string): string {
  const year = isoWeekYear(from);
  const kw = year === isoWeekYear(today) ? `KW ${isoWeek(from)}` : `KW ${isoWeek(from)}/${year}`;
  return `${kw} · ${dayLabel(from)} bis ${dayLabel(to)}`;
}
/** HD-PEN-HAND-F1-F1 (PO amendment (a)): the gap line of the week names the same range as the count line. */
export function weekGapsText(gaps: number, from: string, today: string): string {
  const range = weekRangeText(from, today);
  if (gaps === 0) return `Keine Lücke ${range}.`;
  return `${gaps} ${gaps === 1 ? "Dienst mit Lücke" : "Dienste mit Lücke"} ${range}.`;
}

/** The Thursday of the ISO week of `date` (UTC): it fixes both the ISO week number and the ISO week-numbering year. */
function isoThursday(date: string): Date {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return d;
}
/** The ISO week number (for «KW 48»). */
export function isoWeek(date: string): number {
  const d = isoThursday(date);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}
/** HD-PEN-HAND-F1-F2: the ISO 8601 week-numbering year of `date` (the year of its week's Thursday). */
export function isoWeekYear(date: string): number {
  return isoThursday(date).getUTCFullYear();
}

const WEEKDAY = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTH = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

export function dayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
}

export function weekdayShort(date: string): string {
  return WEEKDAY[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

export function monthLabel(date: string): string {
  return `${MONTH[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}

/**
 * HD-TXT-F4 (UXR-367, UXR-368): the short name of a proposal's period: «KW 50» (with «/2027» for another ISO year, as
 * weekTitle) or «Dezember 2026». `from` is the period's first day.
 */
export function periodTitle(period: "woche" | "monat", from: string, today: string): string {
  if (period === "monat") return monthLabel(from);
  const year = isoWeekYear(from);
  return year === isoWeekYear(today) ? `KW ${isoWeek(from)}` : `KW ${isoWeek(from)}/${year}`;
}

/**
 * HD-TXT-F4 (UXR-367): a refused take-over that lands on a newest proposal of ANOTHER period (a week inside the month,
 * a month around the week): the lead's hand changes cannot be made again there, so the text names that period and says
 * they were not saved (no «hier noch einmal machen»). Same period: `proposal_superseded` as before.
 */
export function supersededOtherText(title: string): string {
  return `Ihr Vorschlag wurde nicht übernommen, weil es einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon gibt; es wurde nichts eingeteilt. Der neueste Vorschlag gilt für ${title}. Ihre Änderungen wurden nicht gespeichert.`;
}

export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

// --- Plan reading ---------------------------------------------------------------------------------------------------
export function cellKey(date: string, stationId: string, shiftTypeId: string): string {
  return `${date}|${stationId}|${shiftTypeId}`;
}

export function indexCells(cells: ReadonlyArray<PlanCell>): Map<string, PlanCell> {
  return new Map(cells.map((c) => [cellKey(c.date, c.station_id, c.shift_type_id), c]));
}

/** One short line for a cell: what is planned against what the home requires. */
export function cellStatusText(cell: PlanCell): string {
  if (cell.status === "no_rule") return cell.present === 0 ? "keine Vorgabe" : `${cell.present} eingeteilt · keine Vorgabe`;
  const ext = cell.external_covered ?? 0;
  const base = ext > 0 ? `${cell.present} + ${ext} extern von ${cell.required_total}` : `${cell.present} von ${cell.required_total}`;
  if (cell.status === "ok") return `${base} · besetzt`;
  const parts: string[] = [];
  if (cell.missing > 0) parts.push(`${cell.missing} fehlt`);
  // HD-2 slice 6: like `ext_grade` in `institution_plan`, a covered order of the required grade counts for the grade.
  const extGrade = ext > 0 && cell.order?.cover_state === "covered" && cell.order.grade === cell.required_grade ? 1 : 0;
  if (cell.required_grade && cell.grade_present + extGrade < cell.required_grade_count) {
    const lack = cell.required_grade_count - cell.grade_present - extGrade;
    parts.push(`${lack} ${gradeLabel(cell.required_grade)} fehlt`);
  }
  return `${base} · Lücke: ${parts.join(", ")}`;
}

// --- HD-2: the external order of a cell in the home's words (brief HD.md §3, §3a) ----------------------------------
export type OrderTone = "draft" | "wait" | "ok" | "alert";
export type OrderLine = { code: "E" | "A" | "T" | "G" | "K" | "N"; headline: string; detail: string | null; tone: OrderTone; next: string | null };

/** Next action of the home where the order does not cover the shift (K, N): HD.md §3 «intern besetzen oder zurückziehen». */
export const NEXT_INTERNAL = "Nächste Handlung: eine zulässige eigene Person einteilen oder den Auftrag zurückziehen.";

/**
 * The words of §3 for one cell order. Never «Gedeckt» unless the database read `covered`; «Angebot läuft wieder» only
 * for `no_longer_covered` without detail (a real release with an open offer, FE-110 (b), migration 0161).
 */
export function orderLine(o: CellOrder): OrderLine {
  if (o.state === "prepared") {
    return { code: "E", headline: "Auftrag vorbereitet, nicht gesendet", detail: "Prüfen und senden oder verwerfen.", tone: "draft", next: null };
  }
  const level = o.grade ? gradeLabel(o.grade) : null;
  switch (o.cover_state) {
    case "covered":
      return { code: "G", headline: level ? `Gedeckt · Person bestätigt, geprüft für ${level}` : "Gedeckt · Person bestätigt, geprüft", detail: null, tone: "ok", next: null };
    case "not_covered": {
      const detail =
        o.cover_detail === "started" ? "Die Schicht hat begonnen." :
        o.cover_detail === "cover_time_reached" ? "Bis jetzt hat kein Team diese Schicht übernommen." :
        "Kein passendes Team ist frei.";
      return { code: "K", headline: "Nicht gedeckt", detail, tone: "alert", next: NEXT_INTERNAL };
    }
    case "no_longer_covered":
      return o.cover_detail === "no_offer_open"
        ? { code: "N", headline: "Nicht mehr gedeckt · kein Angebot offen", detail: "Die Übernahme gilt nicht mehr.", tone: "alert", next: NEXT_INTERNAL }
        : { code: "N", headline: "Nicht mehr gedeckt · Angebot läuft wieder", detail: "Die Übernahme gilt nicht mehr. Das Angebot geht wieder an alle passenden Teams.", tone: "alert", next: NEXT_INTERNAL };
    default:
      if (o.cover_detail === "awaiting_acknowledgement") {
        return { code: "T", headline: "Team hat übernommen · Person bestätigt noch", detail: "Zählt noch nicht als besetzt.", tone: "wait", next: null };
      }
      if (o.cover_detail === "take_fell_away_no_offer") {
        return { code: "A", headline: "Noch nicht gedeckt · kein Angebot offen", detail: "Die eingeteilte Person kann nicht.", tone: "alert", next: NEXT_INTERNAL };
      }
      if (o.cover_detail === "take_fell_away") {
        return { code: "A", headline: "Angebot versandt · noch nicht gedeckt", detail: "Die eingeteilte Person kann nicht. Das Angebot geht wieder an alle passenden Teams.", tone: "wait", next: null };
      }
      return { code: "A", headline: "Angebot versandt · noch nicht gedeckt", detail: "An alle passenden Teams gleichzeitig.", tone: "wait", next: null };
  }
}

/**
 * HD-2 slice 5: «Auftrag zurückziehen» for a sent order in A, K or N (HD.md §3), to a planner who may order. Never for
 * G (a confirmed person) or T (a take awaiting confirmation); the database refuses those as well, and after the start.
 */
export function canWithdrawOrder(plan: Pick<Plan, "institution">, order: CellOrder): boolean {
  if (!canPlan(plan.institution.role) || plan.institution.can_order !== true || order.state !== "sent") return false;
  const code = orderLine(order).code;
  return code === "A" || code === "K" || code === "N";
}

/** «Externen Auftrag vorbereiten» is offered on a gap without an active order, to a planner whose access may order. */
export function canPrepareOrder(plan: Pick<Plan, "institution">, cell: PlanCell): boolean {
  return canPlan(plan.institution.role) && plan.institution.can_order === true && cell.status === "gap" && !cell.order;
}

/** The requirement in words, e.g. «Vorgabe 3, davon 1 HF». */
export function requirementText(cell: Pick<PlanCell, "required_total" | "required_grade" | "required_grade_count">): string {
  if (cell.required_total === null) return "keine Vorgabe";
  return cell.required_grade
    ? `Vorgabe ${cell.required_total}, davon ${cell.required_grade_count} ${gradeLabel(cell.required_grade)}`
    : `Vorgabe ${cell.required_total}`;
}

export function isAbsent(absences: ReadonlyArray<Absence>, staffId: string, date: string): boolean {
  return absences.some((a) => a.staff_id === staffId && a.starts_on <= date && date <= a.ends_on);
}

/**
 * Who can still be assigned to a cell: active, not absent that day and not already in any shift that day. The
 * database checks again (absence, double booking, overlap across midnight); this only keeps the list short.
 */
export function assignableStaff(plan: Plan, date: string): Staff[] {
  const busy = new Set(plan.cells.filter((c) => c.date === date).flatMap((c) => c.assigned.map((a) => a.staff_id)));
  return plan.staff.filter((s) => s.active && !busy.has(s.id) && !isAbsent(plan.absences, s.id, date));
}

export type PersonDay = {
  date: string;
  /** The calendar day itself is an absence day. */
  absent: boolean;
  /** One entry per shift starting on this day (a night across midnight appears on its start day only). */
  shifts: {
    assignment_id: string;
    code: string;
    label: string;
    time: string;
    station: string;
    /** From the cell: the shift touches an absence day (also the night into one) or the person is inactive. */
    counts: boolean;
    /** HD-3a Q3: the rule warning of this shift (same text as the week), or null. */
    warning: string | null;
  }[];
};

/** The plan of one staff member (her days in the range), from the same cells as the week. */
export function personPlan(plan: Plan, staffId: string): PersonDay[] {
  const shift = new Map(plan.shift_types.map((t) => [t.id, t]));
  const station = new Map(plan.stations.map((s) => [s.id, s.name]));
  return daysBetween(plan.from, plan.to).map((date) => ({
    date,
    absent: isAbsent(plan.absences, staffId, date),
    shifts: plan.cells
      .filter((c) => c.date === date && c.assigned.some((a) => a.staff_id === staffId))
      .map((c) => {
        const t = shift.get(c.shift_type_id);
        const a = c.assigned.find((x) => x.staff_id === staffId)!;
        return {
          assignment_id: a.assignment_id,
          code: t?.code ?? "?",
          label: t?.label ?? "",
          time: t ? `${t.starts_at}–${t.ends_at}` : "",
          station: station.get(c.station_id) ?? "",
          counts: !a.absent && !a.inactive,
          warning: ruleWarning(a),
        };
      }),
  }));
}

/**
 * The month grid cell of one person on one day: shift codes, «A» when absent, empty when free. A shift that does not
 * count (the night into an absence day, or a person no longer active) is shown in brackets: it is planned, not staffed.
 */
export function monthCode(day: PersonDay): string {
  // HD-3a Q3: «!» marks a shift with a rule warning (the week and the personal plan name the rule).
  const codes = day.shifts
    .map((s) => `${s.counts || day.absent ? s.code : `(${s.code})`}${s.warning ? "!" : ""}`)
    .join("/");
  if (day.absent) return codes ? `A (${codes})` : "A";
  return codes;
}

/**
 * The persons of the month grid: every active person, and an inactive person as long as she is still assigned in the
 * range (HD-1 R1: her shifts stay visible as gaps until the home re-plans them).
 */
export function monthPeople(plan: Plan): Staff[] {
  const assigned = new Set(plan.cells.flatMap((c) => c.assigned.map((a) => a.staff_id)));
  return plan.staff.filter((s) => s.active || assigned.has(s.id));
}

/** Number of gap cells per day (for the month overview). */
export function gapsPerDay(plan: Plan): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of plan.cells) if (c.status === "gap") out.set(c.date, (out.get(c.date) ?? 0) + 1);
  return out;
}

/** HD-2: the external orders of each day as their state letters (E, A, T, G, K, N), for the month view. */
export function ordersPerDay(plan: Plan): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const c of plan.cells) if (c.order) out.set(c.date, [...(out.get(c.date) ?? []), orderLine(c.order).code]);
  return out;
}

/** HD-2: the cell of a draft (review screen), found through the one plan read. */
export function cellOfDraft(plan: Plan, gapOrderId: string | undefined): PlanCell | null {
  if (!gapOrderId) return null;
  return plan.cells.find((c) => c.order?.gap_order_id === gapOrderId) ?? null;
}

/** HD-2: activity codes from a query value «A1,A2» (only the known code shape; the database checks them again). */
export function tagList(v: unknown): string[] {
  if (typeof v !== "string") return [];
  return [...new Set(v.split(",").map((t) => t.trim()).filter((t) => /^[A-Z][A-Z0-9]{0,5}$/.test(t)))];
}

/**
 * UXR-269: what the review screen shows (boxes) and what the last «Prüfen» checked (snapshot) of one gap order.
 * «Senden» sends only when both are the same; otherwise nothing is sent and the screen checks again. Tags compare as
 * a set (order and repeats do not matter). The database checks every hard rule again on what it receives.
 */
export type OrderChoice = { postcode: string | null; grade: string | null; tags: string[] };

export function sameOrderChoice(shown: OrderChoice, checked: OrderChoice): boolean {
  if ((shown.postcode ?? null) !== (checked.postcode ?? null)) return false;
  if ((shown.grade ?? null) !== (checked.grade ?? null)) return false;
  const a = [...new Set(shown.tags)].sort();
  const b = [...new Set(checked.tags)].sort();
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/**
 * UXR-269: the line next to «Senden», built from the same checked values that are sent: grade, day and time, postcode
 * and place, every activity by code and name (a code without a name stays as its code).
 */
export function orderSendSummary(p: {
  grade: string; day: string; time: string; postcode: string; place: string | null;
  tags: string[]; activities: ReadonlyArray<{ code: string; label_de: string }>;
}): string {
  const names = new Map(p.activities.map((a) => [a.code, a.label_de]));
  const acts = p.tags.map((t) => (names.has(t) ? `${t} · ${names.get(t)}` : t)).join(", ");
  return `Wird gesendet: ${gradeLabel(p.grade)} · ${p.day} ${p.time} · ${p.postcode}${p.place ? ` ${p.place}` : ""} · Tätigkeiten: ${acts}`;
}

export function countMinutes(t: ShiftType): number {
  const [sh, sm] = t.starts_at.split(":").map(Number);
  const [eh, em] = t.ends_at.split(":").map(Number);
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  return end > start ? end - start : 24 * 60 - start + end;
}

/** Planned hours of a person in the range that count (not absent, active; shift length as entered, breaks not deducted). */
export function plannedHours(plan: Plan, staffId: string): number {
  const minutes = new Map(plan.shift_types.map((t) => [t.id, countMinutes(t)]));
  let total = 0;
  for (const c of plan.cells) {
    if (c.assigned.some((a) => a.staff_id === staffId && !a.absent && !a.inactive)) total += minutes.get(c.shift_type_id) ?? 0;
  }
  return Math.round((total / 60) * 10) / 10;
}

// --- Messages of the commands ---------------------------------------------------------------------------------------
const PROBLEM_TEXT: Record<string, string> = {
  rejected: "Dafür fehlt Ihnen das Recht in diesem Heim.",
  not_found: "Nicht gefunden. Bitte die Seite neu laden.",
  staff_inactive: "Diese Person ist nicht mehr aktiv.",
  already_assigned: "Diese Person ist in diesem Dienst bereits eingeteilt.",
  staff_absent: "Diese Person ist in diesem Dienst abwesend (auch eine Nacht in einen Abwesenheitstag zählt).",
  staff_overlap: "Diese Person hat zur gleichen Zeit schon einen anderen Dienst.",
  shift_type_in_use:
    "Diese Dienstart ist im Plan eingeteilt; ihre Zeiten bleiben unverändert. Für andere Zeiten bitte eine neue Dienstart anlegen.",
  dates_not_valid: "Bitte gültige Daten angeben (bis höchstens ein Jahr).",
  absence_overlaps: "Für diese Tage ist schon eine Abwesenheit erfasst.",
  kind_not_valid: "Bitte eine Art der Abwesenheit wählen: Ferien, Weiterbildung, Kompensation oder Abwesend.",
  input_not_valid: "Bitte die Angaben prüfen.",
  // HD-3a slice 4: «Entwurf übernehmen» refused as a whole (migrations 0175, 0177); nothing was saved.
  rows_not_valid: "Der Vorschlag war nicht lesbar. Es wurde nichts übernommen. Bitte neu vorschlagen.",
  duplicate_row: "Der Vorschlag enthielt einen Dienst doppelt. Es wurde nichts übernommen. Bitte neu vorschlagen.",
  period_too_long: "Ein Vorschlag umfasst höchstens einen Monat. Es wurde nichts übernommen.",
  apply_id_used: "Dieser Vorschlag gehört zu einem anderen Heim. Es wurde nichts übernommen. Bitte neu vorschlagen.",
  // HD-3b (migration 0195): the stored proposal. Every refusal says that nothing was saved and what to do next.
  proposal_unavailable: "Der Vorschlag kann gerade nicht gespeichert werden (App und Datenbank sind nicht auf demselben Stand). Es wurde nichts eingeteilt. Bitte in einigen Minuten erneut versuchen.",
  proposal_not_found: "Dieser Vorschlag ist nicht mehr vorhanden. Es wurde nichts übernommen. Bitte neu vorschlagen.",
  proposal_not_valid: "Der Vorschlag war nicht lesbar. Es wurde nichts gespeichert. Bitte neu vorschlagen.",
  class_missing_not_valid: "Der Vorschlag war nicht lesbar. Es wurde nichts gespeichert. Bitte neu vorschlagen.",
  proposal_id_used: "Dieser Vorschlag gehört zu einem anderen Heim. Es wurde nichts gespeichert. Bitte neu vorschlagen.",
  outside_period: "Der Vorschlag passte nicht zur gewählten Woche. Es wurde nichts gespeichert. Bitte neu vorschlagen.",
  outside_proposal: "Eine Änderung lag ausserhalb des Zeitraums des Vorschlags. Es wurde nichts übernommen.",  // HD-TXT-F4 (cra #2017): week or month
  // HD-3b-F1 UXR-341: the refused take-over lands on the newest proposal (option (a)), so the text names that step as done;
  // only when the newest one cannot be read does the week view say the plain fact (no step the screen does not offer).
  // HD-3b-F-MONAT: the newer proposal may be a week inside the month or a month around the week (migration 0199).
  proposal_superseded: "Ihr Vorschlag wurde nicht übernommen, weil es einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon gibt; es wurde nichts eingeteilt. Hier ist der neueste Vorschlag. Änderungen von Hand bitte hier noch einmal machen.",
  proposal_superseded_week: "Es gibt einen neueren Vorschlag für diesen Zeitraum oder einen Teil davon. Ihr Vorschlag wurde nicht übernommen; es wurde nichts eingeteilt.",
  nothing_to_apply: "Alle Zeilen wurden entfernt. Es gibt nichts zu übernehmen.",
  // HD-3a-F1 R-6-1 (migration 0186): without the home's weekly target the database cannot check the weekly hours (R-h).
  weekly_target_missing:
    "Nicht übernommen: Für dieses Heim ist kein Wochensoll eingetragen; ohne Wochensoll lässt sich die Stundengrenze nicht prüfen. "
    + "Bitte unter «Planungsgrenzen» das Wochensoll eintragen und neu vorschlagen. Es wurde nichts übernommen.",
  rule_warning: "Nicht eingeteilt: Diese Einteilung verletzt eine Planungsregel. Bitte unten prüfen und bestätigen oder abbrechen.",
  name_exists: "Diesen Namen gibt es schon.",
  not_simulation: "Beispieldaten gibt es nur im Simulationskonto.",
  not_empty: "Beispieldaten lassen sich nur in ein leeres Heim laden.",
  range_not_valid: "Dieser Zeitraum lässt sich nicht anzeigen.",
  // HD-2: gap → external order
  already_ordered: "Für diese Lücke gibt es schon einen Auftrag (vorbereitet oder gesendet).",
  not_a_gap: "Dieser Dienst hat keine Lücke (mehr). Es wird nichts bestellt.",
  starts_in_past: "Dieser Dienst hat schon begonnen oder liegt in der Vergangenheit.",
  no_client_account: "Für dieses Heim ist kein Auftraggeber-Konto eingerichtet.",
  not_client_member: "Sie dürfen in diesem Heim planen, aber keine externen Aufträge senden.",
  grade_not_missing: "Es fehlt eine bestimmte Stufe; der Auftrag gilt nur für diese Stufe.",
  not_prepared: "Dieser Auftrag ist nicht mehr im Entwurf.",
  missing_postcode: "Bitte die Postleitzahl des Heims wählen.",
  missing_grade: "Bitte die Stufe wählen.",
  missing_activity_tags: "Bitte mindestens eine Tätigkeit wählen.",
  level_activity_conflict: "Mindestens eine Tätigkeit ist für diese Stufe nicht zulässig.",
  postcode_not_in_list: "Diese Postleitzahl ist nicht in der Liste.",
  postcode_outside_regions: "Diese Postleitzahl liegt ausserhalb der Regionen.",
  required_tag_not_in_tags: "Eine Pflicht-Tätigkeit muss auch als Tätigkeit gewählt sein.",
  tag_unknown: "Unbekannte Tätigkeit.",
  duplicate: "Dieser Auftrag wurde schon gesendet.",
  // UXR-269: the boxes changed after «Prüfen»; nothing was sent.
  order_changed_recheck: "Geändert nach dem Prüfen: Es wurde nichts gesendet. Bitte die Angaben unten erneut prüfen.",
  // HD-2 slice 5: withdrawal refusals
  not_sent: "Dieser Auftrag ist nicht gesendet; ein Entwurf wird verworfen.",
  already_withdrawn: "Dieser Auftrag ist schon zurückgezogen.",
  order_started: "Die Schicht hat begonnen; der Auftrag lässt sich nicht mehr zurückziehen.",
  covered: "Eine Person ist bestätigt; der Auftrag wird hier nicht zurückgezogen.",
  awaiting_acknowledgement: "Ein Team hat übernommen und die Person bestätigt noch; der Auftrag wird jetzt nicht zurückgezogen.",
  visit_under_way: "Der Einsatz läuft schon; der Auftrag lässt sich nicht mehr zurückziehen.",
  // HD-3a FE-128: planning inputs. The app refuses what is not a number; the database refuses what is out of range.
  rest_not_whole: "Ruhezeit: bitte ganze Stunden eingeben (zum Beispiel 11). Nichts wurde gespeichert.",
  days_not_whole: "Arbeitstage in Folge: bitte eine ganze Zahl eingeben (zum Beispiel 6). Nichts wurde gespeichert.",
  weekly_not_number: "Wochensoll: bitte Stunden eingeben (zum Beispiel 42 oder 42,5) oder «nicht eingetragen» wählen. Nichts wurde gespeichert.",
  weekly_choice_missing: "Wochensoll: bitte «Wert» oder «nicht eingetragen» wählen. Nichts wurde gespeichert.",
  limits_not_valid: "Ruhezeit 1 bis 24 Stunden, Arbeitstage in Folge 1 bis 14. Nichts wurde gespeichert.",
  weekly_target_hours_not_valid: "Wochensoll 1 bis 80 Stunden. Nichts wurde gespeichert.",
  pensum_not_whole: "Pensum: bitte ganze Prozent eingeben (zum Beispiel 80) oder «nicht eingetragen» wählen. Nichts wurde gespeichert.",
  pensum_choice_missing: "Pensum: bitte «Wert» oder «nicht eingetragen» wählen. Nichts wurde gespeichert.",
  pensum_not_valid: "Pensum 10 bis 100 %. Nichts wurde gespeichert.",
  pensum_conflict: "Pensum: «nicht eingetragen» gewählt und eine Zahl eingegeben. Bitte eines davon. Nichts wurde gespeichert.",
  weekly_conflict: "Wochensoll: «nicht eingetragen» gewählt und eine Zahl eingegeben. Bitte eines davon. Nichts wurde gespeichert.",
  shift_model_unknown: "Bitte ein Schichtmodell wählen. Nichts wurde gespeichert.",
  shift_model_not_valid: "Bitte ein Schichtmodell wählen. Nichts wurde gespeichert.",
  shift_class_unknown: "Bitte Früh, Spät, Nacht oder «keine Klasse» wählen. Nichts wurde gespeichert.",
  shift_class_not_valid: "Bitte Früh, Spät, Nacht oder «keine Klasse» wählen. Nichts wurde gespeichert.",
  // HD-3s: the split shift (two blocks). V1-V5 with the same codes as the database (split.ts, migration 0182).
  time_format: "Geteilter Dienst: bitte jede Zeit als HH:MM eingeben (00:00 bis 23:59). Nichts wurde gespeichert.",
  zero_length: "Geteilter Dienst: ein Block muss länger als 0 Minuten sein. Nichts wurde gespeichert.",
  block_crosses_midnight: "Geteilter Dienst: ein Block darf nicht über Mitternacht gehen. Nichts wurde gespeichert.",
  block_order: "Geteilter Dienst: Block 2 muss nach dem Ende von Block 1 beginnen. Nichts wurde gespeichert.",
  no_pause: "Geteilter Dienst: zwischen Block 1 und Block 2 braucht es eine Pause. Nichts wurde gespeichert.",
  shift_type_is_split: "Diese Dienstart ist ein geteilter Dienst. Bitte die zwei Blöcke unter «Geteilter Dienst» ändern. Nichts wurde gespeichert.",
  split_shift_not_orderable: "Ein geteilter Dienst kann noch nicht als externer Auftrag gesendet werden (ein Auftrag hat eine Zeit). Die Lücke bleibt.",
  work_days_not_whole: "Arbeitstage pro Woche: bitte eine ganze Zahl eingeben (1 bis 7). Nichts wurde gespeichert.",
  work_days_per_week_not_valid: "Arbeitstage pro Woche: 1 bis 7. Nichts wurde gespeichert.",
  changed_meanwhile: "Diese Werte wurden inzwischen geändert. Nichts wurde gespeichert. Die Seite zeigt jetzt die aktuellen Werte.",
  // HD-3a-F1 R-6-2 (b): the form sent no readable shown values (an old or altered form); nothing was saved.
  expected_not_valid: "Das Formular war nicht mehr aktuell. Nichts wurde gespeichert. Bitte die Seite neu laden und noch einmal speichern.",
  // HD-3a-F3 (migration 0189): the monthly target and the deviation threshold.
  target_not_number:
    "Monatssoll: bitte Stunden eingeben (zum Beispiel 120 oder 120,5; keine negativen Werte) oder «kein Monatssoll» wählen. Nichts wurde gespeichert.",
  target_choice_missing: "Monatssoll: bitte «Wert» oder «kein Monatssoll» wählen. Nichts wurde gespeichert.",
  target_conflict: "Monatssoll: «kein Monatssoll» gewählt und eine Zahl eingegeben. Bitte eines davon. Nichts wurde gespeichert.",
  target_not_valid: "Monatssoll: mehr als 0 und höchstens 744 Stunden (31 Tage). Nichts wurde gespeichert.",
  month_not_valid: "Dieser Monat lässt sich nicht speichern. Bitte die Seite neu laden. Nichts wurde gespeichert.",
  threshold_not_number:
    "Abweichungsschwelle: bitte Stunden eingeben (zum Beispiel 8 oder 8,5) oder «keine Schwelle» wählen. Nichts wurde gespeichert.",
  threshold_choice_missing: "Abweichungsschwelle: bitte «Wert» oder «keine Schwelle» wählen. Nichts wurde gespeichert.",
  threshold_conflict: "Abweichungsschwelle: «keine Schwelle» gewählt und eine Zahl eingegeben. Bitte eines davon. Nichts wurde gespeichert.",
  threshold_not_valid: "Abweichungsschwelle: mehr als 0 und höchstens 744 Stunden, höchstens zwei Nachkommastellen. Nichts wurde gespeichert.",
  // HD-3c-0 (migration 0196): rule notes. Every refusal leaves the note as it was.
  note_text_not_valid: "Bitte die Regel in eigenen Worten eingeben (1 bis 500 Zeichen). Nichts wurde gespeichert.",
  note_key_missing: "Die Notiz liess sich nicht zuordnen. Bitte die Seite neu laden. Nichts wurde gespeichert.",
  note_rule_not_valid:
    "Diese Werte passen nicht in die Mindestbesetzung (Personen 0 bis 50; «davon mindestens» nur mit Stufe und höchstens so viele wie Personen). Nichts wurde bestätigt; die Notiz bleibt Entwurf.",
  note_not_draft: "Diese Notiz ist nicht mehr Entwurf. Nichts wurde geändert.",
  note_not_found: "Diese Notiz gibt es nicht mehr. Nichts wurde geändert.",
  station_not_found: "Diese Station gibt es im Heim nicht. Nichts wurde gespeichert.",
  shift_type_not_found: "Diese Dienstart gibt es im Heim nicht. Nichts wurde gespeichert.",
  staff_not_found: "Diese Person gibt es im Heim nicht. Nichts wurde bestätigt; die Notiz bleibt Entwurf.",
  wishes_not_valid: "Dieser Wunsch passt nicht ins Formular (Wochentag, «arbeiten» mit Dienstart oder «frei»). Nichts wurde bestätigt; die Notiz bleibt Entwurf.",
  wish_duplicate: "Dieser Wunsch ist doppelt. Nichts wurde bestätigt; die Notiz bleibt Entwurf.",
  wish_conflict: "Für diesen Wochentag gibt es schon den gegenteiligen Wunsch (arbeiten oder frei). Nichts wurde bestätigt; die Notiz bleibt Entwurf.",
  // HD-3d-0: the answers of «Ersatz einteilen» (institution_apply_replacement); nothing is saved in any of them.
  replacement_already_replaced: "Dieser Dienst wurde inzwischen schon ersetzt. Nichts wurde geändert.",
  replacement_rule_changed:
    "Seit dem Anzeigen der Optionen gilt für diese Person eine Regelwarnung. Nichts wurde gespeichert; bitte die Optionen neu ansehen.",
  replacement_not_absent: "Die Person ist in diesem Dienst nicht mehr abwesend. Nichts wurde geändert.",
  replacement_stale: "Der Plan hat sich seit dem Anzeigen geändert. Nichts wurde gespeichert; bitte die Optionen neu ansehen.",
  replacement_has_order:
    "Für diesen Dienst läuft ein externer Auftrag. Nichts wurde geändert; ziehen Sie den Auftrag zuerst zurück, wenn Sie intern ersetzen wollen.",
  same_person: "Die abwesende Person kann sich nicht selbst ersetzen. Nichts wurde geändert.",
  replacement_rest:
    "Diese Person hätte zu wenig Ruhezeit. Als Ersatz wird das nicht angeboten (gesetzliche Mindestruhezeit nicht geprüft). Nichts wurde gespeichert.",
  confirm_not_valid: "Diese Warnung kann hier nicht bestätigt werden. Nichts wurde gespeichert.",
  move_not_valid: "Dieser Wechsel ist unvollständig. Nichts wurde gespeichert; bitte die Optionen neu ansehen.",
  absence_ids_missing: "Die Abwesenheit fehlt in der Anfrage. Nichts wurde gespeichert; bitte die Optionen neu ansehen.",
  // CGR-305: a confirmation that would lower the cell's minimum (for every day) needs a second, explicit confirmation.
  note_would_lower:
    "Nichts wurde bestätigt: Diese Werte senken die Mindestbesetzung an jedem Tag. Bitte bei der Notiz «bisher → neu» prüfen und ausdrücklich bestätigen.",
  // HD-3c-0-S1 (CGR-308 (b), CGR-309): the rule changed after the box was shown; nothing written, the box shows the new «bisher».
  note_lower_stale:
    "Nichts wurde bestätigt: Die Mindestbesetzung wurde inzwischen geändert. Bitte «bisher → neu» mit dem aktuellen Wert noch einmal prüfen.",
  rule_would_lower:
    "Nichts wurde gespeichert: Diese Werte senken die Mindestbesetzung an jedem Tag. Bitte «bisher → neu» prüfen und ausdrücklich bestätigen.",
  rule_lower_stale:
    "Nichts wurde gespeichert: Die Mindestbesetzung wurde inzwischen geändert. Bitte «bisher → neu» mit dem aktuellen Wert noch einmal prüfen.",
  // HEIM-ACL: answers of «Zugang geben» (one neutral text for every account that cannot get access).
  role_not_valid: "Diese Rolle kann hier nicht vergeben werden. Nichts wurde gespeichert.",
  email_not_valid: "Bitte eine gültige E-Mail-Adresse eingeben. Nichts wurde gespeichert.",
  account_not_available:
    "Für diese E-Mail-Adresse kann kein Zugang vergeben werden (kein bestätigtes Konto, oder das Konto gehört schon zu einem Team oder anderen Heim). Nichts wurde gespeichert.",
  has_home_role: "Diese Person hat schon eine Rolle für das ganze Heim. Sie wird hier nicht geändert.",
  failed: "Das hat nicht geklappt. Bitte erneut versuchen.",
};

const DONE_TEXT: Record<string, string> = {
  assigned_with_warning: "Eingeteilt, mit bestätigter Regelwarnung. Die Warnung bleibt auf dem Dienst sichtbar.",
  assigned: "Eingeteilt.",
  unassigned: "Aus dem Dienst entfernt.",
  absence: "Abwesenheit erfasst. Betroffene Dienste zeigen jetzt die Lücke.",
  absence_removed: "Abwesenheit entfernt.",
  access_granted: "Zugang gespeichert. Die Person sieht ab dem nächsten Laden nur ihre Station.",
  access_revoked: "Zugang entzogen. Die Person sieht ab sofort nichts mehr von diesem Heim.",
  replaced: "Ersatz eingeteilt. Der Dienst der abwesenden Person ist freigegeben.",
  staff_added: "Person hinzugefügt.",
  staff_changed: "Gespeichert.",
  station_added: "Station hinzugefügt.",
  shift_saved: "Dienstart gespeichert.",
  rule_saved: "Vorgabe gespeichert.",
  // HEIM-DP-R R3 (UXR-369): the rule is read live by the plan (institution_plan joins it without a date) and no rule
  // write touches an assignment (pgTAP 202), so the texts say «ab sofort … auch an schon geplanten Tagen» and what stays.
  rule_lowered: "Vorgabe gespeichert. Die Mindestbesetzung ist gesenkt und gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind.",
  example: "Beispieldaten geladen (synthetisch).",
  order_prepared: "Auftrag vorbereitet, noch nicht gesendet. Bitte prüfen und senden.",
  order_sent: "Auftrag gesendet: Angebot an alle passenden Teams gleichzeitig.",
  order_discarded: "Entwurf verworfen. Die Lücke bleibt.",
  order_withdrawn: "Auftrag zurückgezogen. Kein Team erhält das Angebot mehr; die Lücke bleibt.",
  limits_saved: "Planungsgrenzen des Heims gespeichert.",
  split_saved: "Geteilter Dienst gespeichert: ein Arbeitstag mit zwei Blöcken.",
  work_days_saved: "Arbeitstage pro Woche gespeichert.",
  staff_planning_saved: "Pensum und Schichtmodell gespeichert.",
  monthly_target_saved: "Monatssoll gespeichert. Für diesen Monat gilt es statt des Wochenbudgets.",
  monthly_target_removed: "Monatssoll entfernt. Für diesen Monat gilt wieder das Wochenbudget (Pensum × Wochensoll).",
  threshold_saved: "Abweichungsschwelle gespeichert.",
  note_added: "Notiz gespeichert (Entwurf). Sie wirkt erst, wenn Sie sie als Regel bestätigen.",
  note_already_added: "Diese Notiz ist schon gespeichert. Nichts wurde doppelt gespeichert.",
  note_confirmed: "Bestätigt. Die Mindestbesetzung gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind; bitte offene Plätze im Plan prüfen.",
  // R3: a confirmed wish is read only by the proposal and shown in the replacement search (replace.ts), never by the
  // plan cells, so «ab dem nächsten Vorschlag» is true for it.
  note_wish_confirmed: "Bestätigt. Der Wunsch wird ab dem nächsten Vorschlag beachtet und bei der Ersatzsuche angezeigt. Bereits eingeteilte Dienste bleiben, wie sie sind.",
  note_lowered: "Bestätigt. Die Mindestbesetzung ist gesenkt und gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind.",
  note_already_confirmed: "Diese Notiz ist schon bestätigt. Nichts wurde doppelt gespeichert.",
  note_marked: "Als «nicht als Regel abbildbar» markiert. Der Plan beachtet diesen Punkt nicht.",
  note_already_marked: "Diese Notiz ist schon als «nicht als Regel abbildbar» markiert.",
  note_deleted: "Notiz gelöscht. Eine bestätigte Regel bleibt, wie sie ist.",
};

/** HD-3a slice 4: the answer of «Entwurf übernehmen», with the counts the database returned (no state). */
function draftText(code: string, applied: number, refused: number): string | null {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (code === "draft_applied") return `Vorschlag übernommen: ${n(applied, "Dienst", "Dienste")} eingeteilt.`;
  if (code === "draft_applied_partly") {
    return `Vorschlag teilweise übernommen: ${n(applied, "Dienst", "Dienste")} eingeteilt, ${n(refused, "Vorschlag", "Vorschläge")} `
      + `abgelehnt, weil sich der Plan seither geändert hat. Diese Dienste bleiben offen.`;
  }
  if (code === "draft_already_applied") return `Dieser Vorschlag wurde schon übernommen (${n(applied, "Dienst", "Dienste")}). Nichts wurde doppelt eingeteilt.`;
  return null;
}

/**
 * HD-3a FE-128: the answer of «Klasse speichern» with the count the database returned (`affected_assignments`: saved
 * shifts from today on whose person's shift model no longer fits; nothing was removed). Read back, not computed (T-1).
 */
function shiftClassText(affected: number): string {
  if (affected === 0) return "Schichtklasse gespeichert. Keine eingeteilte Person ist betroffen.";
  return `Schichtklasse gespeichert. ${affected} ${affected === 1 ? "Einteilung passt" : "Einteilungen passen"} ab heute nicht mehr `
    + "zum Schichtmodell der Person. Nichts wurde entfernt; die Warnung steht im Plan.";
}

/**
 * HD-PEN-HAND-F1-F2 (CGR-294 (a)): the problem codes that have a text, read-only, so a unit test can check every
 * existing refusal against `warningReturnState` (it adds no code and no text).
 */
export const PROBLEM_CODES: ReadonlyArray<string> = Object.freeze(Object.keys(PROBLEM_TEXT));

export function messageText(
  code: string | undefined, counts?: { applied: number; refused: number; affected?: number; periodTitle?: string | null },
): { kind: "ok" | "error"; text: string } | null {
  if (!code) return null;
  // UXR-367: the newest proposal is of another period; without its title the plain same-period text stays.
  if (code === "proposal_superseded_other") {
    return { kind: "error", text: counts?.periodTitle ? supersededOtherText(counts.periodTitle) : PROBLEM_TEXT.proposal_superseded };
  }
  if (code === "shift_class_saved") return { kind: "ok", text: shiftClassText(counts?.affected ?? 0) };
  const draft = draftText(code, counts?.applied ?? 0, counts?.refused ?? 0);
  if (draft) return { kind: "ok", text: draft };
  if (code in DONE_TEXT) return { kind: "ok", text: DONE_TEXT[code] };
  if (code in PROBLEM_TEXT) return { kind: "error", text: PROBLEM_TEXT[code] };
  return null;
}

/** A return path for the commands: only /heim with a query, never another origin (no open redirect). */
export function safeReturnPath(input: unknown): string {
  if (typeof input !== "string" || !input.startsWith(`${HOME_PLAN_PATH}`)) return HOME_PLAN_PATH;
  if (input.startsWith("//") || input.includes("\\") || /[\r\n]/.test(input)) return HOME_PLAN_PATH;
  const rest = input.slice(HOME_PLAN_PATH.length);
  return rest === "" || rest.startsWith("?") ? input : HOME_PLAN_PATH;
}

/**
 * The return path with the message code. `warnung` (a pending hand assignment) stays only after `keepsWarning` codes,
 * or, HD-PEN-HAND-F1-F1 (CGR-293 (b), AUT-251), when the command is one of the three forms the warning box links to
 * (Pensum, Monatssoll, Wochensoll: `keepWarning`), for every result of that form: saved, removed, refused or failed.
 * Every other command drops it after every result, as before. Keeping it never confirms anything: the box sends no
 * `confirm` after a return, and «Trotzdem einteilen» is a click of its own that the database checks again.
 */
export function withMessage(path: string, code: string, opts?: { keepWarning?: boolean }): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("meldung", code);
  if (!opts?.keepWarning && !keepsWarning(code)) url.searchParams.delete("warnung");
  return `${url.pathname}${url.search}`;
}

/** HD-3a slice 4: the counts of «Entwurf übernehmen» next to the message code (whole numbers only). */
export function withDraftCounts(path: string, applied: number, refused: number): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("uebernommen", String(Math.max(0, Math.trunc(applied))));
  url.searchParams.set("abgelehnt", String(Math.max(0, Math.trunc(refused))));
  return `${url.pathname}${url.search}`;
}
/**
 * HD-3a-F1 R-7-2: after a partial take-over the URL carries only the apply id (`lauf`), never a name; the page reads the
 * refused rows back from the run record (`institution_draft_run_refusals`, T-1).
 */
export function withApplyRun(path: string, applyId: string): string {
  const url = new URL(path, "http://x");
  if (UUID_RE.test(applyId)) url.searchParams.set("lauf", applyId);
  return `${url.pathname}${url.search}`;
}
/**
 * HD-3a-F1 R-7-2 (review 7228232661, 5): the answers whose refused rows the page reads back. A double click or a retry
 * shows the answer of the second call (`draft_already_applied`), which still carries the refused rows of the first.
 */
export const APPLY_RUN_CODES: ReadonlyArray<string> = ["draft_applied_partly", "draft_already_applied"];
export function carriesApplyRun(code: string | undefined, refused: number): boolean {
  return code === "draft_applied_partly" || (code === "draft_already_applied" && refused > 0);
}
export function parseApplyRun(v: string | undefined): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v : null;
}

/**
 * HD-3b: the stored proposal of a week travels in the URL only as its id (`vorschlag`), never as rows or names; the page
 * reads it back from the database (`institution_draft_proposal`).
 */
export function withProposal(path: string, date: string, proposalId: string, period: "woche" | "monat" = "woche"): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("ansicht", "vorschlag");
  url.searchParams.set("bereich", period === "monat" ? "monat" : "woche");
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) url.searchParams.set("datum", date);
  if (UUID_RE.test(proposalId)) url.searchParams.set("vorschlag", proposalId);
  url.searchParams.delete("meldung");
  return `${url.pathname}${url.search}`;
}
/** After «übernehmen» the page returns to the week plan: no proposal id and no proposal view in the URL. */
export function withoutProposal(path: string): string {
  const url = new URL(path, "http://x");
  url.searchParams.delete("vorschlag");
  // HD-3b-F-MONAT: a month proposal returns to the month plan, a week proposal to the week plan.
  if (url.searchParams.get("ansicht") === "vorschlag") url.searchParams.set("ansicht", url.searchParams.get("bereich") === "monat" ? "monat" : "woche");
  url.searchParams.delete("bereich");
  return `${url.pathname}${url.search}`;
}
export function parseProposalId(v: string | undefined): string | null {
  return typeof v === "string" && UUID_RE.test(v) ? v : null;
}
/** HD-3b scope (4): the difference counts of «übernehmen» next to the message (whole numbers only; no person). */
export function withHandChanges(path: string, d: { changed: number; removed: number; added: number; refused_unchanged: number; refused_hand: number; kept: number }): string {
  const url = new URL(path, "http://x");
  const w = (k: number) => String(Math.max(0, Math.trunc(k)));
  url.searchParams.set("hand", `${w(d.kept)}.${w(d.changed)}.${w(d.removed)}.${w(d.added)}.${w(d.refused_unchanged)}.${w(d.refused_hand)}`);
  return `${url.pathname}${url.search}`;
}
/**
 * HD-3b-F1 CGR-301 (a): the shift classes with more places without the required grade than in the proposal, as
 * `stufe=early:1.night:2` (class codes and whole numbers only; no person).
 */
const GRADE_DELTA_CLASSES = ["early", "late", "night", "split", "none"];
export function withGradeDelta(path: string, delta: Readonly<Record<string, number>>): string {
  const url = new URL(path, "http://x");
  const parts = GRADE_DELTA_CLASSES.filter((k) => Number.isInteger(delta[k]) && delta[k] > 0).map((k) => `${k}:${Math.min(delta[k], 9999)}`);
  if (parts.length > 0) url.searchParams.set("stufe", parts.join("."));
  else url.searchParams.delete("stufe");
  return `${url.pathname}${url.search}`;
}
/** HD-TXT-F4 (CGR-314 (1), AUT-291): `stufe=ungeprueft` when the grade could not be checked (input not readable). */
export const GRADE_UNCHECKED = "ungeprueft";
export function withGradeUnchecked(path: string): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("stufe", GRADE_UNCHECKED);
  return `${url.pathname}${url.search}`;
}
/** The classes of `stufe`, or null (anything unexpected is no line, never a guess). */
export function parseGradeDelta(v: string | undefined): Record<string, number> | null {
  if (typeof v !== "string" || !/^[a-z]{4,5}:\d{1,4}(\.[a-z]{4,5}:\d{1,4}){0,4}$/.test(v)) return null;
  const out: Record<string, number> = {};
  for (const part of v.split(".")) {
    const [k, n] = part.split(":");
    if (!GRADE_DELTA_CLASSES.includes(k) || k in out || Number(n) <= 0) return null;
    out[k] = Number(n);
  }
  return out;
}
/** The counts of `hand` (six whole numbers), or null. */
export function parseHandChanges(v: string | undefined): { kept: number; changed: number; removed: number; added: number; refused_unchanged: number; refused_hand: number } | null {
  if (typeof v !== "string" || !/^\d{1,4}(\.\d{1,4}){5}$/.test(v)) return null;
  const [kept, changed, removed, added, refused_unchanged, refused_hand] = v.split(".").map(Number);
  return { kept, changed, removed, added, refused_unchanged, refused_hand };
}

/** One refused row of a take-over as `institution_draft_run_refusals` returns it. */
export type RunRefusal = { staff_id: string; date: string; shift_type_id: string; reason: string };

/**
 * HD-3a-F1 R-7-2: the persons whose rows «übernehmen» refused for a missing Pensum (`pensum_missing`), each with the
 * number of her refused shifts, in name order. A person no longer in the plan's staff list is named «Eine Person» (the
 * screen never shows an id).
 */
export function pensumMissingPersons(
  refused: ReadonlyArray<RunRefusal>, staff: ReadonlyArray<{ id: string; display_name: string }>,
): Array<{ id: string; name: string; shifts: number }> {
  const count = new Map<string, number>();
  for (const r of refused) if (r.reason === "pensum_missing") count.set(r.staff_id, (count.get(r.staff_id) ?? 0) + 1);
  const name = new Map(staff.map((s) => [s.id, s.display_name]));
  return [...count.entries()]
    .map(([id, shifts]) => ({ id, name: name.get(id) ?? "Eine Person", shifts }))
    .sort((a, b) => a.name.localeCompare(b.name, "de-CH") || a.id.localeCompare(b.id));
}

/**
 * HD-3a-F1 R-7-2: the line per person, with the next action. UXR-310 (HD-PEN-HAND): «übernehmen» refuses a row with
 * `pensum_missing` only when there is no monthly target for its month either (migration 0189), so the text names both.
 */
export function pensumMissingText(p: { name: string; shifts: number }): string {
  return `${p.name}: ${p.shifts} ${p.shifts === 1 ? "Dienst" : "Dienste"} nicht übernommen, weil weder Pensum noch Monatssoll `
    + "eingetragen ist. Bitte bei der Person das Pensum oder das Monatssoll eintragen und neu vorschlagen.";
}

/**
 * UXR-310 (HD-PEN-HAND): the staff list marks «· ohne Pensum» only when the person also has no monthly target in a
 * month the plan shows (with a target the hours are checked by it, R-m).
 */
export function withoutPensumAndTarget(plan: Pick<Plan, "staff" | "month_targets">, staffId: string): boolean {
  const s = plan.staff.find((x) => x.id === staffId);
  if (!s || !s.active || s.pensum_pct != null) return false;
  return !(plan.month_targets ?? []).some((m) => m.staff_id === staffId && m.target_minutes != null);
}

/**
 * HD-PEN-HAND (ENG-PH1): why the hours of a shift of this person on this day cannot be checked, and what can be entered
 * so they can. The same conditions as `private.institution_rule_breaches` (no monthly target for the month of the day,
 * and no Pensum or no Wochensoll); the database decides, this only names the gap. `who`: the lead can enter all three;
 * a planner can enter the Pensum, the Monatssoll and the Wochensoll are entered by the lead (UXR-305 pattern).
 */
export type HoursGapAction = { kind: "pensum" | "month_target" | "weekly_target"; label: string; lead_only: boolean };
export function hoursUnknownNext(
  plan: Pick<Plan, "staff" | "month_targets" | "institution">, staffId: string, date: string,
): { reason: string; actions: HoursGapAction[] } | null {
  const s = plan.staff.find((x) => x.id === staffId);
  if (!s || monthTargetOf(plan, staffId, date)?.target_minutes != null) return null;
  const noPensum = s.pensum_pct == null;
  const noWeekly = plan.institution.weekly_target_hours == null;
  if (!noPensum && !noWeekly) return null;
  const missing = noPensum && noWeekly ? "kein Pensum und kein Wochensoll des Heims"
    : noPensum ? "kein Pensum" : "kein Wochensoll des Heims";
  const actions: HoursGapAction[] = [];
  if (noPensum) actions.push({ kind: "pensum", label: "Pensum eintragen", lead_only: false });
  actions.push({ kind: "month_target", label: `Monatssoll ${monthLabel(date)} eintragen`, lead_only: true });
  if (noWeekly) actions.push({ kind: "weekly_target", label: "Wochensoll eintragen", lead_only: true });
  return { reason: `Für ${monthLabel(date)} ist kein Monatssoll und ${missing} eingetragen.`, actions };
}

/**
 * HD-PEN-HAND (PO decision, AUT-247): stored shifts of the shown range whose hours cannot be checked (`hours_unknown`
 * now), confirmed by hand or not (shifts saved before migration 0190 are unconfirmed), and the first affected person
 * (earliest day, then name) for the link. Zero → the page shows no line.
 */
export function hoursUnknownCount(plan: Pick<Plan, "cells">): { shifts: number; confirmed: number; first: { staff_id: string; date: string } | null } {
  const seen = new Set<string>();
  let confirmed = 0;
  let first: { staff_id: string; date: string; name: string } | null = null;
  for (const c of plan.cells ?? []) {
    for (const a of c.assigned ?? []) {
      if (seen.has(a.assignment_id) || !(a.rules ?? []).includes("hours_unknown")) continue;
      seen.add(a.assignment_id);
      if ((a.override_rules ?? []).includes("hours_unknown")) confirmed++;
      if (!first || c.date < first.date || (c.date === first.date && a.display_name.localeCompare(first.name, "de-CH") < 0)) {
        first = { staff_id: a.staff_id, date: c.date, name: a.display_name };
      }
    }
  }
  return { shifts: seen.size, confirmed, first: first && { staff_id: first.staff_id, date: first.date } };
}
/**
 * The count line. HD-PEN-HAND-F1 UXR-315: it counts only the shown week or month (`hoursUnknownCount` reads the cells of
 * the plan answer for that range), so it names the range; it is never a home-wide total. Wording placeholder until the
 * `cra` gate.
 */
export function hoursUnknownCountText(
  n: { shifts: number; confirmed: number }, view: "woche" | "monat", from: string, today: string,
): string {
  const range = view === "woche" ? weekRangeText(from, today) : `im ${monthLabel(from)}`;
  const what = `${n.shifts} ${n.shifts === 1 ? "Dienst" : "Dienste"} ohne Stundenprüfung ${range}`;
  return n.confirmed > 0 ? `${what} (davon ${n.confirmed} von Hand bestätigt)` : what;
}

/**
 * HD-PEN-HAND-F1 UXR-316: what the count line offers for its first affected shift, from the same cause as the warning
 * box (`hoursUnknownNext`, no new query). The home's missing Wochensoll comes first (one value for everybody with a
 * Pensum): the lead gets the link to «Einstellungen», a planner the sentence that the lead enters it. A missing Pensum
 * gives the link to that person (lead and planner may enter it). The database decides the rule; when the mirror finds
 * no gap although the row carries `hours_unknown`, the line falls back to the person, so it never offers nothing.
 */
export type HoursUnknownStep =
  | { kind: "weekly_target"; label: string }
  | { kind: "ask_lead"; text: string }
  | { kind: "person"; staff_id: string; date: string; label: string };
export function hoursUnknownSteps(
  plan: Pick<Plan, "staff" | "month_targets" | "institution">, first: { staff_id: string; date: string }, lead: boolean,
): HoursUnknownStep[] {
  const name = plan.staff.find((s) => s.id === first.staff_id)?.display_name ?? "erste Person";
  const gap = hoursUnknownNext(plan, first.staff_id, first.date);
  const person = (label: string): HoursUnknownStep => ({ kind: "person", staff_id: first.staff_id, date: first.date, label });
  if (!gap) return [person(`${name} ansehen`)];
  const steps: HoursUnknownStep[] = [];
  if (gap.actions.some((a) => a.kind === "weekly_target")) {
    steps.push(lead ? { kind: "weekly_target", label: "Wochensoll eintragen" }
      : { kind: "ask_lead", text: "Das Wochensoll des Heims fehlt; es trägt die Heimleitung ein." });
  }
  if (gap.actions.some((a) => a.kind === "pensum")) steps.push(person(`Pensum von ${name} eintragen`));
  return steps;
}
/** UXR-316: the count line's hint that its link opens only the first of several affected shifts. */
export function hoursUnknownFirstNote(shifts: number): string | null {
  return shifts > 1 ? `Der Link öffnet den ersten von ${shifts} Diensten.` : null;
}

/**
 * HD-PEN-HAND-F1 UXR-318: the messages after which a pending warning (`warnung`) stays in the URL. They are the saves
 * reached from the warning box's links (Pensum, Monatssoll, Wochensoll); the shift is still not assigned, so the box
 * stays and offers to assign again. Every other message drops it (assigned, cancelled, any error), as before.
 */
export const WARNING_RETURN_CODES = ["staff_planning_saved", "monthly_target_saved", "limits_saved"] as const;
export function keepsWarning(code: string | undefined): boolean {
  return code === "rule_warning" || (WARNING_RETURN_CODES as ReadonlyArray<string>).includes(code ?? "");
}
/**
 * UXR-318: the box after such a save («zurück») never sends a confirmation. «Jetzt einteilen» calls the hand assignment
 * without `confirm`, so the database reads every rule again under its locks: the gap closed → saved without override;
 * still open or a new rule → a fresh warning (message `rule_warning`), which again offers «Trotzdem einteilen». A rule
 * list from an older URL is therefore never confirmed after the facts changed.
 */
export function warningReturned(code: string | undefined): boolean {
  return (WARNING_RETURN_CODES as ReadonlyArray<string>).includes(code ?? "");
}
/**
 * HD-PEN-HAND-F1-F1 (CGR-293 (b), AUT-251, UXR-321): the state of the warning box when it comes back from one of the
 * three forms with `warnung` kept.
 * - `saved`: a value was saved (`warningReturned`); the box offers «Jetzt einteilen» (no confirmation).
 * - `removed`: «Monatssoll entfernen»; the shift is still open and the check will warn again; «Jetzt einteilen» as well.
 * - `not_saved`: the form refused or failed (an error message); nothing changed, the box shows the warning as before and
 *   says that the assignment is still open.
 * - `null`: the box as the database returned it (`rule_warning`, or no message).
 */
export type WarningReturnState = "saved" | "removed" | "not_saved";
// HD-PEN-HAND-F1-F2 (CGR-294 (a), UXR-326 (a)): with `warnung` kept, only the three forms or the database box can
// return (`withMessage` drops `warnung` after every other command). Their success codes are a closed set
// (`WARNING_RETURN_CODES` and `monthly_target_removed`); so every other code is a refusal or a failure and reads
// `not_saved`, also a database problem code that has no text yet (`messageText` gives `null` for it). Only
// `rule_warning` (the box as the database returned it) and no code at all keep the plain box. Fail safe: the box never
// claims a save that did not happen and sends no confirmation in any state.
export function warningReturnState(code: string | undefined): WarningReturnState | null {
  if (!code || code === "rule_warning") return null;
  if (warningReturned(code)) return "saved";
  if (code === "monthly_target_removed") return "removed";
  return "not_saved";
}
/**
 * The sentences of the three return states (wording `cra`). The general one never says that a gap is closed.
 * HD-PEN-HAND-F1-F2 UXR-325: `removed` says only that the shift is still open; the page message already says
 * «Monatssoll entfernt …» and `again` carries the re-warning, so each statement appears once (placeholder until the
 * `cra` gate). CGR-294 (b): `not_saved` names no button in quotation marks, so no nested guillemets arise when the
 * sentence is quoted (placeholder until the `uxa` gate).
 */
export const WARNING_RETURN_TEXT = {
  saved: "Wert gespeichert. Beim Einteilen prüft Yunelora alle Regeln neu.",
  removed: "Der Dienst ist weiter offen.",
  not_saved: "Nichts gespeichert. Die Einteilung bleibt hier offen: Wert korrigieren und speichern, danach hier einteilen.",
  again: "Fehlt noch ein Wert oder gilt eine andere Regel, zeigt Yunelora die Warnung erneut.",
} as const;
/**
 * PO amendment (b): after a return, the value the hours check still lacks for this shift, from the same mirror as the
 * box (`hoursUnknownNext`, no new query). Only when the plan answer covers the day (so its month target is read) and
 * the pending rules contain `hours_unknown`; otherwise null and only the general sentence stays. It names what is
 * missing; it never says the gap is closed (the database decides at «Jetzt einteilen»).
 */
export function hoursStillMissingText(
  plan: Pick<Plan, "staff" | "month_targets" | "institution" | "from" | "to">, pending: Pick<PendingWarning, "staff" | "date" | "rules">,
): string | null {
  if (!pending.rules.includes("hours_unknown") || pending.date < plan.from || pending.date > plan.to) return null;
  const gap = hoursUnknownNext(plan, pending.staff, pending.date);
  if (!gap) return null;
  const what = gap.actions.filter((a) => a.kind !== "month_target").map((a) => (a.kind === "pensum" ? "Pensum" : "Wochensoll des Heims"));
  return `Es fehlt noch: ${what.join(" und ")} (oder ein Monatssoll ${monthLabel(pending.date)}).`;
}

/** UXR-318: the working-time sentence of the box only for the rules it is about. */
export const showsWorkingTimeNote = (rules: ReadonlyArray<PlanningRule>): boolean =>
  rules.includes("rest") || rules.includes("consecutive");

/** HD-3a FE-128: the `affected_assignments` count of «Klasse speichern» next to the message code. */
export function withAffected(path: string, affected: number): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("betroffen", String(Math.max(0, Math.trunc(affected))));
  return `${url.pathname}${url.search}`;
}
export function parseCount(v: unknown): number {
  return typeof v === "string" && /^\d{1,4}$/.test(v) ? Number(v) : 0;
}

/** HD-3a Q3: the pending hand assignment that broke a rule, carried in the URL to the confirmation form (no state). */
export type PendingWarning = { staff: string; station: string; shift: string; date: string; rules: PlanningRule[] };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function withWarning(path: string, w: PendingWarning): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("warnung", [w.staff, w.station, w.shift, w.date, w.rules.join(",")].join("~"));
  return `${url.pathname}${url.search}`;
}
/** Reads `warnung` back; anything malformed is ignored (the database checks everything again on confirmation). */
export function parseWarning(v: unknown): PendingWarning | null {
  if (typeof v !== "string") return null;
  const [staff, station, shift, date, rules, ...rest] = v.split("~");
  if (rest.length > 0 || ![staff, station, shift].every((x) => UUID_RE.test(x ?? "")) || !isIsoDate(date)) return null;
  const r = parseRules(rules);
  return r.length > 0 ? { staff, station, shift, date, rules: r } : null;
}
