"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { unsentFieldText, unsentText, type LostText } from "@/features/field/unsent-text";
import { SIGNED_OUT_HEADING, SIGNED_OUT_LINE, SIGNED_OUT_UNSENT_KEPT, signedOutUnsentLine } from "@/features/auth/signed-out-words";

const NONE: readonly LostText[] = [];

// SIGNED-OUT-SAID (ADR-278, A1: /login is the one place for these words). `signedOut`: she came here because her
// session ended elsewhere (the mark of SIGNED_OUT_LOGIN_PATH), not by her own «Abmelden». Then the heading says so and
// takes the focus. Unsent text held in this tab is named by its field and visit time, never by its text (A3); it is
// read from the tab's memory only, so a reload of /login shows nothing of it (the memory is empty then).
export default function SignedOutWords({ signedOut }: { signedOut: boolean }) {
  const open = useSyncExternalStore(unsentText.subscribe, unsentText.openFields, () => NONE);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (signedOut) heading.current?.focus();
  }, [signedOut]);
  if (!signedOut && open.length === 0) return null;
  return (
    <section data-testid="signed-out" className="mb-6 grid gap-2 rounded-xl border border-amber-700 bg-amber-50 p-3 text-sm text-stone-900">
      {signedOut && (
        <>
          <h2 ref={heading} tabIndex={-1} className="m-0 text-base font-semibold outline-none focus-visible:outline focus-visible:outline-2">
            {SIGNED_OUT_HEADING}
          </h2>
          <p className="m-0">{SIGNED_OUT_LINE}</p>
        </>
      )}
      {open.length > 0 && (
        <div data-testid="signed-out-unsent" className="grid gap-1 font-semibold">
          {open.map((item, index) => (
            <p key={index} className="m-0">{signedOutUnsentLine(unsentFieldText(item), item.state)}</p>
          ))}
          <p className="m-0 font-normal">{SIGNED_OUT_UNSENT_KEPT}</p>
        </div>
      )}
    </section>
  );
}
