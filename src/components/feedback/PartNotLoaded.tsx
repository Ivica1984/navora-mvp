/**
 * TEAM-DEGRADE 2 (ADR-266): one line where a part of a card would stand, when that part could not be read. No button and
 * no live region here: the one box above the cards has both, so ten cards do not announce the same failure ten times.
 */
export default function PartNotLoaded({ text, hint, testId }: { text: string; hint?: string | false; testId: string }) {
  return (
    <div data-testid={testId} data-tone="warning" className="mt-1 text-sm font-semibold text-amber-900">
      <p>{text}</p>
      {hint && <p className="font-normal">{hint}</p>}
    </div>
  );
}
