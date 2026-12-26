"use client";

import { useActionState, useEffect, useState } from "react";
import { loadStartAgain } from "@/features/auth/actions";
import { START_NOT_LOADED } from "@/features/auth/schema";

/** SIGN-IN-WAIT-F1 (UXR-463): after this long without an answer, one line says how long it can take. */
export const SLOW_AFTER_MS = 3_000;

// The form also works before the page's script has loaded. While it loads, the button keeps the keyboard focus
// (aria-disabled, not disabled) and a second tap sends nothing. `alert`, because the text is already there when the page
// opens; a `status` would be announced only when it changes.
// SIGN-IN-WAIT-F1: the line about the wait stands outside the alert, in a `status` that is always there (so its change is
// announced) and empty again when the load is over. From the second time the page could not be loaded (the first is
// the one that led her here), the alert also names another way than trying again (CGR-388).
export default function LoadStartAgain() {
  const [state, again, pending] = useActionState(loadStartAgain, { failed: 0 });
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending]);
  return (
    <form action={again} onSubmit={(event) => pending && event.preventDefault()} className="grid gap-4">
      <div role="alert" className="grid gap-1 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
        <p className="font-semibold">{START_NOT_LOADED.line}</p>
        {state.failed > 0 && !pending && <p>{START_NOT_LOADED.again}</p>}
        {state.failed > 0 && !pending && <p data-testid="start-other-way">{START_NOT_LOADED.otherWay}</p>}
      </div>
      <button
        type="submit"
        aria-disabled={pending || undefined}
        aria-busy={pending || undefined}
        className="min-h-11 rounded-lg bg-[#16392d] px-4 text-sm font-semibold text-white aria-disabled:opacity-70"
      >
        {pending ? START_NOT_LOADED.loading : START_NOT_LOADED.reload}
      </button>
      <p role="status" data-testid="start-slow" className="text-sm text-stone-700 empty:hidden">
        {pending && slow ? START_NOT_LOADED.slow : ""}
      </p>
    </form>
  );
}
