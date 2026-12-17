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
} as const;
