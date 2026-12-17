// FIELD-57014a-F1-GUARD-UX (UXR-429): the act named first in the committed line («<Akt> gespeichert. …»), per write site
// and step. One table, so the wording gate changes one file.
//
// Founder instruction 2026-12-10 21:15 Europe/Zurich (live session, answer to `eng`'s question): nouns are proposed for
// every site instead of the button labels of the 14:39 contract, because verb labels give lines like «Speichern
// gespeichert.». Every name below is PROPOSED: wording gate `uxa`; the safety-form names are confirmed by `cra`
// (`SafetyAlertForm` names the category label already on screen; `InterruptionFollowupForm` names «Entscheid», taken
// from its button «Entscheid speichern»). Fixed screen text; no rule, no data, no AI.
import type { FieldStepKind, ReportActionKind } from "./action-failure";

/** /field steps that run through `runFieldStep`. */
export const STEP_ACT: Readonly<Record<FieldStepKind, string>> = {
  depart: "Abfahrt",
  start: "Beginn",
  pause: "Pause",
  resume: "Fortsetzung",
  complete: "Abschluss",
  observe: "Beobachtung",
  correct_time: "Zeitkorrektur",
  move_today: "Verschiebung",
  cancel: "Absage",
  no_show: "Nichtantreffen",
  no_show_outcome: "Ergebnis",
  end_not_completed: "Einsatzende",
  quality_event: "Ereignismeldung",
  quality_status: "Ereignisstatus",
  quality_hold: "Abrechnungssperre",
  accept_cover: "Übernahme",
  withdraw_cover: "Rückgabe",
  take: "Übernahme",
  safety_alert: "Sicherheitshinweis", // not shown: `SafetyAlertForm` names the category label on screen
};

/** /field visit report. */
export const REPORT_ACT: Readonly<Record<ReportActionKind, string>> = {
  create: "Berichtsentwurf",
  edit: "Entwurf",
  correct: "Neue Fassung",
  sign: "Unterschrift",
  withdraw: "Rücknahme",
  return: "Rückgabe",
  countersign: "Gegenzeichnung",
};

/** The other write sites (one entry per act). */
export const WRITE_ACT = {
  absenceRecord: "Abwesenheit",
  absenceShorten: "Verkürzung",
  absenceWithdraw: "Rücknahme",
  interruptionFollowup: "Entscheid",
  reviewTask: "Entscheid",
  gpInformed: "Information",
  continuity: "Bezugspflege",
  carePlanAdd: "Leistung",
  carePlanRetire: "Leistungsende",
  planVisit: "Einsatz",
  plannedVisitMove: "Verschiebung",
  plannedVisitRemove: "Entfernung",
  casePause: "Pausierung",
  casePauseEnd: "Neues Ende",
  caseResume: "Fortsetzung",
  caseClose: "Abschluss",
  caseReopen: "Wiedereröffnung",
  scheduleSet: "Rhythmus",
  planNow: "Planung",
  seriesToggle: "Serie",
  invoiceSend: "Versand",
  invoiceRebuild: "Neuprüfung",
  planReview: "Prüfung",
  assessment: "Bedarfsabklärung",
  assessmentReplace: "Ersatz",
  assessmentConfirm: "Bestätigung",
  assessmentVoid: "Markierung",
} as const satisfies Record<string, string>;
