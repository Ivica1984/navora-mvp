"use client";

// ADM2 part (b) on /admin (migration 0092, ADR-115):
// * ADM2-11: "Vertragsende" per member: record, change or remove the end date (switch on). Her planned visits after it
//   go to the team at once, shifts she took after it are listed first and released once confirmed (CONTRACT-END-COVER);
//   her access ends at the start of the Zurich day after it, without a further step (ADM2-13).
// * ADM2-12 / ADM2-14 (b) / ADM2-15 (a): leavers of the next 14 days with their open cases, visits and reports; the entry
//   "Austritt vorbereiten" opens the recorded access-end read (prepare_member_access_end, 0087), so her unexported-days
//   count is read inside the access-end path only and every read leaves its audit row.
import { useState, useTransition } from "react";
import { prepareMemberAccessEnd } from "@/features/admin/commands";
import { unexportedDaysText, unexportedEndPrompt } from "@/features/admin/rules";
import { setMemberContractEnd } from "@/features/contract-end/commands";
import { confirmShiftsSentence, CONTRACT_END_NOT_LOADED, contractEndLine, contractEndNotice, dayLabel, shiftLabel, type AffectedShift, type Contract, type Leaver } from "@/features/contract-end/rules";
import type { LeaverOpenReport } from "@/features/contract-end/queries";
import { SIDE_LIST_NAME } from "@/features/team/side-lists";
import { LeaverEntry } from "../team/contract-end-section";
import { CONTRACT_END_REMOVE_CONSEQUENCE } from "@/features/admin/confirm-texts";
import ConfirmStep from "./confirm-step";

const field = "min-h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm";
const button = "min-h-10 rounded-lg bg-emerald-800 px-3 text-sm font-bold text-white disabled:opacity-60";
const secondary = "min-h-10 rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold";


