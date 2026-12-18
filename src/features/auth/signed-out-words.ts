// SIGNED-OUT-SAID (ADR-278): the words of /login after her session ended elsewhere. PROPOSED for `cra` and `uxa` in the
// gate window (brief: «the signed-out words and the line that names the unsent field»). Never the text she typed.

export const SIGNED_OUT_HEADING = "Du bist abgemeldet";
export const SIGNED_OUT_LINE =
  "Deine Sitzung ist beendet, zum Beispiel weil du dich auf einem anderen Gerät abgemeldet hast. Melde dich wieder an, um weiterzuarbeiten.";
export const SIGNED_OUT_UNSENT_KEPT =
  "Melde dich in diesem Tab wieder an, dann ist der Text wieder da. Meldet sich hier eine andere Person an, wird er gelöscht.";

/** One unsent field: `what` is its field and visit time (`unsentFieldText`). */
export function signedOutUnsentLine(what: string, state: "typed" | "unsure"): string {
  return state === "unsure"
    ? `Text noch in diesem Tab: ${what}. Ob er gespeichert wurde, ist nicht bestätigt.`
    : `Nicht gespeichert: ${what}.`;
}
