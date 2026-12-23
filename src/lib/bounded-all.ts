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

/** At most this many reads of one page open are in flight at once. Changed only with `po`'s word after a measured window. */
export const PAGE_READS_AT_ONCE = 4;

type Task = () => PromiseLike<unknown>;
type Results<T extends readonly Task[]> = { -readonly [I in keyof T]: Awaited<ReturnType<T[I]>> };

export async function boundedAll<const T extends readonly Task[]>(tasks: T, limit: number = PAGE_READS_AT_ONCE): Promise<Results<T>> {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`boundedAll: limit must be a whole number of at least 1, got ${limit}`);
  const results = new Array<unknown>(tasks.length);
  let firstError: { error: unknown } | null = null;
  let next = 0;

  // One lane takes the next task as soon as its previous one settled; `limit` lanes run side by side.
  const lane = async () => {
    while (next < tasks.length) {
      const i = next++;
      try {
        results[i] = await tasks[i]();
      } catch (error) {
        firstError ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, lane));
  if (firstError) throw (firstError as { error: unknown }).error;
  return results as Results<T>;
}