export function ContractEndControl({ userId, contract, unavailable = false, today, enabled: allowed }: {
  userId: string; contract: Contract | undefined;
  /** TEAM-DEGRADE 1 (ADR-265): the contracts could not be read. No control then: a recorded date could be replaced by mistake. */
  unavailable?: boolean;
  today: string; enabled: boolean;
}) {
  // UX2-23 (ADR-124): "Vertragsende entfernen" asks once ("confirm-remove"); "Abbrechen" changes nothing.
  const [mode, setMode] = useState<"idle" | "edit" | "confirm-remove" | "confirm-shifts">("idle");
  // CONTRACT-END-COVER: the date entered and the shifts the database listed for it; confirming sends exactly these.
  const [ask, setAsk] = useState<{ endDate: string; shifts: AffectedShift[]; changed: boolean } | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const enabled = allowed && !unavailable;
  const line = unavailable ? CONTRACT_END_NOT_LOADED : contractEndLine(contract, today);
  const save = (endDate: string | null, confirmed?: AffectedShift[]) => start(async () => {
    setError(null);
    setNotice(null);
    const r = await setMemberContractEnd({ userId, endDate, idempotencyKey: crypto.randomUUID(),
      ...(confirmed ? { confirmedTakes: confirmed.map((s) => s.take_id) } : {}) });
    if (!r.ok && r.confirm) {
      if (!endDate) return;
      setAsk({ endDate, shifts: r.confirm, changed: confirmed !== undefined });
      return setMode("confirm-shifts");
    }
    if (!r.ok) return setError(r.error);
    setAsk(null);
    setNotice(endDate ? contractEndNotice(r.released, r.accessEndsOn, r.releasedShifts) : "Vertragsende entfernt.");
    setMode("idle");
  });
  return (
    <div className="grid gap-1 text-sm" aria-label="Vertragsende">
      {line && <p data-testid="contract-end-line" className="text-stone-700">{line}</p>}
      {enabled && mode === "idle" && (!contract?.endDate || contract.endDate >= today) && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={() => setMode("edit")}>
            {contract?.endDate ? "Vertragsende ändern" : "Vertragsende erfassen"}
          </button>
          {contract?.endDate && (
            <button type="button" className={secondary} disabled={pending} onClick={() => setMode("confirm-remove")}>Vertragsende entfernen</button>
          )}
        </div>
      )}
      {enabled && mode === "confirm-remove" && contract?.endDate && (
        <ConfirmStep
          testId="contract-end-remove-confirm"
          sentence={CONTRACT_END_REMOVE_CONSEQUENCE}
          actionLabel="Vertragsende entfernen"
          pending={pending}
          onCancel={() => setMode("idle")}
          onConfirm={() => save(null)}
        />
      )}
      {enabled && mode === "confirm-shifts" && ask && (
        <div className="grid gap-2">
          <ul data-testid="contract-end-shifts" aria-label="Übernommene Schichten nach dem Vertragsende" className="grid gap-1">
            {ask.shifts.map((s) => <li key={s.take_id} className="text-stone-900">{shiftLabel(s)}</li>)}
          </ul>
          <ConfirmStep
            key={ask.shifts.map((s) => s.take_id).join(",")}
            testId="contract-end-shifts-confirm"
            sentence={`Letzter Vertragstag ${dayLabel(ask.endDate)}. ${confirmShiftsSentence(ask.shifts.length, ask.changed)}`}
            actionLabel={ask.shifts.length === 1 ? "Speichern und Schicht abgeben" : "Speichern und Schichten abgeben"}
            pending={pending}
            onCancel={() => { setAsk(null); setMode("edit"); }}
            onConfirm={() => save(ask.endDate, ask.shifts)}
          />
        </div>
      )}
      {!unavailable && mode === "edit" && (
        <form method="post" aria-label="Vertragsende erfassen" className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
          e.preventDefault();
          save(String(new FormData(e.currentTarget).get("end") ?? ""));
        }}>
          <label className="grid gap-1 text-xs font-semibold">Letzter Vertragstag
            <input name="end" type="date" required min={today} defaultValue={contract?.endDate ?? ""} className={field} />
          </label>
          <button type="submit" disabled={pending} className={button}>Speichern</button>
          <button type="button" className={secondary} onClick={() => setMode("idle")}>Abbrechen</button>
          <p className="w-full text-xs text-stone-600">
            Ihre geplanten Einsätze nach diesem Tag werden sofort offen im Team. Hat sie Schichten danach übernommen, siehst du
            sie vor dem Speichern. Ihr Zugang endet am Tag danach um 00:00 Uhr,
            ohne weiteren Schritt. Endet sie früher, braucht es «Zugang beenden».
          </p>
        </form>
      )}
      {error && <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800">{error}</p>}
      {notice && <p role="status" data-testid="contract-end-notice" className="font-semibold text-amber-900">{notice}</p>}
    </div>
  );
}

export function AdminHandover({ leavers, openReports }: { leavers: Leaver[]; openReports: Record<string, LeaverOpenReport[]> }) {
  if (leavers.length === 0) return null;
  return (
    <section aria-label={SIDE_LIST_NAME.leavers} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5">
      <h3 className="text-lg font-bold">{SIDE_LIST_NAME.leavers}</h3>
      <ul className="grid gap-3">
        {leavers.map((l) => (
          <LeaverEntry key={l.user_id} leaver={l} reports={openReports[l.user_id]}>
            <PrepareEnd userId={l.user_id} />
          </LeaverEntry>
        ))}
      </ul>
    </section>
  );
}

function PrepareEnd({ userId }: { userId: string }) {
  const [pending, start] = useTransition();
  const [count, setCount] = useState<number | null | "unread">("unread");
  return (
    <div className="grid gap-1">
      <button type="button" className={secondary} disabled={pending} onClick={() => start(async () => {
        setCount(await prepareMemberAccessEnd({ userId, idempotencyKey: crypto.randomUUID() }));
      })}>Austritt vorbereiten</button>
      {count !== "unread" && unexportedDaysText(count) && (
        <p data-testid="handover-unexported-count" className="text-xs text-stone-700">{unexportedDaysText(count)}</p>
      )}
      {count !== "unread" && unexportedEndPrompt(count) && (
        <p data-testid="handover-unexported-prompt" className="text-xs font-semibold text-amber-900">{unexportedEndPrompt(count)}</p>
      )}
    </div>
  );
}
