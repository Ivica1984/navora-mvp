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
  /** The name of the page a menu item opens, for the line. */
  label?: string;
  /** What was about to happen. Runs only after an answer. */
  start: () => void;
  /** The way out without an answer: a normal page load, which empties the memory of the tab. Only on her tap. */
  leave: () => void;
};

export type ReachView = {
  phase: "idle" | "checking" | "unreachable";
  by: ReachIntent["by"];
  kind: ReachIntent["kind"];
  label?: string;
  /**
   * CGR-376: the last question got no answer, so the page shows an old state. Only a newer render ends this, not her
   * «Hier bleiben» and not an answer alone. `at`: when that question ended; `again`: not the first one without an answer.
   */
  old: { at: number; again: boolean } | null;
};

const IDLE: ReachView = { phase: "idle", by: "page", kind: "reload", old: null };

export function createReach(answers: () => Promise<boolean> = () => yuneloraAnswers(), now: () => number = Date.now) {
  let view: ReachView = IDLE;
  let intent: ReachIntent | null = null;
  let turn = 0;
  let rendered: number | undefined;
  const listeners = new Set<() => void>();
  const show = (next: ReachView) => {
    view = next;
    for (const listener of [...listeners]) listener();
  };
  const of = (next: ReachIntent) => ({ by: next.by, kind: next.kind, label: next.label });
  /** Ends the question or its line; what is known about the page (`old`) stays. */
  const end = () => {
    turn += 1;
    intent = null;
    if (view.phase !== "idle") show({ ...IDLE, old: view.old });
  };

  async function run(next: ReachIntent): Promise<void> {
    if (view.phase === "checking") {
      // One question at a time. Her own tap takes the place of what waits; a read of the page is served by what waits.
      if (next.by === "page") return;
      intent = next;
      show({ ...view, ...of(next) });
      return;
    }
    const mine = ++turn;
    intent = next;
    show({ ...view, ...of(next), phase: "checking" });
    const reached = await answers();
    if (mine !== turn || !intent) return;
    const waiting: ReachIntent = intent;
    if (!reached) return show({ ...of(waiting), phase: "unreachable", old: { at: now(), again: view.old !== null } });
    end();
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
      end();
      waiting.leave();
    },
    /** She stays. */
    stay(): void {
      if (view.phase === "unreachable") end();
    },
    /** A render of the page is on the screen. A newer one ends the line and the old state; a running question goes on. */
    rendered(marker: number | undefined): void {
      if (marker === rendered) return;
      rendered = marker;
      if (view.phase === "unreachable") end();
      if (view.old) show({ ...view, old: null });
    },
    /** /field is no longer on the screen. */
    clear(): void {
      end();
      if (view.old) show(IDLE);
    },
  };
}

export type Reach = ReturnType<typeof createReach>;

/** The one of this tab (only /field uses it). */
export const reach: Reach = createReach();

// Words: after the proposal of `uxa` (2026-12-16 20:24 on #2694); `uxa` and `cra` decide at the gate.
export const REACH_CHECKING_TEXT = "Verbindung wird geprüft …";
export const REACH_READ_LABEL = "Erneut laden";
export const REACH_STAY_LABEL = "Hier bleiben";

/** The first sentence. The time of a second failed try shows that her tap did something. */
export function unreachableText(old: ReachView["old"], clock: (at: number) => string): string {
  return old?.again ? `Yunelora ist weiterhin nicht erreichbar (${clock(old.at)}).` : "Yunelora ist gerade nicht erreichbar.";
}

export type ReachWords = { line: string; loss: string; retry: string; leave: string };

export function reachWords(view: Pick<ReachView, "kind" | "label">): ReachWords {
  if (view.kind === "reload") {
    return {
      line: "Die Seite bleibt offen.",
      loss: "Wenn du trotzdem neu lädst, geht dein Text verloren:",
      retry: REACH_READ_LABEL,
      leave: "Trotzdem neu laden",
    };
  }
  return {
    line: view.label ? `«${view.label}» lässt sich jetzt nicht öffnen.` : "Du bleibst auf dieser Seite.",
    loss: "Wenn du die Seite jetzt verlässt, geht dein Text verloren:",
    retry: "Erneut versuchen",
    leave: "Trotzdem öffnen",
  };
}

/** CGR-376: above the cards while the page shows an old state. */
export function pageOldText(readAt: string | null): string {
  return `Die Anzeige ist nicht aktuell.${readAt ? ` Zuletzt geladen um ${readAt}.` : ""}`;
}
