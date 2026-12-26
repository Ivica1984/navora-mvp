import { logEvent } from "@/lib/log";

// CI-RED-1216 (ADR-259): a database function answered without a database code leaves one log line with its name and the
// HTTP status. Without it the page's own line has no code, and nobody can say which service answered.
//
//   NO_DB_CODE       error status without a code in the answer, e.g. a gateway 502
//   BODY_LOST        the status arrived, then the connection broke while the body was read
//   BODY_UNREADABLE  good status and complete, but not JSON
//
// An error with a code (57014, 42501, PGRST202) is logged by the page as before and gets no line here. The body is only
// looked at, never logged, changed or read a second time, and nothing is repeated.

type Finding = "NO_DB_CODE" | "BODY_UNREADABLE" | null;

function judge(ok: boolean, body: string): Finding {
  if (ok && body === "") return null; // a function without a result
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return ok ? "BODY_UNREADABLE" : "NO_DB_CODE";
  }
  if (ok) return null;
  const code = (parsed as { code?: unknown } | null)?.code;
  return typeof code === "string" && code !== "" ? null : "NO_DB_CODE";
}

/** Returns the same answer; its text() adds the log line when the library reads the body. */
export function logAnswerWithoutCode(answer: Response, op: string, start: number, signal?: AbortSignal | null): Response {
  const log = (code: string) =>
    logEvent("warn", "db.answer_failed", { op, code, status: answer.status, durationMs: Date.now() - start });
  const readText = answer.text.bind(answer);

  answer.text = async () => {
    let body: string;
    try {
      body = await readText();
    } catch (lost) {
      if (!signal?.aborted) log("BODY_LOST"); // aborted: given up by the caller, not lost
      throw lost;
    }
    const finding = judge(answer.ok, body);
    if (finding) log(finding);
    return body;
  };
  return answer;
}
