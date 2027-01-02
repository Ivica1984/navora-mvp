"use client";

import { useRouter } from "next/navigation";
import { useId, useTransition } from "react";
import { usePageRead } from "@/lib/ui/page-read";

/** One line of the notice: what is missing, and where useful a second, lighter sentence that says what that means. */
export type NoticeLine = { text: string; hint?: string };

/** The one label for reading a page again (same words as VISIT_ALERTS_RELOAD_LABEL; a unit test keeps them equal). */
export const NOT_LOADED_RELOAD_LABEL = "Erneut laden";

// EMPTY-FORM-GUARD (#2712, AUT-397, ADR-264): stands in place of a form (or of a state with its switch) whose current
// content could not be read. One line per failed read, one button for all of them. The text is the live region, the button
// sits outside it (UXR-276). While it reads, the button stays focusable (aria-disabled, not disabled), so a second failure
// does not throw the keyboard focus away.
// TEAM-DEGRADE 1 (ADR-265): also for a list that could not be read, so it never looks like «nothing to do».
// UXR-483 (FIELD-DEGRADE-1-F1): `buttonFirst` puts the button above the lines, so that on a long box (/field with every list
// missing: about 540 px at 390 px) «Erneut laden» stays in the first view. The lines stay the live region, the button outside.
export default function NotLoaded({ lines, testId, reload = true, onReload, onTap, buttonFirst = false }: {
  lines: readonly (string | NoticeLine)[]; testId: string;
  /** false: say it, but offer no reload (she is typing in a form on this page that a reload could take away). */
  reload?: boolean;
  /** Reads only what is missing instead of the whole page, where a page read could take away typed text (/intake). */
  onReload?: () => Promise<void>;
  /** UXR-482: she asked to read again (only /field uses it). */
  onTap?: () => void;
  /** UXR-483: the button stands above the lines instead of below them (only the long box of /field uses it). */
  buttonFirst?: boolean;
}) {
  const router = useRouter();
  const page = usePageRead(); // FIELD-NO-NET: on /field only once Yunelora answers; null on every other page
  const [pending, startTransition] = useTransition();
  const linesId = useId();
  if (lines.length === 0) return null;
  const button = reload && (
    // UXR-496 (TEAM-FOLLOWUPS): the button's accessible description is the lines, so a screen reader that reaches
    // «Erneut laden» first (`buttonFirst`) hears what failed; the lines stay the live region.
    <button type="button" aria-describedby={linesId} aria-disabled={pending || undefined} aria-busy={pending || undefined}
      onClick={() => {
        if (pending) return;
        onTap?.();
        const reload = () => startTransition(onReload ?? (() => router.refresh())); // FIELD-57014a user-reload: the person asks for it, no write
        if (page) page.read(reload);
        else reload();
      }}
      className="inline-flex min-h-11 items-center rounded-lg border border-amber-700 bg-white px-3 font-semibold text-amber-900 aria-disabled:opacity-60">
      {NOT_LOADED_RELOAD_LABEL}
    </button>
  );
  return (
    <div data-testid={testId} data-tone="warning" className="grid justify-items-start gap-2 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
      {buttonFirst && button}
      <div id={linesId} role="status" className="grid gap-1">
        {lines.map((l) => (typeof l === "string" ? { text: l } : l) as NoticeLine).map((line) => (
          <div key={line.text}>
            <p className="font-semibold">{line.text}</p>
            {line.hint && <p>{line.hint}</p>}
          </div>
        ))}
      </div>
      {!buttonFirst && button}
    </div>
  );
}
