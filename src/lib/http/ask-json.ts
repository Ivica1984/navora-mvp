// QUEUE-READ (ADR-273): how a page asks one of the JSON questions. An ordinary request, so what she taps never waits for
// it. Anything but a plain answer is null or SIGNED_OUT: no connection, a dropped question, a failed read → null.
//
// SIGNED-OUT-SAID (ADR-278): «her session has ended» is its own answer, SIGNED_OUT, so the page can say so and leave,
// instead of «nicht aktualisiert» with client data still on screen. It comes only from a 401 of the question or from the
// proxy's way to /login (the only redirect a question can get). A failed request, a 500 (also when the sign-in service
// did not answer) and anything else stay null: the page never says «abgemeldet» when only the connection failed.
// SIGNED_OUT carries no rows and no fields of an answer, so code that reads `rows` or `leaves` treats it as no answer.

export const SIGNED_OUT: Readonly<{ signedOut: true }> = Object.freeze({ signedOut: true as const });

export function isSignedOut(answer: unknown): answer is typeof SIGNED_OUT {
  return answer === SIGNED_OUT;
}

/**
 * ASK-JSON-LIMIT (C4 of SIGNAL-READ-LIMIT; TEAM-FOLLOWUPS, founder order #3011): no JSON question waits longer than this,
 * whoever asks. One signal interval (30 s), far above the server's own 8 s statement limit, so a question still open
 * then has no useful answer coming: it is given up and answered with null (no answer), as a failed read. The callers'
 * own shorter rules (SIGNAL-READ-LIMIT's tick) stay; this is the floor for every caller, also a future one. A technical
 * bound, no clinical rule; `cra` named it for a look before real persons (load during an outage).
 */
export const ASK_JSON_LIMIT_MS = 30_000;

// AUT-458: the request gets ONE local signal, aborted by the limit or by the caller's signal. No `AbortSignal.any`:
// it is missing before Safari/iOS 17.4, Firefox 124 and Chrome 116, and there it would throw inside the `try`, so every
// question (every safety-signal read) would answer null on a healthy server. Listeners are removed in `finally`.

export async function askJson(
  path: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Record<string, unknown> | typeof SIGNED_OUT | null> {
  const limit = new AbortController();
  const stop = () => limit.abort();
  const timer = setTimeout(stop, ASK_JSON_LIMIT_MS);
  if (signal.aborted) stop();
  else signal.addEventListener("abort", stop, { once: true });
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      // Signed out meanwhile: the proxy answers with the way to /login. Not followed: it is no answer to this question.
      redirect: "manual",
      signal: limit.signal,
    });
    if (res.status === 401 || res.type === "opaqueredirect") return SIGNED_OUT;
    if (!res.ok) return null;
    const answer: unknown = await res.json(); // the limit also covers a body that stops arriving
    return typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}
