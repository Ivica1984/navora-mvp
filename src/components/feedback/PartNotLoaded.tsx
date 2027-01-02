/** «<Akt> gespeichert.»: a write of hers worked, and only the read after it failed. Announced, because it answers her tap. */
export function SavedActLine({ act }: { act: string | null }) {
  return act === null ? null : <p role="status" data-testid="saved-act" className="text-sm font-semibold text-emerald-900">{act} gespeichert.</p>;
}

/**
 * TEAM-DEGRADE 2 (ADR-266): one line where a part of a card would stand, when that part could not be read. No button and
 * no live region here: the one box above the cards has both, so ten cards do not announce the same failure ten times.
 */
export default function PartNotLoaded({ text, hint, testId, saved = null }: { text: string; hint?: string | false; testId: string; saved?: string | null }) {
  return (
    <div data-testid={testId} data-tone="warning" className="mt-1 text-sm font-semibold text-amber-900">
      <SavedActLine act={saved} />
      <p>{text}</p>
      {hint && <p className="font-normal">{hint}</p>}
    </div>
  );
}

/**
 * FIELD-DEGRADE-1-F1, UXR-487 (ADR-279 point 12): the box for a part of a visit card that could not be read. The missing
 * safety alerts and the missing look-back («Seit deinem letzten Einsatz») share it, so the more important one never looks
 * weaker. No button and no live region: the one box above her visits has both. A `label` makes it a labelled section (where
 * the part stands alone); without one it is a plain block inside a section that already has a name.
 */
export const PART_BOX_CLASS = "rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900";
export function PartNotLoadedBox({ text, hint, testId, label, className = "" }: {
  text: string; hint?: string | false; testId: string; label?: string; className?: string;
}) {
  const inner = (
    <>
      <p className="font-semibold">{text}</p>
      {hint && <p>{hint}</p>}
    </>
  );
  const cls = `${className} ${PART_BOX_CLASS}`.trim();
  return label
    ? <section aria-label={label} data-testid={testId} data-tone="warning" className={cls}>{inner}</section>
    : <div data-testid={testId} data-tone="warning" className={cls}>{inner}</div>;
}
