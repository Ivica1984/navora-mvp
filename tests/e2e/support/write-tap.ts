// TEAM-1-F3 F3-3 (PO decision #2269 7479443051): a write tap that sends no request fails at once, with its own
// message, instead of surfacing later as a timeout of a text or row assertion (staging-smoke path 23 step 1 waited
// 20 s for the offer to leave the list after a tap that had been lost before hydration).
//
// Shared by the e2e suite and staging-smoke. Kept free of Playwright imports beyond types, so the timing logic is
// unit-tested with a fake page (tests/unit/write-tap.test.ts).

/** The bounded time between the end of the click and the first write request. The smoke harness grace (3 s). */
export const WRITE_REQUEST_WITHIN_MS = 3_000;

export type RequestLike = { method(): string; url(): string; headers(): Record<string, string>; postData(): string | null };

type PageLike<R extends RequestLike> = {
  on(event: "request", listener: (r: R) => void): unknown;
  off(event: "request", listener: (r: R) => void): unknown;
};

/** A server action POST (header `next-action`). */
export function isServerActionPost(r: RequestLike): boolean {
  return r.method() === "POST" && Boolean(r.headers()["next-action"]);
}

/**
 * The body Next.js sends for a server action called without arguments (React `encodeReply([])`; pinned for the
 * installed Next.js in tests/unit/write-tap.test.ts). Until QUEUE-READ (ADR-273) the two
 * signal reads every 30 s came this way; a background read that does so again is still never taken for a write.
 * Every guarded write takes an argument object (TEAM-1-F3 review F3-R1, #2272 7481635252).
 */
export const NO_ARGUMENT_ACTION_BODY = "[]";

/** A POST that can be the write of a tap: not a server action without arguments (a poll). */
export function isNotArgumentlessAction(r: RequestLike): boolean {
  return !(r.headers()["next-action"] && r.postData() === NO_ARGUMENT_ACTION_BODY);
}

/** A server action POST that carries arguments: the write a button sends, never a background poll. */
export function isWriteActionPost(r: RequestLike): boolean {
  return isServerActionPost(r) && isNotArgumentlessAction(r);
}

export class LostWriteTapError extends Error {
  constructor(label: string, withinMs: number) {
    super(`write tap lost: «${label}» sent no request within ${withinMs} ms after the click (TEAM-1-F3, F3-3)`);
    this.name = "LostWriteTapError";
  }
}

/**
 * Clicks a write button and returns the first write request it sends. The listener is attached before the click, so a
 * request that leaves while the click is still being dispatched is counted; the bound starts when the click has
 * returned, so the time Playwright waits for a button that is disabled until hydration (TEAM-1-F3 (A)) does not count
 * against it.
 */
export async function tapWrite<R extends RequestLike>(
  page: PageLike<R>,
  target: { click(): Promise<unknown> },
  label: string,
  opts: { withinMs?: number; isWrite?: (r: R) => boolean } = {},
): Promise<R> {
  const withinMs = opts.withinMs ?? WRITE_REQUEST_WITHIN_MS;
  const isWrite = opts.isWrite ?? isWriteActionPost;
  let first: R | null = null;
  let wake: (() => void) | null = null;
  const onRequest = (r: R) => {
    if (first === null && isWrite(r)) {
      first = r;
      wake?.();
    }
  };
  page.on("request", onRequest);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await target.click();
    if (first === null) {
      await new Promise<void>((resolve) => {
        wake = resolve;
        timer = setTimeout(resolve, withinMs);
      });
    }
    if (first === null) throw new LostWriteTapError(label, withinMs);
    return first;
  } finally {
    if (timer) clearTimeout(timer);
    page.off("request", onRequest);
  }
}
