"use client";

import { useActionState } from "react";
import { loadStartAgain } from "@/features/auth/actions";
import { START_NOT_LOADED } from "@/features/auth/schema";

// The form also works before the page's script has loaded. While it loads, the button keeps the keyboard focus
// (aria-disabled, not disabled) and a second tap sends nothing. `alert`, because the text is already there when the page
// opens; a `status` would be announced only when it changes.
export default function LoadStartAgain() {
  const [state, again, pending] = useActionState(loadStartAgain, { failed: 0 });
  return (
    <form action={again} onSubmit={(event) => pending && event.preventDefault()} className="grid gap-4">
      <div role="alert" className="grid gap-1 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
        <p className="font-semibold">{START_NOT_LOADED.line}</p>
        {state.failed > 0 && !pending && <p>{START_NOT_LOADED.again}</p>}
      </div>
      <button
        type="submit"
        aria-disabled={pending || undefined}
        aria-busy={pending || undefined}
        className="min-h-11 rounded-lg bg-[#16392d] px-4 text-sm font-semibold text-white aria-disabled:opacity-70"
      >
        {pending ? START_NOT_LOADED.loading : START_NOT_LOADED.reload}
      </button>
    </form>
  );
}
