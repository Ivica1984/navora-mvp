// SIGNED-OUT-SAID (ADR-278): the words of /login after her session ended elsewhere. PROPOSED for `cra` and `uxa` in the
// gate window (brief: «the signed-out words and the line that names the unsent field»). Never the text she typed.

export const SIGNED_OUT_HEADING = "Du bist abgemeldet";
// UXR-494 (TEAM-FOLLOWUPS): names no reason it does not know (the session may simply have expired overnight) and no
// jargon («Sitzung»). Words PROPOSED by `uxa`, `cra` confirms.
export const SIGNED_OUT_LINE = "Deine Anmeldung ist beendet. Melde dich wieder an, um weiterzuarbeiten.";
// UXR-495 (TEAM-FOLLOWUPS): says that a closed tab or a reload deletes the held text (the clause of UNSENT_HELD_TEXT).
export const SIGNED_OUT_UNSENT_KEPT =
  "Melde dich in diesem Tab wieder an, dann ist der Text wieder da, solange du diesen Tab nicht schliesst oder im Browser neu lädst. Meldet sich hier eine andere Person an, wird er gelöscht.";

/** One unsent field: `what` is its field and visit time (`unsentFieldText`). */
export function signedOutUnsentLine(what: string, state: "typed" | "unsure"): string {
  return state === "unsure"
    ? `Text noch in diesem Tab: ${what}. Ob er gespeichert wurde, ist nicht bestätigt.`
    : `Nicht gespeichert: ${what}.`;
}
