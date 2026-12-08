// TEAM-AUTOPLAN-3 R6 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md): the two-state result after an absence in the
// «Ich kann nicht arbeiten» dialog on /field. State 1 at once from record_absence (`released`); state 2 from the second
// command public.propose_after_absence (migration 0220). Pure helpers, no person name, no client name, counts only.
// Wording: PROPOSED by `eng`; `uxa` decides it at the gate.

export const PROPOSAL_STATES = ["ok", "team_off", "agent_off", "agent_stopped", "failed", "nothing_open"] as const;
export type ProposalState = (typeof PROPOSAL_STATES)[number];

/** Counts of the caller's released visits still open after the proposal run (propose_after_absence). */
export type AfterAbsence = {
  proposal: ProposalState;
  /** window +1..+7: a current line names a colleague */
  proposed: number;
  /** window +1..+7: no named line */
  without: number;
  /** day 0: never a named line in this slice (po decision 1) */
  today: number;
  /** after day +7: the night run proposes them when they enter the window (po decision 2) */
  later: number;
};

/** What the dialog knows about the second command. */
export type ProposalView =
  | { kind: "pending" }
  | { kind: "done"; result: AfterAbsence }
  /** the command threw, was refused or never answered: nothing is lost, the night run is the next try (R4) */
  | { kind: "not_run" };

function count(v: unknown): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** The jsonb of propose_after_absence as counts, or null when it is not a complete answer (fail closed: «not run»). */
export function afterAbsenceOf(data: unknown): AfterAbsence | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  if (d.result !== "ok") return null;
  const proposal = PROPOSAL_STATES.find((s) => s === d.proposal);
  const proposed = count(d.proposed);
  const without = count(d.without);
  const today = count(d.today);
  const later = count(d.later);
  if (!proposal || proposed === null || without === null || today === null || later === null) return null;
  return { proposal, proposed, without, today, later };
}

/** `released` of a record_absence result (caller's teams only, ABS1-N1); 0 when missing or not a whole number. */
export function releasedOf(data: unknown): number {
  if (data && typeof data === "object" && "released" in data) {
    return count((data as { released: unknown }).released) ?? 0;
  }
  return 0;
}

/** `absence_id` (the absence group) of a record_absence result, or null (a replay returns none: no second run). */
export function absenceIdOf(data: unknown): string | null {
  if (data && typeof data === "object" && "absence_id" in data) {
    const v = (data as { absence_id: unknown }).absence_id;
    if (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v)) return v;
  }
  return null;
}

const visits = (n: number) => (n === 1 ? "1 Einsatz" : `${n} Einsätze`);

/** State 1, at once: how many visits the absence released into the team. Null at 0 (nothing to say). */
export function releasedLine(released: number): string | null {
  if (!Number.isInteger(released) || released <= 0) return null;
  return `${visits(released)} freigegeben: ${released === 1 ? "er ist" : "sie sind"} jetzt im Team offen.`;
}

/**
 * State 2: the proposal, in words. Never a spinner without words; a failed or not-run proposal says so and names the
 * night as the next try (R4). Switch or agent off: the visits stay open, no silent deputy (po decision 3).
 */
export function proposalLines(view: ProposalView): string[] {
  if (view.kind === "pending") return ["Vorschlag wird erstellt …"];
  if (view.kind === "not_run") {
    return ["Kein Vorschlag erstellt: die Verbindung oder der Vorschlag ist fehlgeschlagen. Nächster Versuch heute Nacht; bis dahin bleiben die Einsätze im Team offen."];
  }
  const r = view.result;
  const lines: string[] = [];
  switch (r.proposal) {
    case "ok":
      lines.push(`Vorschlag erstellt für ${visits(r.proposed)}, ${r.without} ohne Vorschlag (nächste 7 Tage).`);
      break;
    case "nothing_open":
      lines.push("In den nächsten 7 Tagen ist kein freigegebener Einsatz mehr offen.");
      break;
    case "team_off":
      lines.push("Kein Vorschlag: der Tagesvorschlag ist für euer Team ausgeschaltet. Die Einsätze bleiben im Team offen.");
      break;
    case "agent_off":
    case "agent_stopped":
      lines.push("Kein Vorschlag: Vorschlag zurzeit nicht verfügbar. Die Einsätze bleiben im Team offen.");
      break;
    case "failed":
      lines.push("Kein Vorschlag erstellt: der Vorschlag ist fehlgeschlagen. Nächster Versuch heute Nacht; bis dahin bleiben die Einsätze im Team offen.");
      break;
  }
  if (r.today > 0) lines.push(`${visits(r.today)} heute: kein Vorschlag, bitte unter «Offen im Team» übernehmen.`);
  if (r.later > 0) lines.push(`${visits(r.later)} nach den nächsten 7 Tagen: Vorschlag in der Nacht, wenn der Tag näher kommt.`);
  return lines;
}
