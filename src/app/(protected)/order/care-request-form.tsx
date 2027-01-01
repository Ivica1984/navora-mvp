"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { requestCareAtHome } from "@/features/orders/care-request-commands";
import type { CareRequestKind } from "@/features/orders/care-request";
import type { PostcodeOption } from "@/features/orders/queries";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3";

/**
 * AG-2 S3 (contract docs/engineering/contract-drafts/AG-2.md): the care request a client sends herself. Postcode, wished
 * start and urgency only: no free text, no care content (treatment care and acute and transitional care stay with
 * `cra`/`lca`). A household confirms that she asks for herself (AG-Q2: for another person stays locked). The database
 * re-checks everything (`request_care_at_home`); one idempotency key per filled-in form, so a repeated tap after a lost
 * answer is a duplicate, never a second request.
 */
export default function CareRequestForm({ accountId, kind, today, postcodes }: {
  accountId: string;
  kind: CareRequestKind;
  today: string;
  postcodes: PostcodeOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [forSelf, setForSelf] = useState(false);
  const [postcode, setPostcode] = useState("");
  const [wishedStart, setWishedStart] = useState("");
  const [urgency, setUrgency] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const key = useRef<string>(crypto.randomUUID());
  const errorRef = useRef<HTMLParagraphElement>(null);

  const ready = (kind !== "self" || forSelf) && postcode !== "" && wishedStart !== "" && urgency !== "";

  function send() {
    setError(null);
    start(async () => {
      const r = await requestCareAtHome({
        clientAccountId: accountId,
        kind,
        forSelf: kind === "self" ? forSelf : null,
        postcode: postcode || null,
        urgency: urgency || null,
        wishedStart: wishedStart || null,
        idempotencyKey: key.current,
      });
      if (r.ok) {
        setSent(true);
        key.current = crypto.randomUUID();
        setPostcode("");
        setWishedStart("");
        setUrgency("");
        setForSelf(false);
        router.refresh();
      } else {
        setError(r.error);
        requestAnimationFrame(() => errorRef.current?.focus());
      }
    });
  }

  return (
    <form method="post" className="grid gap-3" data-testid="care-request-form" aria-label={kind === "self" ? "Pflegeanfrage" : "Austrittsmeldung"} onSubmit={(e) => { e.preventDefault(); if (ready && !pending) send(); }}>
      {kind === "self" && (
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5" checked={forSelf} data-testid="care-request-for-self"
            onChange={(e) => { setForSelf(e.target.checked); setSent(false); }} />
          <span>Ich frage für mich selbst an.</span>
        </label>
      )}
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Postleitzahl Einsatzort</span>
        <select className={field} value={postcode} data-testid="care-request-postcode"
          onChange={(e) => { setPostcode(e.target.value); setSent(false); }}>
          <option value="">Bitte wählen</option>
          {postcodes.map((p) => <option key={p.postcode} value={p.postcode}>{p.postcode} {p.place_name}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">{kind === "self" ? "Gewünschter Beginn" : "Austritt am"}</span>
        <input type="date" className={field} min={today} value={wishedStart} data-testid="care-request-start"
          onChange={(e) => { setWishedStart(e.target.value); setSent(false); }} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Dringlichkeit</span>
        <select className={field} value={urgency} data-testid="care-request-urgency"
          onChange={(e) => { setUrgency(e.target.value); setSent(false); }}>
          <option value="">Bitte wählen</option>
          <option value="niedrig">niedrig</option>
          <option value="mittel">mittel</option>
          <option value="hoch">hoch</option>
        </select>
      </label>
      {error && (
        <p ref={errorRef} tabIndex={-1} role="alert" data-testid="care-request-error"
          className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">{error}</p>
      )}
      {sent && <p role="status" data-testid="care-request-sent" className="text-sm font-semibold">Anfrage gesendet.</p>}
      <button type="submit" disabled={!ready || pending} data-testid="care-request-send"
        className="min-h-12 rounded-lg bg-emerald-800 px-4 font-semibold text-white disabled:opacity-50">
        {pending ? "Wird gesendet …" : "Anfrage senden"}
      </button>
    </form>
  );
}
