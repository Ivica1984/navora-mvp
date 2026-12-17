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
