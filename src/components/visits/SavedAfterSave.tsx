"use client";

import type { ReactNode, Ref } from "react";

/**
 * SAVED-SAID (UXR-475, UXR-476, ADR-282): after an ok answer of «Einsatz speichern» or «Verschieben» on /team, one
 * `role="status"` region where the form was: first the saved sentence with day and time (`savedSentence`), then the
 * overlap sentences, if any, in that order, so a screen reader hears them in order. The region is always mounted (empty
 * while there is nothing to say), so its first sentence is announced. The saved sentence can take the focus once after a
 * move (`tabIndex={-1}`); it stays until she opens a form again or leaves the page. The F1-GUARD committed line is separate.
 */
export function SavedAfterSave({ saved, sentenceRef, children }: { saved: string | null; sentenceRef?: Ref<HTMLParagraphElement>; children?: ReactNode }) {
  return (
    <div role="status" data-testid="saved-after-save" className={saved ? "mt-1 grid gap-1" : undefined}>
      {saved && (
        <p ref={sentenceRef} tabIndex={-1} data-testid="saved-sentence" data-tone="success"
          className="rounded-lg border border-emerald-800/30 bg-emerald-50 p-2 text-sm font-semibold text-emerald-900 focus:outline-2 focus:outline-emerald-800">
          {saved}
        </p>
      )}
      {children}
    </div>
  );
}
