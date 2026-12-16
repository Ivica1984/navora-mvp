"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** The one label for reading a page again (same words as VISIT_ALERTS_RELOAD_LABEL; a unit test keeps them equal). */
export const NOT_LOADED_RELOAD_LABEL = "Erneut laden";

// EMPTY-FORM-GUARD (#2712, AUT-397, ADR-264): stands in place of a form (or of a state with its switch) whose current
// content could not be read. One line per failed read, one button for all of them. The text is the live region, the button
// sits outside it (UXR-276). While it reads, the button stays focusable (aria-disabled, not disabled), so a second failure
// does not throw the keyboard focus away.
export default function NotLoaded({ lines, testId, reload = true }: {
  lines: readonly string[]; testId: string;
  /** false: say it, but offer no reload (she is typing in a form on this page that a reload could take away). */
  reload?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (lines.length === 0) return null;
  return (
    <div data-testid={testId} data-tone="warning" className="grid justify-items-start gap-2 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
      <div role="status" className="grid gap-1">
        {lines.map((line) => <p key={line} className="font-semibold">{line}</p>)}
      </div>
      {reload && (
        <button type="button" aria-disabled={pending || undefined} aria-busy={pending || undefined}
          onClick={() => { if (!pending) startTransition(() => router.refresh()); }}
          className="inline-flex min-h-11 items-center rounded-lg border border-amber-700 bg-white px-3 font-semibold text-amber-900 aria-disabled:opacity-60">
          {NOT_LOADED_RELOAD_LABEL}
        </button>
      )}
    </div>
  );
}
