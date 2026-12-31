"use client";

import type { RegionOption } from "@/features/regions/rules";
import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useState } from "react";
import { convertPartnerRequest, linkReturningReferral, recordPartnerRequest, updateCaseIntake } from "@/features/intake/commands";
import { linkEffect, linkableLabel } from "@/features/returning/rules";
import type { IntakeCase, LinkableCase, OpenPartnerRequest } from "@/features/intake/queries";
import NotLoaded from "@/components/feedback/NotLoaded";
import CardHead, { CARD_BADGE_CLASS } from "@/components/layout/CardHead";
import { readAlertCategories } from "@/features/door/commands";
import type { AlertCategory } from "@/features/door/queries";
import SafetyAlertForm from "@/components/door/SafetyAlertForm";
import { ACCESS_HELP_TEXT, ALERT_CATEGORIES_NOT_LOADED } from "@/features/door/rules";
import {
  CANTONS,
  INSURANCE_TYPES,
  MEDICAL_ORDER_LABEL,
  MEDICAL_ORDER_STATUSES,
  PARTNER_TYPES,
  TASK_LABEL,
  URGENCIES,
  URGENCY_SOURCES,
  factsFromForm,
  parseMissing,
  parseServices,
  urgencyBadgeClass,
  urgencyBadgeText,
  urgencySourceLabel,
  urgencyWithSource,
  type ReadinessItem,
} from "@/features/intake/rules";
import { formatDayLabel, todayInZurich } from "@/features/field/rules";
import type { PostcodeOption } from "@/features/reach/queries";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-3";

// One value for every render: a new array each time would look like a new read.
const NO_CATEGORIES: AlertCategory[] = [];

/**
 * TEAM-AUTOPLAN-2 (0253): the listed postcodes (reference table, places only) for the case's service postcode in every
 * facts form of this page. null: the list could not be read; the field then says so and offers no value.
 */
const PostcodesContext = createContext<PostcodeOption[] | null>(null);

