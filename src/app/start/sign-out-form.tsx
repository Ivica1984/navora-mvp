"use client";

import { useRef, useState, type FormEvent } from "react";
import { START_NOT_LOADED } from "@/features/auth/schema";
import { LOGIN_PATH } from "@/lib/auth/paths";
import { forgetOnSignOut } from "@/lib/ui/unsent-text";
import { SIGN_OUT_CLIENT_LIMIT_MS, SIGN_OUT_FETCH_HEADER, SIGN_OUT_PATH } from "@/lib/auth/sign-out-rules";

// SIGN-IN-WAIT-F1 (ADR-275, UXR-462): «Abmelden» on /start. Before the page's script has loaded, the browser sends the
// form itself and follows the redirect to /login. Afterwards the page sends the same request with its own `fetch`: it
// leaves at once, also while «Erneut laden» waits (that is a server action, and Next.js sends one at a time), the button
// says at once that the sign-out runs, and if the app does not answer, the page says that she is still signed in on this
// device. Only when the app answered does the page open /login; the answer has already deleted the session cookies.
type SignOutState = "idle" | "leaving" | "noAnswer";

export default function SignOutForm() {
  const [state, setState] = useState<SignOutState>("idle");
  const leaving = useRef(false);

  async function leave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (leaving.current) return; // a second tap sends nothing
    leaving.current = true;
    forgetOnSignOut(); // SIGNED-OUT-SAID (ADR-278): what she typed goes before the request is sent
    setState("leaving");
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), SIGN_OUT_CLIENT_LIMIT_MS);
    try {
      const answer = await fetch(SIGN_OUT_PATH, {
        method: "POST",
        headers: { [SIGN_OUT_FETCH_HEADER]: "1" },
        credentials: "same-origin",
        cache: "no-store",
        signal: stop.signal,
      });
      if (!answer.ok) throw new Error(`sign-out ${answer.status}`);
      window.location.replace(LOGIN_PATH); // never an address from the answer
    } catch {
      leaving.current = false;
      setState("noAnswer");
    } finally {
      clearTimeout(timer);
    }
  }

  const busy = state === "leaving";
  return (
    <form method="post" action={SIGN_OUT_PATH} onSubmit={leave} className="grid gap-2">
      {state === "noAnswer" && (
        <p role="alert" className="rounded-xl border border-red-700 bg-red-50 p-3 text-sm font-semibold text-red-900">
          {START_NOT_LOADED.signOutNoAnswer}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        className="min-h-11 w-full rounded-lg border border-stone-400 px-4 text-sm font-semibold text-stone-900 aria-disabled:opacity-70"
      >
        {busy ? START_NOT_LOADED.signingOut : START_NOT_LOADED.signOut}
      </button>
    </form>
  );
}
