"use client";

import { useState, useTransition } from "react";
import NotLoaded from "@/components/feedback/NotLoaded";
import { setOutsidePush, setWatchedHours } from "@/features/push/commands";
import type { AdminPush } from "@/features/push/queries";
import {
  ADMIN_PUSH_MESSAGES, HOURS_NOT_LOADED, NO_WATCHED_HOURS, OUTSIDE_LABEL, WATCHED_HOURS_HELP, WATCHED_HOURS_WHOLE_WEEK, WEEKDAYS,
  channelNotLoaded, formatWatchedDay, parseWatchedDay, type WatchedPeriod,
} from "@/features/push/rules";

const field = "min-h-10 rounded-lg border border-stone-300 bg-white px-2 text-sm";
const secondary = "min-h-10 rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold disabled:opacity-60";

// SIG2-3: the channel (off by default; only with a recorded DPF entry). SIG2-6: watched hours per weekday.
// EMPTY-FORM-GUARD (ADR-264): a part whose read failed (null) is named, and its switch or form is not offered.
export default function OutsideDelivery({ organizationId, push }: { organizationId: string; push: AdminPush }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { enabled, vendors, hours: stored } = push;
  const released = (vendors ?? []).filter((v) => v.dpf_swiss_status === "active" && v.dpf_read_on);

  const run = (call: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setError(null);
    setNotice(null);
    const r = await call();
    if (r.ok) setNotice("Gespeichert.");
    else setError(r.error ?? ADMIN_PUSH_MESSAGES.failed);
  });

  return (
    <section aria-label={OUTSIDE_LABEL} className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-5">
      <h3 className="text-lg font-bold">{OUTSIDE_LABEL} und besetzte Zeiten</h3>
      <p className="text-xs text-stone-600" data-ref="SIG1-8">
        Eine feste Nachricht ohne Klientendaten an Mitglieder, die eingeschaltet haben (Web-Push über Google oder Microsoft).
        Bis zur Freigabe durch die Clinical Owner bleibt diese Bedingung bestehen: jemand beobachtet die Signale in jeder geplanten Stunde.
      </p>
      {vendors && <ul className="grid gap-1 text-sm" aria-label="Anbieter">
        {vendors.map((v) => (
          <li key={v.vendor} data-testid="push-vendor">
            {v.legal_entity}, {v.country}: {v.dpf_swiss_status === "active" && v.dpf_read_on
              ? `Swiss-U.S. DPF aktiv (gelesen am ${v.dpf_read_on})`
              : "DPF-Eintrag nicht erfasst – nicht freigegeben"}
          </li>
        ))}
      </ul>}
      <NotLoaded testId="push-channel-unavailable" lines={channelNotLoaded(enabled, vendors !== null)} />
      {enabled !== null && <div className="flex flex-wrap items-center gap-2 text-sm">
        <span data-testid="push-channel" className="font-semibold">{enabled ? "Eingeschaltet" : "Ausgeschaltet"}</span>
        {(enabled || vendors) && <button type="button" className={secondary} disabled={pending || (!enabled && released.length === 0)}
          onClick={() => run(() => setOutsidePush({ organizationId, enabled: !enabled, idempotencyKey: crypto.randomUUID() }))}>
          {enabled ? "Ausschalten" : "Einschalten"}
        </button>}
        {!enabled && vendors && released.length === 0 && <span className="text-xs text-stone-600">{ADMIN_PUSH_MESSAGES.vendors_unverified}</span>}
      </div>}

      {/* A form taken off the page, not hidden: its fields take their content only when they first appear. */}
      {stored === null && <NotLoaded testId="watched-hours-unavailable" lines={[HOURS_NOT_LOADED]} />}
      {stored && <form method="post" className="grid gap-2 text-sm" aria-label="Besetzte Zeiten" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const hours: WatchedPeriod[] = [];
        for (let d = 1; d <= 7; d++) {
          const parsed = parseWatchedDay(d, String(f.get(`day${d}`) ?? ""));
          if (parsed === null) return setError(`${WEEKDAYS[d - 1]}: ${ADMIN_PUSH_MESSAGES.invalid}`);
          hours.push(...parsed);
        }
        run(() => setWatchedHours({ organizationId, hours, idempotencyKey: crypto.randomUUID() }));
      }}>
        <p className="text-xs text-stone-600">{WATCHED_HOURS_HELP}</p>
        {stored.length === 0 && <p data-testid="no-watched-hours" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm">{NO_WATCHED_HOURS}</p>}
        <div className="grid grid-cols-[3rem_1fr] items-center gap-2">
          {WEEKDAYS.map((label, i) => (
            <label key={label} className="contents">
              <span className="font-semibold">{label}</span>
              <input name={`day${i + 1}`} aria-label={`Besetzte Zeiten ${label}`} className={field}
                defaultValue={formatWatchedDay(stored.filter((h) => h.weekday === i + 1))} placeholder="07:00-20:00" />
            </label>
          ))}
        </div>
        <p data-testid="watched-hours-whole-week">{WATCHED_HOURS_WHOLE_WEEK}</p>
        <button type="submit" className={`${secondary} justify-self-start`} disabled={pending}>Zeiten speichern</button>
      </form>}
      {error && <p role="alert" data-testid="command-error" className="font-semibold text-rose-800">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-900">{notice}</p>}
    </section>
  );
}
