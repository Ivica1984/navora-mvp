"use client";

// BK-f (contract 2026-11-20 06:39 points 1, 2 (c), (e), (f); migration 0156): «Rechnungsentwürfe» of the caller's teams.
// The database builds each draft from the signed report without any input and decides every state and refusal; this
// section shows them and sends one command per tap («Bestätigen und senden»). Simulated invoice, synthetic data
// (Phase A); no PDF, no payment (R-12). Every function is a fixed rule; no AI model.
import { useRouter } from "next/navigation";
import { useState } from "react";
import NotLoaded from "@/components/feedback/NotLoaded";
import { INVOICE_DRAFTS_NOT_LOADED, PRICES_NOT_LOADED } from "@/features/team/section-reads";
import { useLastLoaded } from "@/lib/ui/use-last-loaded";
import { SavedActLine } from "@/components/feedback/PartNotLoaded";
import { useRenderMarker } from "@/lib/ui/write-guard";
import { markSavedAct, useSavedAct } from "@/lib/ui/saved-act";
import type { TeamInvoiceRow, TeamPriceRow } from "@/features/invoices/queries";
import { rebuildTeamInvoiceDraft, sendTeamInvoiceDraft, setTeamPrice } from "@/features/invoices/commands";
import {
  canRetry,
  formatChf,
  formatHours,
  INVOICE_LABEL,
  parsePrice,
  PRICE_LABEL,
  refusalLine,
  SEND_BUTTON,
  SEND_HINT,
  stateLabel,
  VOID_AFTER_SEND_TEXT,
} from "@/features/invoices/rules";
import { useHydrated } from "@/lib/ui/use-hydrated";
import { WRITE_ACT } from "@/features/field/write-acts";
import { WriteCommittedLine, useWriteGuard } from "@/lib/ui/write-guard";

