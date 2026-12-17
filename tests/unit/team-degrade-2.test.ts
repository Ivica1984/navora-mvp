import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_LOADED_RELOAD_LABEL } from "@/components/feedback/NotLoaded";
import type { CaseLifecycle } from "@/features/lifecycle/queries";
import * as W from "@/features/team/section-reads";
import type { TeamCase } from "@/features/team/queries";

// TEAM-DEGRADE 2 (ADR-266): a part of /team or /operations that could not be read says so in its own place. Synthetic values.
type Answer = { data: unknown; error: { code: string; message: string } | null };
const FAILED: Answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
let answer: Answer = FAILED;
const logged: string[] = [];
const chain: Record<string, unknown> = {};
for (const step of ["select", "order", "limit"]) chain[step] = () => chain;
chain.then = (yes: (a: Answer) => unknown, no: (e: unknown) => unknown) => Promise.resolve(answer).then(yes, no);

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: { rpc: () => Promise.resolve(answer), from: () => chain }, user: { id: "me" } }) }));
vi.mock("@/lib/log", () => ({ logEvent: (_level: string, name: string) => logged.push(name), errorFields: () => ({}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/team", useSearchParams: () => new URLSearchParams(),
}));
beforeEach(() => {
  logged.length = 0;
});

const count = (html: string, text: string) => html.split(text).length - 1;

it("the eight reads: null and the same log line after an error, the empty value after an empty answer", async () => {
  const a = await import("@/features/assessment/queries");
  const i = await import("@/features/invoices/queries");
  const { getGpNotices } = await import("@/features/gp/queries");
  const { getBillingPreview } = await import("@/features/billing/queries");
  const { getCaseLifecycle } = await import("@/features/lifecycle/queries");
  const { getContinuity } = await import("@/features/team/queries");
  const reads: [string, () => Promise<unknown>, unknown][] = [
    ["assessment.load_failed", a.getTeamCaseAssessments, {}],
    ["assessment.instruments_load_failed", a.getAssessmentInstruments, []],
    ["gp.notices_load_failed", getGpNotices, []],
    ["bk_f.team_invoice_drafts_failed", i.getMyTeamInvoiceDrafts, []],
    ["bk_f.team_prices_failed", i.getMyTeamPrices, []],
    ["billing.preview_load_failed", () => getBillingPreview("2026-12-01"), []],
    ["lifecycle.load_failed", getCaseLifecycle, []],
    ["team.continuity_load_failed", () => getContinuity("2026-12-01"), []],
  ];
  for (const [event, read, empty] of reads) {
    logged.length = 0;
    answer = FAILED;
    expect(await read(), event).toBeNull();
    expect(logged).toEqual([event]);
    answer = { data: [], error: null };
    expect(await read(), event).toEqual(empty);
  }
});

const teamCase = (id: string) => ({
  case_id: id, team_id: "t", team_name: "Team A", client_name: `Testfall ${id}`, region: "Basel-Stadt", upcoming: [], care_plan: [], open_tasks: [], care_needs: [],
  members: [{ user_id: "me", qualification: "registered_nurse", me: true, name: "Anna Muster" }], needs_assessment_done: true, medical_order_status: null,
}) as unknown as TeamCase;
const lifecycle = (id: string, state: string) => ({
  case_id: id, team_name: "Team A", client_name: `Testfall ${id}`, lifecycle: state, last_reason: "hospital_stay", expected_end: null, suspended_visits: 2,
}) as unknown as CaseLifecycle;

async function team(extra: Record<string, unknown>) {
  const { default: TeamClient } = await import("@/app/(protected)/team/team-client");
  return renderToStaticMarkup(createElement(TeamClient, {
    offers: [], cases: [teamCase("01"), teamCase("02")], continuity: [], billing: [], month: "2026-12-01",
    lifecycle: [lifecycle("01", "active"), lifecycle("02", "paused"), lifecycle("03", "closed")], planStatus: [],
    signals: { rows: [], unavailable: false, notCurrentOrgs: [] }, renderedAt: Date.parse("2026-12-17T08:00:00Z"), ...extra,
  } as never));
}

describe("/team, case cards", () => {
  it("control: nothing is missing, and the empty words stand", async () => {
    const html = await team({});
    expect(html).not.toContain("nicht geladen");
    for (const shown of ["Noch keine Bedarfsabklärung erfasst.", "Pausiert: ", "Wiedereröffnen", "Keine Teams.", "Noch kein Rechnungsentwurf"]) expect(html).toContain(shown);
  });

  it("all five parts fail: one box with one button; every card carries each line; nothing claims «none»", async () => {
    const html = await team({ continuity: null, lifecycle: null, gpNotices: null, assessments: null, instruments: null });
    expect(count(html, 'data-testid="case-parts-unavailable"')).toBe(1);
    expect(count(html, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(html).toContain("Nicht geladen: Hausärztin/Hausarzt informiert · Fallstatus · Kontinuität · Bedarfsabklärung · Liste der Instrumente");
    for (const line of [W.CASE_STATUS_NOT_LOADED, W.CONTINUITY_NOT_LOADED, W.GP_NOTICES_NOT_LOADED, W.ASSESSMENTS_NOT_LOADED, W.PLAN_BASIS_NOT_LOADED]) {
      expect(count(html, line), line).toBe(2);
    }
    expect(html).toContain(W.CLOSED_CASES_NOT_LOADED);
    for (const gone of [W.INSTRUMENTS_NOT_LOADED, W.FORM_KEPT, "Noch keine Bedarfsabklärung erfasst.", "Bedarfsabklärung erfassen", "Pausieren", "Pausiert: ", "Fortsetzen", "Fall abschliessen", "Wiedereröffnen"]) {
      expect(html, gone).not.toContain(gone);
    }
    expect(count(html, ">Einsatz planen<")).toBe(2); // the database refuses a paused or closed case (0024)
  });

  it("only the instruments fail: the records stay with confirm and void, recording and replacing go", async () => {
    const record = {
      id: "r1", assessment_date: "2026-12-01", instrument_name: "Testinstrument", instrument_version: "1.0", instrument_third_party_mark: false, assessor_name: "Anna Muster",
      assessor_is_me: true, state: "unconfirmed", document_ref: null, minutes_a: null, period_a: null, minutes_b: null, period_b: null, minutes_c: null, period_c: null,
      supersedes_id: null, superseded_by: null, supersede_reason: null, current: true, created_at: "2026-12-01T08:00:00Z",
    };
    const assessments = { "01": { case_id: "01", records: [record], current_id: "r1", newer_events: [], plan_without_basis: false } };
    const working = await team({ cases: [teamCase("01")], assessments });
    expect(working).toContain("Korrigieren (ersetzen)");
    const html = await team({ cases: [teamCase("01")], assessments, instruments: null });
    for (const shown of [W.INSTRUMENTS_NOT_LOADED, "01.12.2026", "Als abklärende Pflegefachperson bestätigen", "Irrtümlich erfasst"]) expect(html).toContain(shown);
    for (const gone of ["Korrigieren (ersetzen)", ">Bedarfsabklärung erfassen<", W.ASSESSMENTS_NOT_LOADED]) expect(html).not.toContain(gone);
  });

  it("without a case there is no box for the cases", async () => {
    expect(await team({ cases: [], lifecycle: null, continuity: null })).not.toContain("case-parts-unavailable");
  });

  it("a case whose status row is missing in a working read looks as today", async () => {
    expect(await team({ lifecycle: [] })).not.toContain(W.CASE_STATUS_NOT_LOADED);
  });
});

describe("amounts", () => {
  const draft = {
    id: "d1", team_id: "t", team_name: "Team A", client_name: "Testheim", visit_date: "2026-12-10", state: "draft", refusal_reason: null, ordered_minutes: 60, recorded_minutes: 60,
    price_per_hour: 68, amount_chf: 68, currency: "CHF", report_id: "r", report_version: 1, created_at: "", sent_at: null, voided_at: null, void_reason: null,
  };
  const price = { team_id: "t", team_name: "Team A", price_per_hour: 68, currency: "CHF", set_at: null };

  it("prices fail: the draft stays and can be sent; drafts fail: never «Noch kein …»; both: one box", async () => {
    const { default: Section } = await import("@/app/(protected)/team/invoice-drafts-section");
    const html = (rows: unknown, prices: unknown) => renderToStaticMarkup(createElement(Section, { rows, prices } as never));
    const noPrices = html([draft], null);
    expect(noPrices).toContain(W.PRICES_NOT_LOADED);
    expect(noPrices).toContain('data-testid="invoice-send"');
    expect(noPrices).not.toContain("team-price");
    const noDrafts = html(null, [price]);
    expect(noDrafts).toContain(W.INVOICE_DRAFTS_NOT_LOADED);
    expect(noDrafts).toContain("team-price");
    expect(noDrafts).not.toContain("Noch kein Rechnungsentwurf");
    expect(count(html(null, null), NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(html([], [price])).toContain("Noch kein Rechnungsentwurf");
  });

  it("the estimate and the continuity panel: a line instead of «Keine …», and no figure", async () => {
    const { default: BillingPreview } = await import("@/components/billing/billing-preview");
    const { default: ContinuityPanel } = await import("@/app/(protected)/operations/continuity-panel");
    const estimate = renderToStaticMarkup(createElement(BillingPreview, { rows: null, month: "2026-12-01" }));
    expect(estimate).toContain(W.ESTIMATE_NOT_LOADED);
    expect(estimate).toContain(W.FACTS_NOT_OFFERED);
    expect(renderToStaticMarkup(createElement(BillingPreview, { rows: [], month: "2026-12-01" }))).toContain("Abrechnungsfakten erzeugen");
    for (const gone of ["Keine Teams.", "CHF", "Abrechnungsfakten erzeugen"]) expect(estimate).not.toContain(gone);
    const panel = renderToStaticMarkup(createElement(ContinuityPanel, { rows: null }));
    expect(panel).toContain(W.CONTINUITY_NOT_LOADED);
    expect(panel).not.toContain("Keine laufenden Fälle.");
  });
});
