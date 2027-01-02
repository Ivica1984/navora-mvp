import { useEffect, useRef, useState } from "react";
import {
  ENTRY_TITLE, MISSED_ENTRY_TEXT, SINCE_LAST_MISSING_HINT, SINCE_LAST_MISSING_TEXT, emptyText, entryAuthorLabel, entryLines,
  entryQualificationMissing, ruleText, sourceText, type SinceLast,
} from "@/features/handover/rules";
import { reportLookBackOpened, reportsOpening, seenKey } from "@/features/handover/look-back-opened";
import { UNSEEN_ENTRY_MARK, unseenEntries, unseenLine, unseenMarks, type LookBackState } from "@/features/handover/look-back-unseen";
import { QUALIFICATION_NOT_RECORDED_TEXT } from "@/features/field/authorship";
import { PartNotLoadedBox } from "@/components/feedback/PartNotLoaded";

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(iso));
}

/**
 * FIELD-DEGRADE-1a: stands where the section stands. Starting stays possible; the start then records «not loaded».
 * FIELD-DEGRADE-1b: the one «Erneut laden» is in the box above her visits, so ten cards do not offer ten equal buttons.
 */
function SinceLastMissing() {
  // UXR-487: the same box as the missing safety alerts on the card (PartNotLoadedBox).
  return <PartNotLoadedBox label="Seit deinem letzten Einsatz" testId="since-last-missing" className="mt-3"
    text={SINCE_LAST_MISSING_TEXT} hint={SINCE_LAST_MISSING_HINT} />;
}

// HAND1: everything recorded about this client since the nurse was last here, oldest first, with its source.
// Open before the visit starts; collapsible, so a nurse who has read it gets on with the visit. No acknowledgement:
// starting the visit records what the section held (database trigger, migration 0033).
// FIELD-DEGRADE-1a (migration 0238): the page now says what that was. Shown means: on the page while the section was open.
// Before the start the ids are collected for «Einsatz starten» (`onShown`); after it, an opened section is reported itself.
/**
 * LOOK-BACK-UNSEEN (ADR-283): what is known about what was on her screen for this visit. `recorded` is what the database
 * already holds as shown to her (null: that read failed, so nothing counts as shown from it); `startedByHer` says that the
 * database holds a start of hers; `atStart` is what this page itself sent with «Einsatz starten».
 */
export type LookBackKnown = {
  recorded: ReadonlySet<string> | null;
  startedByHer: boolean;
  atStart: { state: LookBackState; seen: ReadonlySet<string> } | null;
};

export default function SinceLastSection({ visitId, block, missing = false, visitStatus, onShown, known }: {
  visitId: string;
  block: SinceLast | undefined;
  /** The list could not be read: say so, never «Nichts Neues». */
  missing?: boolean;
  visitStatus: string | null;
  onShown: (ids: string[]) => void;
  known?: LookBackKnown;
}) {
  if (missing) return <SinceLastMissing />;
  if (!block) return null;
  return <SinceLastList visitId={visitId} block={block} visitStatus={visitStatus} onShown={onShown} known={known} />;
}

