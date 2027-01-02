// FIELD-DEGRADE-1a (ADR-271, CGR-397 (4)): after the start the section is closed. Only when she opens it have its entries
// been shown, and that is reported here. An ordinary request, not a server action, so it never stands in front of the next
// step she taps (OVERLAP-READ). Nothing on the screen depends on the answer: if it is lost, the entries come back at her
// next visit, which is the safe side.
import type { SinceLastEntry } from "./rules";

export const LOOK_BACK_OPENED_PATH = "/api/visits/look-back";

/** The states of a visit that somebody has started; before that the start itself carries what was shown. */
const AFTER_START = new Set(["started", "paused", "completed", "interrupted"]);
export const reportsOpening = (visitStatus: string | null): boolean => AFTER_START.has(visitStatus ?? "");

export const seenKey = (entries: readonly Pick<SinceLastEntry, "id">[]): string => entries.map((e) => e.id).join("\n");

/** True when the database answered, whatever it answered; false when nobody knows, so the next opening asks again. */
export async function reportLookBackOpened(visitId: string, seen: string[]): Promise<boolean> {
  try {
    const res = await fetch(LOOK_BACK_OPENED_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitId, seen }),
      cache: "no-store",
      redirect: "manual",
    });
    return res.ok;
  } catch {
    return false;
  }
}
