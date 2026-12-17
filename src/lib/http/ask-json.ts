// QUEUE-READ (ADR-273): how a page asks one of the JSON questions. An ordinary request, so what she taps never waits for
// it. Anything but a plain answer is null: no connection, a dropped question, a failed read, the way to /login.

export async function askJson(path: string, body: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      // Signed out meanwhile: the proxy answers with the way to /login. That is no answer to this question.
      redirect: "manual",
      signal,
    });
    if (!res.ok) return null;
    const answer: unknown = await res.json();
    return typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
