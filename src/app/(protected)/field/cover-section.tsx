"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { acceptCover, withdrawCover } from "@/features/cover/commands";
import type { CoverOffer, MyCover } from "@/features/cover/queries";
import { offerMinutes } from "@/features/cover/rules";
import { formatDayLabel, formatTime } from "@/features/field/rules";
import { QUALIFICATION_LABEL } from "@/features/team/rules";
import { fieldStateKey, runFieldStep, type StepInterruption } from "@/features/field/action-failure";
import InterruptedAlert from "./interrupted-alert";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { markCommittedWrite } from "@/lib/ui/committed-write";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";
import { UnsentForm, UnsentTextVisit, useUnsent, type Unsent } from "@/lib/ui/unsent-text";

/**
 * COVER1 on /field: visits a neighbouring team could not cover, offered without client identity,
 * and the covers this nurse accepted. Running an accepted cover in the app waits for D-3.
 */
export default function CoverSection({ offers, mine }: { offers: CoverOffer[]; mine: MyCover[] }) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // FIELD-ERR-F2: a step that threw, and the stored offers and own covers at the failure (CGR-297 (1)).
  const [interrupted, setInterrupted] = useState<StepInterruption | null>(null);
  // F1-GUARD: after an ok take or return, the saved line while the carried render has not landed.
  // F1-GUARD-UX (UXR-426 variant 2): stays section-wide, because `accept_cover` does not refuse a second cover that
  // overlaps the nurse's other visits (`eng` 2026-12-10 15:15 on #2395); the line says so.
  const guard = useWriteGuard({ holdsSection: true });
  if (offers.length === 0 && mine.length === 0 && !interrupted && !guard.shown) return null;
  const stateKey = fieldStateKey(offers.map((o) => o.visit_id), mine.map((m) => m.visit_id));
  const hooks = (visitId: string) => ({
    setPending: (on: boolean) => setPending(on ? visitId : null),
    setError,
    setInterrupted,
    refresh: () => router.refresh(),
    guard,
  });

  async function accept(visitId: string) {
    const outcome = await runFieldStep("accept_cover", stateKey, () => acceptCover({ visitId, idempotencyKey: crypto.randomUUID() }), hooks(visitId), { refreshOnRefusal: true });
    if (outcome.kind === "done") {
      // TEAM-HYDRATE H4: the take committed; the route's error boundary says «gespeichert» if the reload fails.
      markCommittedWrite();
    }
  }

  async function giveBack(visitId: string, reason: string, send: Unsent["send"]) {
    if (reason.length < 3) return setError("Bitte einen Grund angeben.");
    // FIELD-57014a: answered ok, `withdrawCover` revalidates /field; its answer carries the fresh page.
    await runFieldStep(
      "withdraw_cover", stateKey,
      () => send(RETURN_PLACE, () => withdrawCover({ visitId, reason, idempotencyKey: crypto.randomUUID() })),
      hooks(visitId), { refreshOnRefusal: true },
    );
  }

  const slot = (date: string, start: string | null, end: string | null) =>
    `${formatDayLabel(date)} · ${formatTime(start) ?? "Zeit offen"}${end ? `–${formatTime(end)}` : ""}`;

  return (
    <section aria-label="Übernahmen im Netzwerk" data-testid="cover" className="mb-4 grid gap-2 rounded-2xl border-l-4 border-violet-600 bg-violet-50 p-3 text-sm">
      {offers.length > 0 && (
        <>
          <h2 className="font-bold text-violet-900">Ein Nachbarteam braucht Unterstützung ({offers.length})</h2>
          <ul className="grid gap-2" aria-label="Übernahme-Angebote">
            {offers.map((o) => (
              <li key={o.visit_id} className="grid gap-1 rounded-xl bg-white p-2">
                <p className="font-semibold">{slot(o.visit_date, o.time_start, o.time_end)}</p>
                <p>{o.area ?? "Ort offen"} · Team {o.team_name} · {o.services?.join(", ") ?? "–"} · {offerMinutes(o.minutes_a, o.minutes_b, o.minutes_c)}</p>
                {o.required_qualification && <p className="text-xs">nur {QUALIFICATION_LABEL[o.required_qualification]}</p>}
                <button type="button" disabled={pending !== null || guard.blocked || !hydrated} aria-describedby={guard.describedBy} onClick={() => accept(o.visit_id)}
                  className="min-h-11 rounded-lg bg-violet-800 font-bold text-white disabled:opacity-60">
                  {pending === o.visit_id ? "Wird gespeichert …" : "Einsatz übernehmen"}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs text-violet-900/80" data-ref="D-3">
            Wer zuerst übernimmt, hat den Einsatz. Name, Adresse und Pflegeplan zeigt Yunelora erst, wenn der Zugriff für Übernahmen geklärt ist;
            bis dahin klärt das Team des Falls die Details mit dir.
          </p>
        </>
      )}
      <InterruptedAlert interruption={interrupted} currentKey={stateKey} />
      <WriteCommittedLine guard={guard} />
      {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 font-semibold text-rose-800">{error}</p>}
      {mine.length > 0 && (
        <>
          <h2 className="font-bold text-violet-900">Von dir übernommen</h2>
          <ul className="grid gap-1" aria-label="Meine Übernahmen">
            {mine.map((m) => (
              <li key={m.visit_id} className="grid gap-1">
                <span>{slot(m.visit_date, m.time_start, m.time_end)} · {m.area ?? "Ort offen"} · Team {m.team_name} · {offerMinutes(m.minutes_a, m.minutes_b, m.minutes_c)}</span>
                <UnsentTextVisit visit={m.visit_id} when={slot(m.visit_date, m.time_start, m.time_end)}>
                  <ReturnForm disabled={pending !== null || guard.blocked} aria-describedby={guard.describedBy} onReturn={(reason, send) => void giveBack(m.visit_id, reason, send)} />
                </UnsentTextVisit>
              </li>
            ))}
          </ul>
          <p className="text-xs text-violet-900/80" data-ref="D-3">
            Der Einsatz bleibt beim Team des Falls als «ohne Verantwortliche» markiert, bis du ihn in Yunelora durchführen kannst. Das Team stimmt sich mit dir ab.
          </p>
        </>
      )}
    </section>
  );
}

const RETURN_PLACE = "cover-return";

/** The reason for giving a cover back; FIELD-TEXT-KEEP keeps it per cover. */
function ReturnForm({ disabled, onReturn, "aria-describedby": describedBy }: { disabled: boolean; "aria-describedby"?: string; onReturn: (reason: string, send: Unsent["send"]) => void }) {
  const unsent = useUnsent();
  return (
    <UnsentForm method="post" place={RETURN_PLACE} field="Grund für die Rückgabe" aria-label="Übernahme zurückgeben" className="flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      onReturn(String(new FormData(e.currentTarget).get("reason") ?? "").trim(), unsent.send);
    }}>
      <input name="reason" required minLength={3} maxLength={300} placeholder="Grund" aria-label="Grund für die Rückgabe"
        className="min-h-11 flex-1 rounded-lg border border-stone-300 bg-white px-2" />
      <button type="submit" disabled={disabled} aria-describedby={describedBy} className="min-h-11 rounded-lg border border-violet-800 px-3 font-semibold disabled:opacity-60">Zurückgeben</button>
    </UnsentForm>
  );
}
