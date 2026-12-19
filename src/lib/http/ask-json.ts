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

export async function askJson(
  path: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Record<string, unknown> | typeof SIGNED_OUT | null> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      // Signed out meanwhile: the proxy answers with the way to /login. Not followed: it is no answer to this question.
      redirect: "manual",
      signal,
    });
    if (res.status === 401 || res.type === "opaqueredirect") return SIGNED_OUT;
    if (!res.ok) return null;
    const answer: unknown = await res.json();
    return typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
