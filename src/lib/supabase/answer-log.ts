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

/**
 * EMPTY-404 (TEAM-FOLLOWUPS, founder order #3011): the Supabase library turns a 404 whose body is empty into a success
 * without data (status 204), and a 404 whose body is a JSON array into a success with an empty list. A page would then
 * show «nothing to do» (an empty day) where in truth the read failed. A database function or table that exists never
 * answers like that (PostgREST names a missing one with a code, PGRST202 or 42P01), so such an answer comes from
 * something else on the way and is passed to the library as an error with the code EMPTY_404. Fail closed: the page
 * shows its «nicht geladen» line, never an empty list. Nothing is repeated; the body is never logged.
 */
export const EMPTY_404_CODE = "EMPTY_404";
export const EMPTY_404_BODY = JSON.stringify({
  code: EMPTY_404_CODE,
  message: "404 without a database answer (empty or a list): treated as a failed read",
  details: null,
  hint: null,
});

/** Pure: whether the library would read this answer as a success although it is a 404. */
export function libraryWouldHideFailure(status: number, body: string): boolean {
  if (status !== 404) return false;
  if (body === "") return true;
  try {
    return Array.isArray(JSON.parse(body));
  } catch {
    return false;
  }
}

/** For table reads (no log line of their own): the same answer, with EMPTY-404 applied when the library reads it. */
export function failEmpty404(answer: Response): Response {
  if (answer.status !== 404) return answer;
  const readText = answer.text.bind(answer);
  answer.text = async () => {
    const body = await readText();
    return libraryWouldHideFailure(answer.status, body) ? EMPTY_404_BODY : body;
  };
  return answer;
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
    return libraryWouldHideFailure(answer.status, body) ? EMPTY_404_BODY : body; // EMPTY-404
  };
  return answer;
}
