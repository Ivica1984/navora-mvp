// FIELD-NO-NET (brief docs/agents/briefs/FIELD-NO-NET.md; UXR-444 #2694): /field does not leave the page while Yunelora
// cannot be reached. Fixed, checkable rule; no AI.
//
// Why: when Next.js cannot read a page it falls back to a normal page load. Without a connection that is the browser's
// own error page, and everything she typed is gone.
//
// The rule:
//   1. Before /field reads itself again, or follows a link, it asks one small question: does Yunelora answer?
//   2. An answer: the read starts as before. No answer within the limit: nothing starts, the page stays and says so.
//   3. She can try again, stay, or leave anyway. Nothing is tried again by itself and nothing is ever sent.
//
// «No answer» can also mean that the app is slow or restarting, so nothing here (and no text) claims that her phone has
// no reception, and nothing says whether an earlier step was saved. `navigator.onLine` is not used: it can be true on a
// connection that does not work.

/** A screen timing: how long the page waits for the answer before it stays. */
export const REACH_LIMIT_MS = 5_000;

/**
 * Does Yunelora answer? Only its own answer counts: an error page of the host or the sign-in page of a public Wi-Fi also
 * answers, and a read would then leave the page. No cookie is sent, so the question never touches her session.
 */
export async function yuneloraAnswers(limitMs: number = REACH_LIMIT_MS, ask: typeof fetch = fetch): Promise<boolean> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), limitMs);
  try {
    const answer = await ask("/api/version", { cache: "no-store", credentials: "omit", redirect: "error", signal: abort.signal });
    if (!answer.ok) return false;
    const body = (await answer.json()) as { started_at?: unknown } | null;
    return typeof body?.started_at === "string";
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export type ReachIntent = {
  /** `her`: she tapped a reload or a link. `page`: the page reads itself again after a step. */
  by: "her" | "page";
  /** `reload`: this page again. `go`: another page or day. */
  kind: "reload" | "go";
  /** What was about to happen. Runs only after an answer. */
  start: () => void;
  /** The way out without an answer: a normal page load, which empties the memory of the tab. Only on her tap. */
  leave: () => void;
};

export type ReachView = { phase: "idle" | "checking" | "unreachable"; kind: ReachIntent["kind"] };

const IDLE: ReachView = { phase: "idle", kind: "reload" };

export function createReach(answers: () => Promise<boolean> = () => yuneloraAnswers()) {
  let view: ReachView = IDLE;
  let intent: ReachIntent | null = null;
  let turn = 0;
  const listeners = new Set<() => void>();
  const show = (next: ReachView) => {
    if (next.phase === view.phase && next.kind === view.kind) return;
    view = next;
    for (const listener of [...listeners]) listener();
  };
  const reset = () => {
    turn += 1;
    intent = null;
    show(IDLE);
  };

  async function run(next: ReachIntent): Promise<void> {
    if (view.phase === "checking") {
      // One question at a time. Her own tap takes the place of what waits; a read of the page is served by what waits.
      if (next.by === "page") return;
      intent = next;
      show({ phase: "checking", kind: next.kind });
      return;
    }
    const mine = ++turn;
    intent = next;
    show({ phase: "checking", kind: next.kind });
    const reached = await answers();
    if (mine !== turn || !intent) return;
    const waiting: ReachIntent = intent;
    if (!reached) return show({ phase: "unreachable", kind: waiting.kind });
    reset();
    waiting.start();
  }

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    view: (): ReachView => view,
    run: (next: ReachIntent): void => void run(next),
    /** «Erneut versuchen»: the same once more. */
    retry(): void {
      if (view.phase === "unreachable" && intent) void run({ ...intent, by: "her" });
    },
    /** She leaves anyway, after the page told her what is lost. */
    leave(): void {
      const waiting = intent;
      if (view.phase !== "unreachable" || !waiting) return;
      reset();
      waiting.leave();
    },
    /** She stays. */
    stay(): void {
      if (view.phase === "unreachable") reset();
    },
    /** A newer render of the page has arrived, so Yunelora answered; a question still on its way goes on. */
    answered(): void {
      if (view.phase === "unreachable") reset();
    },
    /** /field is no longer on the screen. */
    clear: reset,
  };
}

export type Reach = ReturnType<typeof createReach>;

/** The one of this tab (only /field uses it). */
export const reach: Reach = createReach();

// Words: PROPOSED by `eng`, `uxa` and `cra` decide at the gate.
export const REACH_CHECKING_TEXT = "Yunelora antwortet noch nicht. Bitte einen Moment warten …";
export const REACH_RETRY_LABEL = "Erneut versuchen";
export const REACH_STAY_LABEL = "Schliessen";
export const REACH_BACK_LABEL = "Hier bleiben";
export const REACH_TEXT_KEPT = "Dein Text ist noch da. Er wird nicht von selbst gesendet.";

const WORDS: Record<ReachIntent["kind"], { line: string; leave: string; warning: string; confirm: string }> = {
  reload: {
    line: "Yunelora konnte nicht erreicht werden. Die Seite bleibt offen und zeigt vielleicht nicht den neuesten Stand.",
    leave: "Trotzdem neu laden",
    warning: "Beim Neuladen geht der Text verloren, der noch in einem Feld steht:",
    confirm: "Neu laden, Text verlieren",
  },
  go: {
    line: "Yunelora konnte nicht erreicht werden. Du bleibst deshalb auf dieser Seite.",
    leave: "Trotzdem verlassen",
    warning: "Beim Verlassen geht der Text verloren, der noch in einem Feld steht:",
    confirm: "Verlassen, Text verlieren",
  },
};

export const reachWords = (kind: ReachIntent["kind"]) => WORDS[kind];
