// TEAM-HYDRATE H4: wording PROPOSED by `eng` in the existing load-error style (brief H4: «Wording by `uxa`»); `uxa`
// decides the final words at the gate. One place for every route that shows the stale-view line.

/** A load of the route failed after this tab committed a write: the write stands, the view is old. */
export const STALE_VIEW_SAVED = "Deine Änderung wurde gespeichert.";
/** The view on screen is not the current state. */
export const STALE_VIEW_LINE = "Die Ansicht ist nicht aktuell.";
/** FIELD-TEXT-KEEP (UXR-441, words from the brief): after a saved step, while the error page of /field reloads by itself. */
export const STALE_VIEW_RELOADING = "Die Ansicht wird neu geladen …";
/** A load of the route failed and no write of this tab is known: nothing is claimed about saving. */
export const LOAD_FAILED_LINE = "Die Ansicht konnte nicht geladen werden.";
/** The one action: a full reload of the current address. */
export const STALE_VIEW_RELOAD = "Erneut laden";

/** The offer card after its decision committed, until the refreshed list removes it (never the open card again). */
export const OFFER_TAKEN_LINE = "Fall übernommen. Gespeichert.";
export const OFFER_DECLINED_LINE = "Abgelehnt. Gespeichert.";

/** A write command whose answer never arrived (network or server failure): whether it was saved is not known. */
export const WRITE_UNKNOWN_LINE = "Keine Antwort vom Server. Ob gespeichert wurde, zeigt die Ansicht nach dem Neuladen.";

/** Seconds after a committed write before the card says the view is not current (same value as H1, `uxa` to confirm). */
export const STALE_AFTER_WRITE_SECONDS = 8;
