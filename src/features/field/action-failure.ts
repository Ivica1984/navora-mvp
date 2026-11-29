// FIELD-ERR-F1 (STG-SIG-1; PO amendment 2026-11-29 14:39: CGR-297 (1)–(5), AUT-256, AUT-258): one shared handling of a
// /field server action that throws instead of answering (network cut, version swap during a deploy). Fixed, checkable
// rule; no AI.
//
// A thrown action does NOT prove that nothing was saved: the response may be lost after the database committed, and
// `signAtCompletion` makes two calls (summary, then signature). So the text never states an outcome; the stored status
// on the card, reloaded from the server, is what counts (CGR-297 (1)). «Bericht abgeschlossen» still comes only from
// the stored status (CGR-02, CGR-297 (5)); nothing here is optimistic and nothing retries in the background.

export type FieldActionResult = { ok: boolean; error?: string };

export type FieldActionOutcome =
  | { kind: "done" }
  | { kind: "refused"; error: string }
  | { kind: "interrupted" };

/** The action ran and answered (done or refused), or it threw and its result is unknown (interrupted). */
export async function settleFieldAction(call: () => Promise<FieldActionResult>, refusedFallback: string): Promise<FieldActionOutcome> {
  let result: FieldActionResult;
  try {
    result = await call();
  } catch {
    return { kind: "interrupted" };
  }
  if (result && result.ok === true) return { kind: "done" };
  return { kind: "refused", error: result?.error ?? refusedFallback };
}

/** The report actions on the /field card; each names what may or may not have happened. */
export type ReportActionKind = "create" | "edit" | "correct" | "sign" | "withdraw" | "return" | "countersign";

const UNCONFIRMED: Record<ReportActionKind, string> = {
  create: "der Entwurf angelegt",
  edit: "der Entwurf gespeichert",
  correct: "die neue Fassung angelegt",
  sign: "unterschrieben",
  withdraw: "die Korrektur zurückgezogen",
  return: "der Bericht zurückgegeben",
  countersign: "gegengezeichnet",
};

/**
 * CGR-297 (1) and (4): shown while the card still shows the state it had when the action threw. It claims no result and
 * names the way out when the reload itself did not arrive. Final wording `uxa`, confirmation `cra` (gate).
 */
export function interruptedText(kind: ReportActionKind): string {
  return `Verbindung unterbrochen. Ob ${UNCONFIRMED[kind]} wurde, ist nicht bestätigt. Massgeblich ist der Status oben. Ändert er sich nicht, bitte Seite neu laden.`;
}

/** Shown once the card holds a newer stored state than at the failure: the status above is the reloaded one. */
export const INTERRUPTED_RELOADED_TEXT = "Die Verbindung war unterbrochen. Der Status oben ist neu geladen.";

/** The label of the button in the interrupted message (a full page load, chosen by the person). */
export const RELOAD_PAGE_LABEL = "Seite neu laden";

/**
 * The stored facts of a report the message depends on. When this key differs from the one taken at the failure, the
 * server answered the refresh with a different stored state, so the «not confirmed» text would be stale.
 */
export function reportStateKey(report: {
  report_id?: string | null;
  version?: number | null;
  status?: string | null;
  signed_at?: string | null;
  countersigned_at?: string | null;
  // R-1 (LEAVE1-11, migration 0075): a return while the performer is unavailable changes only these two fields.
  returned?: boolean | null;
  returned_at?: string | null;
  summary?: string | null;
} | null): string {
  if (!report) return "none";
  return JSON.stringify([
    report.report_id ?? "",
    report.version ?? "",
    report.status ?? "",
    report.signed_at ?? "",
    report.countersigned_at ?? "",
    report.returned === true,
    report.returned_at ?? "",
    report.summary ?? "",
  ]);
}

/** Which text the card shows for an interruption raised at `failedKey`, given the card's current stored state. */
export function interruptionMessage(kind: ReportActionKind, failedKey: string, currentKey: string): { text: string; reloaded: boolean } {
  return failedKey === currentKey ? { text: interruptedText(kind), reloaded: false } : { text: INTERRUPTED_RELOADED_TEXT, reloaded: true };
}
