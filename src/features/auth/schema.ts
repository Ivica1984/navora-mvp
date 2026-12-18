import { z } from "zod";

// Pure input schema for the sign-in action — unit-tested.
export const signInSchema = z.object({
  // Normalise first, then validate: in zod 4, z.email().trim() would validate
  // the untrimmed value (checks run in chain order).
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
});

export type SignInState = { error: string | null };

/** One message for every failure, so the form does not reveal which accounts exist. */
export const SIGN_IN_FAILED = "Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.";

/** SIGN-IN-WAIT: how often «Erneut laden» on /start did not find her start page either. */
export type StartState = { failed: number };

// Words of the contract (briefs/SIGN-IN-WAIT.md), the same for clients and staff, so without «du»; `again` and `loading`
// PROPOSED by `eng`. `uxa` confirms them at the gate. No cause is named, because the app does not know it.
export const START_NOT_LOADED = {
  signedIn: "Die Anmeldung hat funktioniert.",
  line: "Die Startseite konnte nicht geladen werden.",
  again: "Auch dieses Mal konnte sie nicht geladen werden.",
  reload: "Erneut laden",
  loading: "Wird geladen …",
  // SIGN-IN-WAIT-F1 (ADR-275), PROPOSED by `eng`; `uxa` decides the words at the gate, `cra` the sentence `otherWay`.
  /** After about 3 s of waiting, outside the alert. START_WAIT_MAX_S covers both limits of src/lib/auth/home.ts. */
  slow: "Das kann bis zu 15 Sekunden dauern.",
  /** From the second time the page could not be loaded. Names no number and no person: whom she calls is UNKNOWN. */
  otherWay: "Wer heute Einsätze hat, arbeitet nach dem Vorgehen weiter, das im Team für einen Ausfall der App vereinbart ist.",
  signOut: "Abmelden",
  signingOut: "Abmeldung läuft …",
  /** The app itself did not answer: nothing was deleted, so this device is still signed in. */
  signOutNoAnswer: "Die Abmeldung hat keine Antwort erhalten. Auf diesem Gerät ist die Anmeldung noch aktiv.",
} as const;

/** Longest wait of «Erneut laden» in seconds, rounded up with a margin; a unit test holds it above both limits. */
export const START_WAIT_MAX_S = 15;

/** SIGN-IN-WAIT-F1, on /login: this device is signed out, but Supabase did not confirm the end on the server. */
export const SIGN_OUT_UNCONFIRMED_LINE =
  "Auf diesem Gerät bist du abgemeldet. Ob deine Sitzung auch auf dem Server beendet wurde, konnte nicht bestätigt werden.";