function SinceLastList({ visitId, block, visitStatus, onShown, known }: {
  visitId: string; block: SinceLast; visitStatus: string | null; onShown: (ids: string[]) => void; known?: LookBackKnown;
}) {
  const beforeStart = visitStatus === "planned" || visitStatus === "on_the_way";
  const afterStart = reportsOpening(visitStatus);
  const details = useRef<HTMLDetailsElement>(null);
  const reported = useRef<string | null>(null);
  const key = seenKey(block.entries);
  // LOOK-BACK-UNSEEN: what she opened after the start on this page. It is on her screen, so the line goes at once; the
  // record follows the answer of the report as before (a lost answer brings the line back after a reload: the safe side).
  const [openedAfter, setOpenedAfter] = useState<ReadonlySet<string>>(() => new Set());
  // LOOK-BACK-UNSEEN-F1 (UXR-504): what the line counted when she opened the list; those entries carry the mark.
  const [marked, setMarked] = useState<ReadonlySet<string>>(() => new Set());
  const unseenNow = useRef<readonly string[]>([]);
  const shown = () => {
    if (!details.current?.open) return;
    const ids = key === "" ? [] : key.split("\n");
    if (beforeStart) onShown(ids);
    else if (afterStart) {
      setMarked((prev) => unseenMarks(prev, unseenNow.current));
      setOpenedAfter((prev) => (ids.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ids])));
    }
    if (afterStart && reported.current !== key) {
      reported.current = key;
      void reportLookBackOpened(visitId, ids).then((answered) => {
        if (!answered && reported.current === key) reported.current = null;
      });
    }
  };
  const count = block.entries.length;
  // Only after a start of hers (or when the record could not be read: then she is told rather than not). Before the start
  // the section is open and the start itself records what stood on her screen.
  const unseen = afterStart && known && (known.startedByHer || known.atStart !== null || known.recorded === null)
    ? unseenEntries(block.entries, known.atStart?.seen ?? new Set(), new Set([...(known.recorded ?? []), ...openedAfter]),
        known.atStart?.state ?? "unknown")
    : [];
  const line = unseenLine(unseen.length);
  // Declared before the effect below, so a list change reads the count of this render.
  useEffect(() => {
    unseenNow.current = unseen;
  });
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });
  // A list that changes while the section is open is on the screen as well.
  useEffect(() => {
    shownRef.current();
  }, [key, visitStatus]);
  return (
    <details
      ref={details}
      onToggle={shown}
      open={beforeStart}
      aria-label="Seit deinem letzten Einsatz"
      data-testid="since-last"
      className="mt-3 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm"
    >
      {/* UXR-480: no `flex` on the summary, so it keeps the browser's arrow, as «Zeiten ansehen und korrigieren» does. The
          line is inside the summary: read with the title, no live region (nothing interrupts her). */}
      <summary data-testid="since-last-summary" className="min-h-11 cursor-pointer content-center font-bold text-amber-900">
        Seit deinem letzten Einsatz{count > 0 ? ` (${count})` : ""}
        {line && (
          <span data-testid="since-last-unseen" className="block text-sm font-semibold text-amber-950">{line}</span>
        )}
      </summary>
      <p data-testid="since-last-rule" className="text-xs text-amber-900/80">{ruleText(block.rule, block.sinceDate, block.lookback)}</p>
      {count === 0 ? (
        <p className="mt-2">{emptyText(block.rule, block.sinceDate)}</p>
      ) : (
        <ol className="mt-2 grid gap-3">
          {block.entries.map((entry) => {
            const source = sourceText(entry.sourceVisitDate, entry.sourceVisitStart);
            return (
              <li key={entry.id} data-kind={entry.kind} className="border-t border-amber-900/10 pt-2 first:border-t-0 first:pt-0">
                {marked.has(entry.id) && (
                  <p data-testid="since-last-unseen-mark" className="text-xs font-semibold text-amber-950">
                    <span className="rounded border border-amber-900 px-1.5 py-0.5">{UNSEEN_ENTRY_MARK}</span>
                  </p>
                )}
                {entry.missed && <p data-testid="since-last-missed" className="text-xs font-semibold text-amber-900">{MISSED_ENTRY_TEXT}</p>}
                <p className="font-semibold">{ENTRY_TITLE[entry.kind] ?? entry.kind}</p>
                {entryLines(entry.kind, entry.detail).map((line, i) => (
                  <p key={i} className={i === 0 && entry.kind === "observation" ? "whitespace-pre-wrap" : ""}>{line}</p>
                ))}
                {entryQualificationMissing(entry) && (
                  <p data-testid="handover-qualification-marker" className="text-xs text-stone-700">{QUALIFICATION_NOT_RECORDED_TEXT}</p>
                )}
                <p className="text-xs text-secondary">
                  <span data-testid="handover-author">{entryAuthorLabel(entry)}</span> · {formatDateTime(entry.at)}
                  {source ? ` · ${source}` : ""}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </details>
  );
}