export default function IntakeClient({
  organizationId,
  regions = [],
  requests,
  cases,
  linkable,
  alertCategories = NO_CATEGORIES,
  postcodes = null,
}: {
  organizationId: string;
  /** B1.1-1 (ADR-186): the organisation's region list; the region is chosen, never typed. */
  regions?: RegionOption[];
  requests: OpenPartnerRequest[];
  cases: IntakeCase[];
  linkable: Record<string, LinkableCase[]>;
  /** DOOR1-4 (migration 0073): the active safety-alert categories (labels only); null: could not be loaded. */
  alertCategories?: AlertCategory[] | null;
  /** TEAM-AUTOPLAN-2 (0253): listed postcodes; null when the list could not be read. */
  postcodes?: PostcodeOption[] | null;
}) {
  // TEAM-DEGRADE 1 (ADR-265): the last categories that were read stay when a later read fails, so an open note is not
  // taken away. «Erneut laden» reads only the categories, never the page: nothing she has typed can be lost by it.
  const [categories, setCategories] = useState(alertCategories);
  const [shown, setShown] = useState(alertCategories);
  if (alertCategories !== shown) {
    setShown(alertCategories);
    if (alertCategories !== null) setCategories(alertCategories);
  }
  return (
    <PostcodesContext.Provider value={postcodes}>
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <NewRequestForm organizationId={organizationId} regions={regions} />
      <div className="grid content-start gap-6">
      <section aria-label="Fälle in Aufnahme" className="grid content-start gap-3">
        <h2 className="text-lg font-bold">Fälle in Aufnahme ({cases.length})</h2>
        {categories === null && (
          <NotLoaded testId="alert-categories-unavailable" lines={[ALERT_CATEGORIES_NOT_LOADED]}
            onReload={async () => {
              const read = await readAlertCategories().catch(() => null); // no answer: the line stays
              if (read !== null) setCategories(read);
            }} />
        )}
        {cases.length === 0 && (
          <p className="rounded-xl border border-dashed border-emerald-900/20 bg-white/70 p-4 text-sm">Keine unvollständigen Fälle.</p>
        )}
        <ul className="grid gap-3">
          {cases.map((c) => (
            <li key={c.case_id}>
              <IntakeCaseCard intakeCase={c} alertCategories={categories ?? []} />
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Offene Anfragen" className="grid content-start gap-3">
        <h2 className="text-lg font-bold">Offene Anfragen ({requests.length})</h2>
        {requests.length === 0 && (
          <p className="rounded-xl border border-dashed border-emerald-900/20 bg-white/70 p-4 text-sm">Keine offenen Anfragen.</p>
        )}
        <ul className="grid gap-3">
          {requests.map((r) => (
            <li key={r.id}>
              <RequestCard request={r} linkable={linkable[r.id] ?? []} />
            </li>
          ))}
        </ul>
      </section>
      </div>
    </div>
    </PostcodesContext.Provider>
  );
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" data-testid="command-error" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
      {message}
    </p>
  );
}

function NewRequestForm({ organizationId, regions }: { organizationId: string; regions: RegionOption[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [formKey, setFormKey] = useState(0);

  async function save(form: FormData) {
    setPending(true);
    setError(null);
    setSaved(false);
    const get = (k: string) => String(form.get(k) ?? "");
    const result = await recordPartnerRequest({
      organizationId,
      partnerName: get("partnerName"),
      partnerType: get("partnerType"),
      region: get("region"),
      city: get("city"),
      urgency: get("urgency"),
      urgencySource: get("urgencySource"),
      requestedStart: get("requestedStart"),
      timeInfo: get("timeInfo"),
      requestTitle: get("requestTitle"),
      needSummary: get("needSummary"),
      services: parseServices(get("services")),
      idempotencyKey: crypto.randomUUID(),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSaved(true);
    setFormKey((k) => k + 1);
    router.refresh();
  }

  return (
    <form key={formKey} action={save} aria-label="Neue Anfrage" className="grid content-start gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">Neue Anfrage erfassen</h2>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Zuweisende Stelle</span>
        <input name="partnerName" required minLength={2} maxLength={120} className={field} />
      </label>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Art</span>
          <select name="partnerType" className={field} defaultValue="Spital">
            {PARTNER_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        {/* IPA1-7: no preset level; the level is chosen with its source (no criteria in NAVORA). */}
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Dringlichkeit</span>
          <select name="urgency" required className={field} defaultValue="">
            <option value="" disabled>
              bitte wählen
            </option>
            {URGENCIES.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </label>
        <label className="col-span-2 grid gap-1 text-sm">
          <span className="font-semibold">Quelle der Dringlichkeit</span>
          <select name="urgencySource" required className={field} defaultValue="">
            <option value="" disabled>
              bitte wählen
            </option>
            {URGENCY_SOURCES.map((s) => (
              <option key={s} value={s}>{urgencySourceLabel(s)}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Region</span>
          <select name="region" required className={field} defaultValue="">
            <option value="" disabled>
              bitte wählen
            </option>
            {regions.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Ort</span>
          <input name="city" maxLength={80} className={field} />
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Titel</span>
        <input name="requestTitle" required minLength={3} maxLength={160} className={field} placeholder="z. B. Austritt nach Hüft-OP" />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Bedarf (Zusammenfassung)</span>
        <textarea name="needSummary" required minLength={3} maxLength={2000} rows={3} className="w-full min-w-0 rounded-lg border border-stone-300 bg-white p-2" />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Leistungen (mit Komma getrennt)</span>
        <input name="services" maxLength={1000} className={field} placeholder="Grundpflege, Wundversorgung" />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Zeitpunkt</span>
        <input name="timeInfo" maxLength={120} className={field} placeholder="z. B. ab Montag" />
      </label>
      {/* IPA1-8: shown to the team only; never orders, filters, escalates or sets a deadline. */}
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Gewünschter Beginn (laut Zuweiser)</span>
        <input name="requestedStart" type="date" min={todayInZurich()} className={field} />
      </label>
      <ErrorBox message={error} />
      {saved && <p role="status" className="text-sm font-semibold text-emerald-800">Anfrage gespeichert.</p>}
      <button type="submit" disabled={pending} className="min-h-12 rounded-xl bg-emerald-800 font-bold text-white disabled:opacity-60">
        {pending ? "Wird gespeichert …" : "Anfrage speichern"}
      </button>
    </form>
  );
}

export function RequestCard({ request, linkable }: { request: OpenPartnerRequest; linkable: LinkableCase[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // RET1: an explicit link to an earlier case, chosen by the intake role (no automatic identity matching).
  const [linkCaseId, setLinkCaseId] = useState("");
  const linked = linkable.find((c) => c.case_id === linkCaseId) ?? null;
  const resumes = linked?.lifecycle === "paused";

  async function convert(form: FormData) {
    setPending(true);
    setError(null);
    const common = {
      requestId: request.id,
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      consentConfirmed: form.get("consent") === "on",
      facts: factsFromForm((k) => String(form.get(k) ?? "")),
      idempotencyKey: crypto.randomUUID(),
    };
    const result = linked
      ? await linkReturningReferral({ ...common, caseId: linked.case_id, reason: String(form.get("linkReason") ?? "") })
      : await convertPartnerRequest(common);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // Not ready → the case appears under "Fälle in Aufnahme" with the missing items.
    router.refresh();
  }

  return (
    <article aria-label={`Anfrage ${request.request_title}`} className="rounded-2xl bg-white p-4 shadow-sm">
      <CardHead gapClass="gap-x-2" badge={
        <span className={`${CARD_BADGE_CLASS} rounded-full ${urgencyBadgeClass(request.urgency)}`}>{urgencyBadgeText(request.urgency)}</span>
      }>
        <h3 className="font-bold">{request.request_title}</h3>
        <p className="text-sm text-secondary">
          {request.partner_name}
          {request.partner_type ? ` · ${request.partner_type}` : ""} · {request.region}
          {request.city ? `, ${request.city}` : ""}
        </p>
      </CardHead>
      <p data-testid="urgency-source" className="mt-1 text-sm text-secondary">
        {urgencyWithSource(request.urgency, request.urgency_source)}
      </p>
      {request.referrer_requested_start && (
        <p className="text-sm text-secondary">
          Gewünschter Beginn (laut Zuweiser): {formatDayLabel(request.referrer_requested_start)}
        </p>
      )}
      <p className="mt-2 whitespace-pre-wrap text-sm">{request.need_summary}</p>
      {request.requested_services && request.requested_services.length > 0 && (
        <p className="mt-1 text-sm text-secondary">Leistungen: {request.requested_services.join(", ")}</p>
      )}
      {request.time_info && <p className="text-sm text-secondary">Zeitpunkt: {request.time_info}</p>}

      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 min-h-11 w-full rounded-xl border-2 border-emerald-800 font-bold text-emerald-900">
          Prüfen und in Fall überführen
        </button>
      ) : (
        // INTAKE-LINK-RESET (TEAM-FOLLOWUPS): onSubmit, not a function `action`. React reset the form after a refused
        // convert: the select showed «Nein, neue Klient:in» while its state kept the earlier case, so the next submit
        // would have linked (or resumed) a case she no longer saw chosen. Now the form keeps what she entered and the
        // select always shows the case that will be linked.
        <form method="post" onSubmit={(e) => { e.preventDefault(); if (!pending) void convert(new FormData(e.currentTarget)); }} className="mt-3 grid gap-2 rounded-xl bg-stone-50 p-3">
          {linkable.length > 0 && (
            <fieldset className="grid gap-2 rounded-xl border border-stone-200 bg-white p-3">
              <legend className="px-1 text-sm font-bold">Rückkehrende Klient:in?</legend>
              <label className="grid gap-1 text-sm">
                <span className="font-semibold">Mit früherem Fall verknüpfen (optional)</span>
                <select name="linkCaseId" value={linkCaseId} onChange={(e) => setLinkCaseId(e.target.value)} className={field}>
                  <option value="">Nein, neue Klient:in</option>
                  {linkable.map((c) => (
                    <option key={c.case_id} value={c.case_id}>{linkableLabel(c)}</option>
                  ))}
                </select>
              </label>
              {linked && (
                <>
                  <p data-testid="link-effect" className="text-sm text-emerald-900/80">{linkEffect(linked.lifecycle)}</p>
                  <label className="grid gap-1 text-sm">
                    <span className="font-semibold">Grund der Verknüpfung</span>
                    <input name="linkReason" required minLength={3} maxLength={300} className={field} placeholder="z. B. Austritt nach Spitalaufenthalt, gleiche Person" />
                  </label>
                </>
              )}
              <p className="text-xs text-secondary">Yunelora sucht keine Personen automatisch; nur ihr entscheidet über eine Verknüpfung.</p>
            </fieldset>
          )}
          {!resumes && (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
              <label className="grid gap-1 text-sm">
                <span className="font-semibold">Vorname</span>
                <input name="firstName" required maxLength={100} className={field} />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-semibold">Nachname</span>
                <input name="lastName" required maxLength={100} className={field} />
              </label>
            </div>
          )}
          <FactsFields />
          <label className="flex items-start gap-2 text-sm">
            <input name="consent" type="checkbox" required className="mt-1 size-5 shrink-0" />
            <span>
              Die Einwilligung der Klientin / des Klienten (oder der vertretungsberechtigten Person) zur Bearbeitung
              ihrer Daten durch Yunelora liegt vor.
            </span>
          </label>
          <ErrorBox message={error} />
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird überführt …" : resumes ? "Fall fortsetzen" : "Fall eröffnen"}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="min-h-11 rounded-xl border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
          <p className="text-xs text-secondary">
            Die Teamsuche startet erst, wenn Einwilligung, Wohnort, Versicherer und Versicherungsart sowie Bedarf mit
            Beginn vorliegen. Danach entscheiden die Teams der Region selbst über die Übernahme.
          </p>
        </form>
      )}
    </article>
  );
}

function FactsFields({ initial }: { initial?: Partial<IntakeCase> }) {
  const helpId = useId();
  const sel = "min-h-11 w-full min-w-0 rounded-lg border border-stone-300 bg-white px-2";
  const yn = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "");
  const postcodes = useContext(PostcodesContext);
  const postcodeHelp = useId();
  return (
    <fieldset className="grid gap-2 rounded-xl border border-stone-200 bg-white p-3">
      <legend className="px-1 text-sm font-bold">Angaben für Versorgung und Finanzierung</legend>
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Wohngemeinde</span>
          <input name="residence_municipality" maxLength={80} defaultValue={initial?.residence_municipality ?? ""} className={sel} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Kanton</span>
          <select name="residence_canton" defaultValue={initial?.residence_canton ?? ""} className={sel}>
            <option value="">–</option>
            {CANTONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {/* TEAM-AUTOPLAN-2 (0253): the service postcode, chosen from the list, never typed. «–» leaves it as it is. */}
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Postleitzahl Einsatzort</span>
          {postcodes === null ? (
            <span id={postcodeHelp} data-testid="intake-postcode-unavailable" className="text-xs text-secondary">
              PLZ-Liste nicht geladen. Die Postleitzahl kann später ergänzt werden.
            </span>
          ) : (
            <select name="plz" data-testid="intake-postcode" defaultValue="" className={sel}>
              <option value="">–</option>
              {postcodes.map((p) => (
                <option key={p.postcode} value={p.postcode}>{`${p.postcode} ${p.place_name}`}</option>
              ))}
            </select>
          )}
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Krankenversicherer</span>
          <input name="insurer_name" maxLength={120} defaultValue={initial?.insurer_name ?? ""} className={sel} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Versicherungsart</span>
          <select name="insurance_type" defaultValue={initial?.insurance_type ?? ""} className={sel}>
            <option value="">–</option>
            {INSURANCE_TYPES.map((t) => (
              <option key={t} value={t}>{t === "unknown" ? "unbekannt" : t === "private" ? "privat" : t}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Ärztliche Verordnung</span>
          <select name="medical_order_status" defaultValue={initial?.medical_order_status ?? ""} className={sel}>
            <option value="">–</option>
            {MEDICAL_ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{MEDICAL_ORDER_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Verordnung gültig bis</span>
          <input name="medical_order_valid_until" type="date" defaultValue={initial?.medical_order_valid_until ?? ""} className={sel} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Gewünschter Beginn</span>
          <input name="requested_start" type="date" defaultValue={initial?.requested_start ?? ""} className={sel} />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Erwartete Stunden pro Woche</span>
          <input
            name="expected_hours_per_week"
            type="number"
            inputMode="decimal"
            min={0.5}
            max={168}
            step={0.5}
            defaultValue={initial?.expected_hours_per_week ?? ""}
            className={sel}
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Hausärztin/-arzt bekannt</span>
          <select name="gp_named" defaultValue={yn(initial?.gp_named)} className={sel}>
            <option value="">offen</option>
            <option value="yes">ja</option>
            <option value="no">nein</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Andere Dienste aktiv</span>
          <select name="other_providers_active" defaultValue={yn(initial?.other_providers_active)} className={sel}>
            <option value="">offen</option>
            <option value="yes">ja</option>
            <option value="no">nein</option>
          </select>
        </label>
      </div>
      {/* AG-2 D-AG2-1 (a), migration 0258 (PROPOSED for the `po` release): Operations states the care need, as on a phone
          referral; a request the client sent herself carries none, so without it the team search cannot start. */}
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Pflegebedarf (Leistungen, mit Komma getrennt)</span>
        <input name="care_needs" maxLength={1000} defaultValue={initial?.care_needs?.join(", ") ?? ""} className={sel}
               placeholder="Grundpflege, Hauswirtschaft" aria-describedby={`${helpId}-needs`} />
        <span id={`${helpId}-needs`} className="text-xs text-secondary">
          Leer lassen behält den bisherigen Bedarf (bei einer neuen Anfrage: die Leistungen der Anfrage).
        </span>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Sprache / Verständigung</span>
        <input name="language_notes" maxLength={500} defaultValue={initial?.language_notes ?? ""} className={sel} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Zugang zur Wohnung</span>
        <input name="access_notes" maxLength={500} defaultValue={initial?.access_notes ?? ""} className={sel}
               aria-describedby={helpId} />
        {/* DOOR1-12 (0080), DOOR1-15 (0084): the same help text as the DOOR1-4 note; a code, a phone number or a postal
            code is refused ("Bitte keinen Code erfassen"). */}
        <span id={helpId} className="text-xs text-secondary">{ACCESS_HELP_TEXT}</span>
      </label>
    </fieldset>
  );
}

function MissingList({ missing }: { missing: ReadinessItem[] }) {
  if (missing.length === 0) return null;
  return (
    <div role="status" aria-label="Warum nicht bereit" className="rounded-lg border-l-4 border-amber-500 bg-amber-50 p-2 text-sm">
      <p className="font-bold text-amber-900">Noch nicht bereit für die Teamsuche:</p>
      <ul className="list-disc pl-5">
        {missing.map((m) => (
          <li key={m.item}>{m.reason}</li>
        ))}
      </ul>
    </div>
  );
}

function IntakeCaseCard({ intakeCase, alertCategories }: { intakeCase: IntakeCase; alertCategories: AlertCategory[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alertSaved, setAlertSaved] = useState<string | null>(null);
  const missing = parseMissing(intakeCase.missing);

  async function save(form: FormData) {
    setPending(true);
    setError(null);
    const result = await updateCaseIntake({
      caseId: intakeCase.case_id,
      facts: factsFromForm((k) => String(form.get(k) ?? "")),
      idempotencyKey: crypto.randomUUID(),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
    router.refresh();
  }

  return (
    <article aria-label={`Fall in Aufnahme ${intakeCase.client_name ?? ""}`} className="rounded-2xl bg-white p-4 shadow-sm">
      <h3 className="font-bold">{intakeCase.client_name ?? "Klient:in"}</h3>
      <p className="text-sm text-secondary">
        {intakeCase.region} · {intakeCase.urgency}
        {intakeCase.care_needs?.length ? ` · ${intakeCase.care_needs.join(", ")}` : ""}
      </p>
      <div className="mt-2">
        <MissingList missing={missing} />
      </div>
      {intakeCase.open_tasks.length > 0 && (
        <ul aria-label="Offene Aufgaben" className="mt-2 grid gap-1 text-sm">
          {intakeCase.open_tasks.map((t) => (
            <li key={t}>☐ {TASK_LABEL[t] ?? t}</li>
          ))}
        </ul>
      )}
      {/* DOOR1-4 (migration 0073): the intake records a value with its source; it does not read the values back
          (DOOR1-9: only the case's team and the covering member read them). */}
      {alertCategories.length > 0 && (
        <section aria-label="Sicherheitshinweise erfassen" className="mt-3 grid gap-2 rounded-xl bg-stone-50 p-3">
          {alertCategories.map((c) => (
            <div key={c.code} className="grid gap-1">
              <SafetyAlertForm
                caseId={intakeCase.case_id}
                category={c}
                label={`${c.label} erfassen`}
                defaultSource="referral"
                onSaved={() => setAlertSaved(c.label)}
              />
            </div>
          ))}
          {alertSaved && (
            <p role="status" className="text-xs text-emerald-900/80">
              {alertSaved}: erfasst. Sichtbar für das Team des Falls auf der Einsatzkarte, nicht in der Aufnahme.
            </p>
          )}
        </section>
      )}
      <ErrorBox message={error} />
      {!editing ? (
        <button type="button" onClick={() => setEditing(true)} className="mt-3 min-h-11 w-full rounded-xl border-2 border-emerald-800 font-bold text-emerald-900">
          Angaben ergänzen
        </button>
      ) : (
        <form action={save} aria-label="Angaben ergänzen" className="mt-3 grid gap-2">
          <FactsFields initial={intakeCase} />
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-emerald-800 font-bold text-white disabled:opacity-60">
              {pending ? "Wird gespeichert …" : "Speichern und prüfen"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-xl border border-stone-300 font-semibold">
              Abbrechen
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
