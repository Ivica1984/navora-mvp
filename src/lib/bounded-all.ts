// READ-COST-2 (brief docs/agents/briefs/READ-COST-2.md, ADR-290): one page open must not fill the database pool by itself.
//
// Before, /field started about 23 reads at once and /team 17, while PostgREST on navora-staging keeps 11 connections.
// Every read was fast in a quiet minute; the stall was a queue (AUT-430 (1), AUT-436). `boundedAll` runs the same reads,
// unchanged, with at most `limit` in flight, in the order given (the safety-first group first). Fixed rule; no AI.
//
// The rules (P1, P2 of the brief):
//   1. Each task is a function, so a read starts (and its own time limit with it) only when it gets a slot, never while it
//      waits for one. A read never shows «unavailable» only because it waited.
//   2. Every task runs, whatever another task did: none is dropped, skipped or cached.
//   3. The results keep the order of the tasks.
//   4. If a task rejects, the whole call rejects with the first rejection, as `Promise.all` did, but only after every task
//      has settled, so no read is left running behind an error page and every rejection is handled.
//
// READ-COST-2-F1a (brief docs/agents/briefs/READ-COST-2-F1.md, Q1, Q3; AUT-437 (c), CGR-415): a call with a label logs,
// once, after every task settled, one platform-level line `page.reads_settled`: page and group (fixed values), reads,
// limit, total_ms (call to last settle), longest_wait_ms (call to a task's slot start, the longest), slowest_ms (the
// longest single read), unavailable (reads that rejected or answered with a visible fallback: `null` or
// `{ unavailable: true }`; a fallback that is an empty list cannot be told apart and is not counted, so the number is a
// lower bound). Counts and whole milliseconds only; no person, team, visit or row field. The times are a server-side
// lower bound of the time until she sees anything, never «what she sees» (Q1). The line never changes a result: a
// failing logger is swallowed. An unlabelled call logs nothing.

import { logEvent, READ_GROUPS, READ_PAGES } from "@/lib/log";

/** At most this many reads of one page open are in flight at once. Changed only with `po`'s word after a measured window. */
export const PAGE_READS_AT_ONCE = 4;

/** Which page open and which read group a `boundedAll` call is (READ-COST-2-F1a). */
export type ReadsLabel = { page: (typeof READ_PAGES)[number]; group: (typeof READ_GROUPS)[number] };

const now = () => performance.now();

function answeredWithFallback(value: unknown): boolean {
  return value === null || (typeof value === "object" && (value as { unavailable?: unknown }).unavailable === true);
}

type Task = () => PromiseLike<unknown>;
type Results<T extends readonly Task[]> = { -readonly [I in keyof T]: Awaited<ReturnType<T[I]>> };

export async function boundedAll<const T extends readonly Task[]>(
  tasks: T,
  limit: number = PAGE_READS_AT_ONCE,
  label?: ReadsLabel,
): Promise<Results<T>> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`boundedAll: limit must be a whole number of at least 1, got ${limit}`);
  const results = new Array<unknown>(tasks.length);
  let firstError: { error: unknown } | null = null;
  let next = 0;
  const calledAt = now();
  let longestWait = 0;
  let slowest = 0;
  let unavailable = 0;

  // One lane takes the next task as soon as its previous one settled; `limit` lanes run side by side.
  const lane = async () => {
    while (next < tasks.length) {
      const i = next++;
      const startedAt = now();
      longestWait = Math.max(longestWait, startedAt - calledAt);
      try {
        results[i] = await tasks[i]();
        if (answeredWithFallback(results[i])) unavailable += 1;
      } catch (error) {
        unavailable += 1;
        firstError ??= { error };
      }
      slowest = Math.max(slowest, now() - startedAt);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, lane));
  if (label) {
    try {
      logEvent("info", "page.reads_settled", {
        page: label.page,
        group: label.group,
        reads: tasks.length,
        limit,
        total_ms: Math.round(now() - calledAt),
        longest_wait_ms: Math.round(longestWait),
        slowest_ms: Math.round(slowest),
        unavailable,
      });
    } catch {
      // A log line never changes what the page gets (READ-COST-2-F1a).
    }
  }
  if (firstError) throw (firstError as { error: unknown }).error;
  return results as Results<T>;
}

type NamedResults<T extends Record<string, Task>> = { -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> };

/**
 * READ-COST-2-F1b (scope 1): `boundedAll` over named reads. The reads start in the order the names are written (object
 * key order; a name must not be a whole number, which JavaScript would sort first, so the function refuses it), and each
 * result comes back under its own name, so a later change of the start order can never swap two results silently.
 * Same bound, same rules 1 to 4, same `page.reads_settled` line as `boundedAll`.
 */
export async function boundedNamed<const T extends Record<string, Task>>(
  tasks: T,
  limit: number = PAGE_READS_AT_ONCE,
  label?: ReadsLabel,
): Promise<NamedResults<T>> {
  const names = Object.keys(tasks);
  const numeric = names.find((n) => /^(0|[1-9]\d*)$/.test(n));
  if (numeric !== undefined) throw new RangeError(`boundedNamed: a read name must not be a whole number, got ${numeric}`);
  const values = await boundedAll(names.map((n) => tasks[n]), limit, label);
  return Object.fromEntries(names.map((n, i) => [n, values[i]])) as NamedResults<T>;
}
