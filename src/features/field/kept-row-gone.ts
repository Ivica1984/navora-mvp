// KEPT-ROW-GONE (UXR-497 medium, CGR-407 S3; TEAM-FOLLOWUPS, founder order #3011). When a list of /field comes back
// without a row she was typing in (someone else settled it meanwhile), the row and her form go; a line at that place
// says so, names the field and the visit time (never her text) and stays until she dismisses it.
// Words PROPOSED by `uxa` (UXR-497); `cra` confirms. Whether her unsent text should be shown once (CGR-407 remedy) is a
// gate question for `uxa` and `cra`: this build follows UXR-497 and shows it not.

export const KEPT_ROW_GONE_TEXT = "Das hat inzwischen jemand anders erfasst. Deine Eingabe wurde nicht gespeichert.";

/** One line: the field and the visit (client and time as the row named them), then the sentence. */
export function keptRowGoneLine(field: string, visit: string): string {
  const where = [field, visit.trim()].filter((p) => p.length > 0).join(" · ");
  return `${where}: ${KEPT_ROW_GONE_TEXT}`;
}