function day(iso: string | null) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/** TEAM-DEGRADE 2 (ADR-266): null = could not be read. Each draft carries its own price (0156), so it can be sent without the list of prices. */
export default function InvoiceDraftsSection({ rows, prices = [] }: { rows: TeamInvoiceRow[] | null; prices?: TeamPriceRow[] | null }) {
  // The price forms are hidden, not removed, so a price she is typing is still there once the prices are read again.
  const priceForms = useLastLoaded(prices) ?? [];
  const savedDraft = useSavedAct("invoice-drafts", rows === null);
  const savedPrice = useSavedAct("team-prices", prices === null);
  return (
    <section aria-labelledby="invoice-drafts-heading" className="grid gap-3" data-testid="invoice-drafts">
      <h2 id="invoice-drafts-heading" className="text-lg font-bold">Rechnungsentwürfe</h2>
      <p data-testid="invoice-label" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-xs font-semibold text-amber-950">
        {INVOICE_LABEL}
      </p>
      <SavedActLine act={savedDraft} />
      <SavedActLine act={savedPrice} />
      <NotLoaded testId="invoices-unavailable"
        lines={[...(rows === null ? [INVOICE_DRAFTS_NOT_LOADED] : []), ...(prices === null ? [PRICES_NOT_LOADED] : [])]} />
      <div className={prices === null ? "hidden" : "contents"}>
        {priceForms.map((p) => (
          <TeamPriceForm key={p.team_id} price={p} />
        ))}
      </div>
      {rows?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-emerald-900/20 bg-white/70 p-4 text-sm">
          Noch kein Rechnungsentwurf. Er entsteht von selbst, sobald ein Bericht einer übernommenen Schicht unterschrieben ist.
        </p>
      )}
      <ul className="grid gap-3" aria-label="Rechnungsentwürfe">
        {(rows ?? []).map((r) => (
          <li key={r.id}>
            <InvoiceDraftCard row={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function InvoiceDraftCard({ row }: { row: TeamInvoiceRow }) {
  const hydrated = useHydrated(); // TEAM-1-F3: write buttons not tappable before hydration
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // F1-GUARD: after an ok answer, the saved line while the carried render has not landed (no success reload, FIELD-57014a).
  const guard = useWriteGuard();

  async function run(act: string, call: () => Promise<{ ok: boolean; error?: string }>) {
    if (guard.blocked) return; // AUT-363: the stored act is not shown yet; nothing is sent again
    setBusy(true);
    setError(null);
    const tap = guard.tap();
    const res = await call();
    setBusy(false);
    if (!res.ok) setError(res.error ?? "Nicht gespeichert.");
    if (!res.ok) router.refresh(); // FIELD-57014a reload-after-failure: no action render came back
    else {
      guard.committed(tap, act);
      markSavedAct("invoice-drafts", act, tap);
    }
  }

  const refused = row.state === "refused";
  return (
    <article
      data-testid="invoice-draft"
      data-state={row.state}
      className={`grid gap-1 rounded-2xl border-l-4 bg-white p-3 text-sm ${refused ? "border-amber-500" : row.state === "void" ? "border-stone-400" : "border-emerald-600"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold break-words">{row.client_name ?? "Auftraggeber"} · {day(row.visit_date)}</p>
        <p data-testid="invoice-state" className="text-xs font-bold">{stateLabel(row.state, "team")}</p>
      </div>
      <p className="text-xs text-secondary">{row.team_name}</p>
      {refused ? (
        <p data-testid="invoice-refusal" role="status" className="font-semibold text-amber-900">
          {refusalLine(row.refusal_reason, row.recorded_minutes, row.ordered_minutes)}
        </p>
      ) : (
        <dl className="grid grid-cols-3 gap-1">
          <div><dt className="text-xs text-secondary">Stunden</dt><dd data-testid="invoice-hours">{formatHours(row.recorded_minutes)}</dd></div>
          <div><dt className="text-xs text-secondary">Preis pro Std.</dt><dd data-testid="invoice-price">{formatChf(row.price_per_hour)}</dd></div>
          <div><dt className="text-xs text-secondary">Betrag</dt><dd data-testid="invoice-amount" className="font-bold">{formatChf(row.amount_chf)}</dd></div>
        </dl>
      )}
      {row.state === "void" && <p data-testid="invoice-void-text" className="text-xs">{VOID_AFTER_SEND_TEXT}</p>}
      {row.state === "draft" && (
        <div className="grid gap-1">
          <button
            type="button"
            data-testid="invoice-send"
            disabled={busy || guard.blocked || !hydrated} aria-describedby={guard.describedBy}
            onClick={() => run(WRITE_ACT.invoiceSend, () => sendTeamInvoiceDraft({ draftId: row.id, idempotencyKey: crypto.randomUUID() }))}
            className="min-h-11 rounded-lg bg-emerald-800 px-4 font-semibold text-white disabled:opacity-60"
          >
            {SEND_BUTTON}
          </button>
          <p className="text-xs text-secondary">{SEND_HINT}</p>
        </div>
      )}
      {refused && canRetry(row.refusal_reason) && (
        <button
          type="button"
          data-testid="invoice-retry"
          disabled={busy || guard.blocked || !hydrated} aria-describedby={guard.describedBy}
          onClick={() => run(WRITE_ACT.invoiceRebuild, () => rebuildTeamInvoiceDraft({ reportId: row.report_id, idempotencyKey: crypto.randomUUID() }))}
          className="min-h-11 justify-self-start rounded-lg border border-emerald-800 px-4 font-semibold text-emerald-900 disabled:opacity-60"
        >
          Neu prüfen
        </button>
      )}
      {error && <p role="alert" className="text-xs font-semibold text-red-800">{error}</p>}
      <WriteCommittedLine guard={guard} />
    </article>
  );
}

/** Contract point 2 (a): the team sets its own standing price per hour; no NAVORA value, labelled as an example. */
function TeamPriceForm({ price }: { price: TeamPriceRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const marker = useRenderMarker() ?? null;
  const inputId = `team-price-${price.team_id}`;

  async function save(form: FormData) {
    const value = parsePrice(String(form.get("price") ?? ""));
    if (value === null) {
      setMessage({ kind: "error", text: "Bitte einen Preis zwischen 0 und 1000 CHF mit höchstens zwei Nachkommastellen eingeben." });
      return;
    }
    setBusy(true);
    setMessage(null);
    const res = await setTeamPrice({ teamId: price.team_id, price: value, idempotencyKey: crypto.randomUUID() });
    setBusy(false);
    if (res.ok) markSavedAct("team-prices", "Stundenpreis", marker);
    setMessage(res.ok ? { kind: "ok", text: "Preis gespeichert. Er gilt für Schichten, die ihr ab jetzt übernehmt." } : { kind: "error", text: res.error });
    if (!res.ok) router.refresh(); // FIELD-57014a reload-after-failure: no action render came back
  }

  return (
    <form action={save} aria-label={`Stundenpreis ${price.team_name}`} data-testid="team-price" className="grid gap-1 rounded-2xl bg-white p-3 text-sm">
      <p className="font-semibold">
        Stundenpreis {price.team_name}:{" "}
        <span data-testid="team-price-current">{price.price_per_hour === null ? "noch keiner" : formatChf(price.price_per_hour)}</span>
      </p>
      <p className="text-xs text-secondary">{PRICE_LABEL}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor={inputId} className="grid gap-1">
          <span className="text-xs font-semibold">Neuer Preis pro Stunde (CHF)</span>
          <input id={inputId} name="price" inputMode="decimal" required className="min-h-11 w-32 rounded-lg border border-stone-300 bg-white px-2" />
        </label>
        <button type="submit" disabled={busy} data-testid="team-price-save" className="min-h-11 rounded-lg border border-emerald-800 px-4 font-semibold text-emerald-900 disabled:opacity-60">
          Preis speichern
        </button>
      </div>
      {message && (
        <p role={message.kind === "error" ? "alert" : "status"} className={`text-xs font-semibold ${message.kind === "error" ? "text-red-800" : "text-emerald-900"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}
