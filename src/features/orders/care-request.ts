// AG-2 S3 (contract docs/engineering/contract-drafts/AG-2.md §1, §3; FE-175 (b), AG-Q1, AG-Q5): which care request a
// client kind may send on /order, the locked options (FE-175 (d): visibly blocked, refused in the database too), and the
// words for the state and for each refusal. Pure rules, no I/O; the database decides (`request_care_at_home`).
// Fixed rules, no model. Wording PROPOSED for `uxa`; the two locked sentences also for `lca` and `cra`.

export type CareRequestKind = "self" | "hospital_discharge";

export type CareRequestSection =
  | { state: "none" }
  | { state: "open"; kind: CareRequestKind; title: string; lead: string; locked: string[] };

/** AG-Q2 (`lca`): a request for another person stays closed until the representation basis is decided. */
export const REPRESENTATION_LOCKED =
  "Für eine andere Person anfragen (Angehörige, Beistand): noch gesperrt. Die nötige Vertretungsgrundlage ist rechtlich noch offen.";
/** Acute and transitional care after a hospital stay needs a medical order with a nurse in hospital; open with `cra`/`lca`. */
export const ACUTE_TRANSITIONAL_LOCKED =
  "Akut- und Übergangspflege: noch gesperrt. Die Regel dazu ist fachlich und rechtlich noch offen.";
/** The assessment-first rule the database already enforces (plan_visit, generate_case_plan). */
export const ASSESSMENT_FIRST =
  "Vor dem ersten Pflegeeinsatz klärt eine Pflegefachperson den Bedarf bei Ihnen zu Hause ab.";

/** The care request section per client kind (T-1): household asks for herself, a hospital ward reports a discharge. */
export function careRequestSection(clientKind: string): CareRequestSection {
  if (clientKind === "household") {
    return {
      state: "open",
      kind: "self",
      title: "Pflege zu Hause anfragen",
      lead: `Sie fragen für sich selbst an. ${ASSESSMENT_FIRST}`,
      locked: [REPRESENTATION_LOCKED],
    };
  }
  if (clientKind === "hospital_ward") {
    return {
      state: "open",
      kind: "hospital_discharge",
      title: "Austritt nach Hause melden",
      lead: "Melden Sie einen Austritt nach Hause. Die Teams der Region übernehmen nach einer Bedarfsabklärung durch eine Pflegefachperson.",
      locked: [ACUTE_TRANSITIONAL_LOCKED],
    };
  }
  // `home` and any unknown kind: no care request path (fail closed).
  return { state: "none" };
}

export const CARE_STATE_WORD: Record<string, string> = {
  received: "Eingegangen",
  in_review: "In Prüfung",
  case_opened: "Fall eröffnet",
  // AG-2 (migration 0260): the case this request became is closed. No reason is shown. Wording PROPOSED, for `uxa`.
  case_closed: "Fall abgeschlossen",
  closed: "Abgeschlossen",
  // AG-2 (migration 0263): she withdrew the request before it became a case. Wording PROPOSED, for `uxa`.
  withdrawn: "Zurückgezogen",
};

/** A state the page does not know is never shown as a known one. */
export function careStateWord(state: string): string {
  return CARE_STATE_WORD[state] ?? "Stand unbekannt";
}

const PROBLEM_TEXT: Record<string, string> = {
  urgency: "Bitte die Dringlichkeit wählen.",
  missing_start: "Bitte den gewünschten Beginn angeben.",
  start_in_past: "Der gewünschte Beginn liegt in der Vergangenheit.",
  missing_postcode: "Bitte die Postleitzahl des Einsatzorts wählen.",
  postcode_not_in_list: "Diese Postleitzahl ist nicht in der Liste.",
  postcode_outside_regions: "Diese Postleitzahl liegt ausserhalb der Regionen Ihres Kontos.",
};

const REASON_TEXT: Record<string, string> = {
  representation_open: REPRESENTATION_LOCKED,
  kind_not_allowed: "Für dieses Auftraggeber-Konto ist diese Anfrage nicht freigegeben.",
  // AG-2 `no_intake` (migration 0259): nobody in the organisation can take the request at intake; nothing was sent.
  // Wording PROPOSED, for `uxa`.
  no_intake: "Die Anfrage wurde nicht gesendet: Zurzeit kann niemand Ihre Anfrage entgegennehmen. Bitte rufen Sie die Organisation an.",
};

export function careProblemText(problem: string): string {
  return PROBLEM_TEXT[problem] ?? "Bitte die Angaben prüfen.";
}

/** Words for a refused or failed send; a refusal without a known reason never names one. */
export function careRefusalText(reason: string | undefined): string {
  // An empty reason is no reason: `"" ?? fallback` would keep the empty string and show an empty line.
  return (reason ? REASON_TEXT[reason] : undefined) ?? "Anfrage nicht gesendet: Ihr Zugang ist diesem Konto nicht zugeordnet.";
}

/**
 * AG-2 withdrawal (migration 0263): she may withdraw her own request only while it has no case (received, in review).
 * The database decides again under the row lock (`withdraw_care_request`); this only chooses whether to offer it.
 */
export function canWithdrawCareRequest(state: string): boolean {
  return state === "received" || state === "in_review";
}

const WITHDRAW_REASON_TEXT: Record<string, string> = {
  // Operations opened a case in the meantime: the case is their record now; closing it is theirs (close_case).
  case_opened: "Nicht zurückgezogen: Für diese Anfrage wurde bereits ein Fall eröffnet. Bitte rufen Sie die Organisation an.",
  not_open: "Nicht zurückgezogen: Die Anfrage ist nicht mehr offen.",
};

/** Words for a refused or failed withdrawal; it never reads as if the request were withdrawn. Wording PROPOSED, `uxa`. */
export function withdrawRefusalText(reason: string | undefined): string {
  return (reason ? WITHDRAW_REASON_TEXT[reason] : undefined) ?? "Nicht zurückgezogen: Ihr Zugang ist dieser Anfrage nicht zugeordnet.";
}
