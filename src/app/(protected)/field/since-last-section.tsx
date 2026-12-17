import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import {
  ENTRY_TITLE, MISSED_ENTRY_TEXT, SINCE_LAST_MISSING_HINT, SINCE_LAST_MISSING_TEXT, emptyText, entryAuthorLabel, entryLines,
  entryQualificationMissing, ruleText, sourceText, type SinceLast,
} from "@/features/handover/rules";
import { reportLookBackOpened, reportsOpening, seenKey } from "@/features/handover/look-back-opened";
import { VISIT_ALERTS_RELOAD_LABEL } from "@/features/team/aux-list";
import { usePageRead } from "@/lib/ui/page-read";
import { QUALIFICATION_NOT_RECORDED_TEXT } from "@/features/field/authorship";

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("de-CH", {
    timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(iso));
}

/** FIELD-DEGRADE-1a: stands where the section stands. Starting stays possible; the start then records «not loaded». */
function SinceLastMissing() {
  const router = useRouter();
  const page = usePageRead(); // FIELD-NO-NET: on /field only once Yunelora answers
  const [pending, startTransition] = useTransition();
  return (
    <section aria-label="Seit deinem letzten Einsatz" data-testid="since-last-missing" data-tone="warning"
      className="mt-3 grid justify-items-start gap-2 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
      <div role="status">
        <p className="font-semibold">{SINCE_LAST_MISSING_TEXT}</p>
        <p>{SINCE_LAST_MISSING_HINT}</p>
      </div>
      <button type="button" aria-disabled={pending || undefined} aria-busy={pending || undefined}
        onClick={() => {
          if (pending) return;
          const reload = () => startTransition(() => router.refresh()); // FIELD-57014a user-reload: the person asks for it, no write
          if (page) page.read(reload);
          else reload();
        }}
        className="inline-flex min-h-11 items-center rounded-lg border border-amber-700 bg-white px-3 font-semibold text-amber-900 aria-disabled:opacity-60">
        {VISIT_ALERTS_RELOAD_LABEL}
      </button>
    </section>
  );
}

// HAND1: everything recorded about this client since the nurse was last here, oldest first, with its source.
// Open before the visit starts; collapsible, so a nurse who has read it gets on with the visit. No acknowledgement:
// starting the visit records what the section held (database trigger, migration 0033).
// FIELD-DEGRADE-1a (migration 0238): the page now says what that was. Shown means: on the page while the section was open.
// Before the start the ids are collected for «Einsatz starten» (`onShown`); after it, an opened section is reported itself.
export default function SinceLastSection({ visitId, block, missing = false, visitStatus, onShown }: {
  visitId: string;
  block: SinceLast | undefined;
  /** The list could not be read: say so, never «Nichts Neues». */
  missing?: boolean;
  visitStatus: string | null;
  onShown: (ids: string[]) => void;
}) {
  if (missing) return <SinceLastMissing />;
  if (!block) return null;
  return <SinceLastList visitId={visitId} block={block} visitStatus={visitStatus} onShown={onShown} />;
}

function SinceLastList({ visitId, block, visitStatus, onShown }: {
  visitId: string; block: SinceLast; visitStatus: string | null; onShown: (ids: string[]) => void;
}) {
  const beforeStart = visitStatus === "planned" || visitStatus === "on_the_way";
  const afterStart = reportsOpening(visitStatus);
  const details = useRef<HTMLDetailsElement>(null);
  const reported = useRef<string | null>(null);
  const key = seenKey(block.entries);
  const shown = () => {
    if (!details.current?.open) return;
    const ids = key === "" ? [] : key.split("\n");
    if (beforeStart) onShown(ids);
    else if (afterStart && reported.current !== key) {
      reported.current = key;
      void reportLookBackOpened(visitId, ids).then((answered) => {
        if (!answered && reported.current === key) reported.current = null;
      });
    }
  };
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });
  // A list that changes while the section is open is on the screen as well.
  useEffect(() => {
    shownRef.current();
  }, [key, visitStatus]);
  const count = block.entries.length;
  return (
    <details
      ref={details}
      onToggle={shown}
      open={beforeStart}
      aria-label="Seit deinem letzten Einsatz"
      data-testid="since-last"
      className="mt-3 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm"
    >
      <summary className="flex min-h-11 cursor-pointer items-center font-bold text-amber-900">
        Seit deinem letzten Einsatz{count > 0 ? ` (${count})` : ""}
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
