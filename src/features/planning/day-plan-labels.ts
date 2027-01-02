/**
 * PLAN3 (ADR-145): texts of the day-plan proposal. The database returns codes only
 * (`day_plan.reason`, `day_plan.not_found_reason`, `propose_day_plan` refusal reasons).
 * Wording of the reasons, "Vorschlag zurzeit nicht verfügbar", the confirm button and the switch line:
 * brief PLAN3-3, -6, -9, -10. The "kein Vorschlag" limits and the other refusals are Engineering's
 * texts, open for `uxa`.
 */

import { QUAL_NO_PROPOSAL_TEXT } from "@/features/qualification/refusals";

export const DAY_PLAN_REASONS: Readonly<Record<string, string>> = {
  primary_nurse: "Bezugspflegende",
  deputy: "Stellvertretung",
  knows_client: "kennt Klient:in", // UXR-101 (PO 2026-11-06 06:30): no gendered client noun
  free_capacity: "freie Kapazität",
};

export const DAY_PLAN_NOT_FOUND: Readonly<Record<string, string>> = {
  not_active: "kein Vorschlag: kein aktives Teammitglied verfügbar",
  needs_rn: QUAL_NO_PROPOSAL_TEXT.needs_rn, // QUAL1-21 (1): the RN rule has one text (ADR-166)
  absent: "kein Vorschlag: die passenden Mitglieder sind abwesend",
  overlap: "kein Vorschlag: die passenden Mitglieder haben zu dieser Zeit schon einen Einsatz",
};

const UNAVAILABLE = "Vorschlag zurzeit nicht verfügbar";

const REFUSALS: Readonly<Record<string, string>> = {
  agent_off: UNAVAILABLE,
  agent_stopped: UNAVAILABLE,
  team_off: "Der Tagesvorschlag ist für euer Team ausgeschaltet.",
  date_out_of_range: "Ein Vorschlag ist nur für heute und die nächsten 14 Tage möglich.", // UXR-100
  nothing_open: "An diesem Tag ist kein Einsatz offen.",
};

/**
 * The refusal codes `propose_day_plan` returns (0109). PLAN3-15 (0116, ADR-157): `open_proposal` is gone; a fresh
 * request closes the earlier undecided lines instead.
 */
export const DAY_PLAN_REFUSAL_CODES: readonly string[] = Object.keys(REFUSALS);

/**
 * TEAM-AUTOPLAN-2 (FE-175, contract W3): added to the reason when `day_plan.decided_by_distance` is true, i.e. the
 * synthetic distance from her previous visit of the day broke a tie between equal colleagues. Words only, never a
 * figure. Engineering's text, open for `uxa` (contract §8, also whether it shows in Phase A).
 */
export const DAY_PLAN_BY_DISTANCE = "vorheriger Einsatz liegt näher";

/** The stated reason of a proposed line, or null for a code the database does not return. */
export function lineReasonText(reason: string, knownVisits: number | null, byDistance = false): string | null {
  const text = DAY_PLAN_REASONS[reason];
  if (!text) return null;
  const n = knownVisits ?? 0;
  const base = reason === "knows_client" ? `${text} (${n} ${n === 1 ? "Besuch" : "Besuche"})` : text;
  // Only the two tiers where distance may decide (plan3_choose): a primary nurse or deputy line never carries it.
  return byDistance === true && (reason === "knows_client" || reason === "free_capacity")
    ? `${base} · ${DAY_PLAN_BY_DISTANCE}`
    : base;
}

/** "kein Vorschlag" with the limit the closest member failed. */
export function lineNotFoundText(code: string): string {
  return DAY_PLAN_NOT_FOUND[code] ?? "kein Vorschlag";
}

/**
 * The text for a refused `propose_day_plan` call. HD-TXT-F3 (UXR-329 (b)): `nothing_open` names the asked day
 * («Am 07.12.2026 ist kein Einsatz offen.»), so it is never read as the day the page shows; without a valid ISO date
 * the old wording stays.
 */
