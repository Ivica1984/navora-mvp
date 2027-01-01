"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { withdrawCareRequest } from "@/features/orders/care-request-commands";

/**
 * AG-2 withdrawal (migration 0263; contract docs/engineering/contract-drafts/AG-2.md): she withdraws her own care request
 * before it became a case. Two steps, so one slip of the finger never takes back a request for care: «Anfrage
 * zurückziehen» asks, «Ja, zurückziehen» sends. One idempotency key per confirmation, so a repeated tap after a lost
 * answer is a duplicate. The database re-checks membership and state under the row lock (`withdraw_care_request`).
 * Wording PROPOSED, for `uxa`.
 */
export default function WithdrawCareRequest({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string>(crypto.randomUUID());
  const askRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  function confirm() {
    setError(null);
    start(async () => {
      const r = await withdrawCareRequest({ requestId, idempotencyKey: key.current });
      if (r.ok) {
        setAsking(false);
        router.refresh();
      } else {
        setError(r.error);
        requestAnimationFrame(() => errorRef.current?.focus());
      }
    });
  }

  return (
    <div className="grid gap-2 pt-1" data-testid="care-request-withdraw">
      {!asking ? (
        <button type="button" data-testid="care-request-withdraw-ask"
          onClick={() => { setAsking(true); requestAnimationFrame(() => askRef.current?.focus()); }}
          className="min-h-11 justify-self-start rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold">
          Anfrage zurückziehen
        </button>
      ) : (
        <>
          <p ref={askRef} tabIndex={-1} className="text-sm" data-testid="care-request-withdraw-question">
            Anfrage wirklich zurückziehen? Sie können später jederzeit eine neue Anfrage senden.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={confirm} data-testid="care-request-withdraw-confirm"
              className="min-h-11 rounded-lg bg-rose-800 px-3 text-sm font-semibold text-white disabled:opacity-50">
              {pending ? "Wird zurückgezogen …" : "Ja, zurückziehen"}
            </button>
            <button type="button" disabled={pending} onClick={() => { setAsking(false); setError(null); }}
              data-testid="care-request-withdraw-cancel"
              className="min-h-11 rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold disabled:opacity-50">
              Abbrechen
            </button>
          </div>
        </>
      )}
      {error && (
        <p ref={errorRef} tabIndex={-1} role="alert" data-testid="care-request-withdraw-error"
          className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">{error}</p>
      )}
    </div>
  );
}
