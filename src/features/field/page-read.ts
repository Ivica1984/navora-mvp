// GUARD-NO-PILEUP (brief docs/agents/briefs/GUARD-NO-PILEUP.md): when the page may start its own bounded reload. Fixed,
// checkable rule; no AI. It changes only the moment of a technical reload: no text, button, time limit or write.
//
// R6 windows 34 and 35: the guards asked their one reload 6 s after an ok answer, even while the read carried by that
// answer was still running. On a slow host one tap then caused two or three full reads instead of one.
//
// The rule, for the whole page (AUT-394):
//   1. while a read the page knows of is running, no automatic reload starts; the request waits for its end;
//   2. when it has ended, the request counts only if its place still shows the old state;
//   3. places that wait at the same time share one reload, and a reload that started after a place's answer serves it.
// A read that never ends therefore starts nothing; the guards' own time limits still bring «Seite neu laden».

/** A guard whose 6 s ran out: it wants the page's one reload. */
export type ReloadRequest = {
  /** How many automatic reloads this page had started when the guard began to wait for the new state. */
  since: number;
  /** Whether the place still shows the state of the tap (read at the moment of the decision). */
  wanted: () => boolean;
  reload: () => void;
};

export type ReloadDecision = { reload: (() => void) | null; waiting: ReloadRequest[] };

/** The decision for all waiting requests. `started` is the number of automatic reloads this page has started so far. */
export function decideReload(requests: readonly ReloadRequest[], started: number, reading: boolean): ReloadDecision {
  if (reading) return { reload: null, waiting: [...requests] };
  const open = requests.find((r) => r.since === started && r.wanted());
  return { reload: open ? open.reload : null, waiting: [] };
}