export function dayPlanRefusalText(reason: string, date?: string): string {
  if (reason === "nothing_open" && date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [y, m, d] = date.split("-");
    return `Am ${d}.${m}.${y} ist kein Einsatz offen.`;
  }
  return REFUSALS[reason] ?? UNAVAILABLE;
}

/**
 * HD-TXT-F2 (UXR-323; wording `uxa` UXR-323, conditions `cra` CLINICAL_GOVERNANCE 2026-11-29 answer 5, CGR-137): the
 * status line when the request left out visits of a take. Only the number: no person, take, order, client or time.
 * Null for 0 (no line).
 */
export function heldByTakeLine(count: number, otherDay?: string | null): string | null {
  if (!Number.isInteger(count) || count < 1) return null;
  const line = count === 1
    ? "1 Einsatz gehört zu einer laufenden Übernahme und bleibt bei der übernehmenden Person."
    // HD-TXT-F3 (CGR-296 (a)): the count is per team and day and may hold visits of several takes and persons, so the
    // plural names each visit with its own take and person. HD-TXT-F4 (UXR-361): two sentences, so the singular «ihn»
    // has its own singular subject («Jeder»).
    : `${count} Einsätze gehören je zu einer laufenden Übernahme. Jeder bleibt bei der Person, die ihn übernommen hat.`;
  // HD-TXT-F4 (CGR-312): after a refusal the count belongs to the ASKED day, which may not be the day the page shows;
  // then the line names that day in the same form as the refusal («Am 07.12.2026 ist kein Einsatz offen.»).
  const m = otherDay ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(otherDay) : null;
  return m ? `Am ${m[3]}.${m[2]}.${m[1]}: ${line}` : line;
}

/** PLAN3-9: the confirm button names its count; there is no bulk label without one. */
export function confirmButtonLabel(count: number): string {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("a ticked list of at least one line is required");
  }
  return `${count} ${count === 1 ? "Zuteilung" : "Zuteilungen"} bestätigen`;
}

/** PLAN3-10: "Tagesvorschlag eingeschaltet am <Datum>" from an ISO date, never with a name. */
export function switchedOnLine(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  return `Tagesvorschlag eingeschaltet am ${m[3]}.${m[2]}.${m[1]}`;
}

/**
 * PLAN3-14 (ADR-146, `cra` CGR-136): on the day-load line of a member who also has visits that day in
 * another team (cover or a second membership). Only that they exist: no count, no client, no time.
 * Wording `uxa` UXR-98 (1) (2026-11-05 19:50): the minutes on the same line count this team only, so the fact says
 * that it is not counted there.
 */
export function otherTeamVisitsLine(hasOtherTeamVisits: boolean | null): string | null {
  return hasOtherTeamVisits === true ? "Dazu Einsätze in anderen Teams, hier nicht mitgezählt." : null;
}

/**
 * TEAM-AUTOPLAN-1 R5: the refusals of «Woche jetzt vorschlagen» (`public.propose_week`, 0213). `agent_off`,
 * `agent_stopped` and `team_off` read as for the day request; `too_soon` (per-team repeat limit, 60 seconds) and
 * `failed` are Engineering's texts, open for `uxa` at the gate window.
 */
const WEEK_REFUSALS: Readonly<Record<string, string>> = {
  agent_off: UNAVAILABLE,
  agent_stopped: UNAVAILABLE,
  team_off: REFUSALS.team_off,
  too_soon: "Die Woche wurde eben erst vorgeschlagen. Bitte in einer Minute noch einmal.",
  failed: "Die Woche konnte nicht vorgeschlagen werden. Die bisherigen Vorschläge bleiben.",
};

export const WEEK_REFUSAL_CODES: readonly string[] = Object.keys(WEEK_REFUSALS);

export function weekRefusalText(reason: string): string {
  return WEEK_REFUSALS[reason] ?? UNAVAILABLE;
}
