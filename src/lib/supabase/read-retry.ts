import { logEvent } from "@/lib/log";
import { failEmpty404, logAnswerWithoutCode } from "./answer-log";
import { REPEATABLE_READS } from "./repeatable-reads";

// READ-RETRY (ADR-253): one lost connection while a page loads must not show an error page.
//
// supabase.rpc() sends POST, and the library repeats only GET. This fetch repeats a database read once, and only when
// NO answer arrived at all: fetch itself failed, so there is no status and no header. Any answer (57014, 42501, a
// gateway 502) is passed on and never repeated. Only functions on the fixed list REPEATABLE_READS are repeated; a write
// never is, because a lost answer does not tell whether it was saved. The repeat is the identical request: same user
// token, same function, same body, still POST, so access rules are unchanged and no id moves into a URL.
//
// Waiting time: only a connection lost within QUICK_LOSS_MS is repeated, so a long wait on a stalled host is never
// doubled. All repeats of one client share one window that starts with the first loss. requireUser() keeps one client per
// page render, so repeats add at most REPEAT_WINDOW_MS to a page, however many reads were lost.

/** A connection lost later than this after the start of the call is not repeated. */
export const QUICK_LOSS_MS = 3_000;
/** Pause before the repeat, so closed connections leave the pool. */
export const REPEAT_PAUSE_MS = 250;
/** All repeats of one client must be answered within this time after its first loss. Longer than the 8 s statement limit. */
export const REPEAT_WINDOW_MS = 10_000;

const RPC_PATH = /\/rest\/v1\/rpc\/([a-z0-9_]+)$/;
const REST_PATH = /\/rest\/v1\//;
const urlOf = (input: RequestInfo | URL): string => (input instanceof Request ? input.url : String(input));

function rpcName(input: RequestInfo | URL, init?: RequestInit): string | null {
  if (init?.method !== "POST" || input instanceof Request) return null;
  return RPC_PATH.exec(new URL(input).pathname)?.[1] ?? null;
}

/** A fetch for one server client. `send` is replaced only in tests. */
export function createReadRetryFetch(send: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  let windowEnd: number | null = null;

  return async (input, init) => {
    const op = rpcName(input, init);
    if (op === null) return REST_PATH.test(urlOf(input)) ? failEmpty404(await send(input, init)) : send(input, init); // EMPTY-404

    const start = Date.now();
    try {
      return logAnswerWithoutCode(await send(input, init), op, start, init?.signal);
    } catch (lost) {
      if (init?.signal?.aborted) throw lost; // given up by the caller, not lost
      const lostAt = Date.now();
      const log = (code: string, status?: number) =>
        logEvent("warn", "db.no_answer", { op, code, status, durationMs: Date.now() - start });

      const listed = REPEATABLE_READS.has(op) && (init?.body == null || typeof init.body === "string");
      if (listed) windowEnd ??= lostAt + REPEAT_WINDOW_MS;
      const left = (windowEnd ?? 0) - lostAt - REPEAT_PAUSE_MS;
      if (!listed || lostAt - start > QUICK_LOSS_MS || left <= 0) {
        log("NOT_REPEATED");
        throw lost;
      }

      await new Promise((done) => setTimeout(done, REPEAT_PAUSE_MS));
      // The limit ends when the answer arrives; reading its body is as today.
      const limit = new AbortController();
      const timer = setTimeout(() => limit.abort(), left);
      try {
        const signal = init?.signal ? AbortSignal.any([init.signal, limit.signal]) : limit.signal;
        const answer = await send(input, { ...init, signal });
        log(answer.ok ? "REPEAT_OK" : "REPEAT_ERROR", answer.status);
        return logAnswerWithoutCode(answer, op, start, init?.signal);
      } catch {
        log("REPEAT_LOST");
        throw lost; // the first error, so the page behaves exactly as without a repeat
      } finally {
        clearTimeout(timer);
      }
    }
  };
}
