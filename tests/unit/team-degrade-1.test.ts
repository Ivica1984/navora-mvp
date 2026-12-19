import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_LOADED_RELOAD_LABEL } from "@/components/feedback/NotLoaded";
import { LOOKBACK_NOT_LOADED } from "@/features/ai/labels";
import { CONTRACTS_NOT_LOADED, CONTRACT_END_NOT_LOADED, MY_CONTRACT_END_NOT_LOADED } from "@/features/contract-end/rules";
import { ALERT_CATEGORIES_NOT_LOADED } from "@/features/door/rules";
import { CANDIDATES_NOT_LOADED, NOBODY_LINE, teamOfferView, type TeamOrderOfferRow } from "@/features/orders/offer-rules";
import { OUTSIDE_DELIVERY_NOT_LOADED, SIDE_LISTS_HINT, SIDE_LIST_NAME, sideListLines, teamNoticeLines } from "@/features/team/side-lists";
import { UNEXPORTED_NOT_LOADED } from "@/features/work/rules";

// TEAM-DEGRADE 1 (UXR-450, CGR-377, AUT-398, ADR-265): a list that could not be read says so. Synthetic values only.
type Answer = { data: unknown; error: { code: string; message: string } | null };
const FAILED: Answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
const ok = (data: unknown): Answer => ({ data, error: null });
let answers: Record<string, Answer> = {};
const logged: string[] = [];

/** `rpc(name, args)` answers `name:<team>` first, then `name`; `from(table)` answers with any chain of filters. */
const fakeClient = {
  rpc: (name: string, args?: { p_team_id?: string }) => Promise.resolve(answers[`${name}:${args?.p_team_id}`] ?? answers[name]),
  from: (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const step of ["select", "eq", "in", "order"]) chain[step] = () => chain;
    chain.then = (yes: (a: Answer) => unknown, no: (e: unknown) => unknown) => Promise.resolve(answers[table]).then(yes, no);
    return chain;
  },
};

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient, user: { id: "me" } }) }));
vi.mock("@/lib/log", () => ({ logEvent: (_level: string, name: string) => logged.push(name), errorFields: () => ({}) }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }), usePathname: () => "/team", useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  logged.length = 0;
  answers = {};
});

const count = (html: string, text: string) => html.split(text).length - 1;

describe("the reads keep «failed» apart from «empty», and log as before", () => {
  it("side lists, contracts and safety-alert categories: null after an error, the empty value after an empty answer", async () => {
    const c = await import("@/features/contract-end/queries");
    const { getTeamPushStatus } = await import("@/features/push/queries");
    const { getActiveAlertCategories } = await import("@/features/door/queries");
    const names = ["contract_end_handover", "team_successor_items", "member_contract_events", "team_push_status", "active_safety_alert_categories"];
    answers = Object.fromEntries(names.map((n) => [n, FAILED]));
    for (const read of [c.getContractEndHandover(), c.getSuccessorItems(), c.getAdminContracts("org"), getTeamPushStatus(), getActiveAlertCategories()]) {
      expect(await read).toBeNull();
    }
    expect(logged).toEqual(expect.arrayContaining([
      "contract_end.handover_failed", "contract_end.successor_failed", "contract_end.contracts_failed", "push.team_status_failed", "door.categories_load_failed",
    ]));
    answers = Object.fromEntries(names.map((n) => [n, ok([])]));
    for (const read of [c.getContractEndHandover(), c.getSuccessorItems(), getTeamPushStatus(), getActiveAlertCategories()]) expect(await read).toEqual([]);
    expect(await c.getAdminContracts("org")).toEqual({});
  });

  it("/work: «none» is not «failed», also for the count after her access end", async () => {
    const { getMyContractEnd } = await import("@/features/contract-end/queries");
    const { getMyUnexportedDays } = await import("@/features/work/queries");
    answers = { my_contract_end: FAILED, my_unexported_working_days: FAILED };
    expect(await getMyContractEnd()).toEqual({ value: null, failed: true });
    expect(await getMyUnexportedDays()).toEqual({ value: null, failed: true });
    answers = { my_contract_end: ok(null), my_unexported_working_days: ok(null) };
    expect(await getMyContractEnd()).toEqual({ value: null, failed: false });
    expect(await getMyUnexportedDays()).toEqual({ value: null, failed: false });
  });

  it("admissions: one of two teams fails, the other stays and the list counts as incomplete", async () => {
    const { getMyTeamAdmissions } = await import("@/features/admission/queries");
    const on = ok({ enabled: true, consents_needed: 2, lapse_days: 14, proposals: [] });
    answers = { team_memberships: ok([{ team_id: "a", teams: { name: "Team A" } }, { team_id: "b", teams: { name: "Team B" } }]), "team_admissions:a": on, "team_admissions:b": on };
    expect(await getMyTeamAdmissions()).toMatchObject({ views: [{ teamName: "Team A" }, { teamName: "Team B" }], incomplete: false });
    answers["team_admissions:b"] = FAILED;
    const one = await getMyTeamAdmissions();
    expect(one.views.map((v) => v.teamName)).toEqual(["Team A"]);
    expect(one.incomplete).toBe(true);
    answers.team_memberships = FAILED;
    expect(await getMyTeamAdmissions()).toEqual({ views: [], incomplete: true });
  });

  const OFFER = {
    order_id: "o1", team_id: "t1", sentence: "Schicht", starts_at: "2026-12-21T06:00:00Z", ends_at: "2026-12-21T14:30:00Z", offer_state: "open",
    caller_free: true, reasons: ["member_free"], release_kind: null, released_member_id: null, taken_member_id: null, taken_by: null, latest_cover_at: null,
  } as unknown as TeamOrderOfferRow;

  it("shift offers: a failed list of persons is never «Niemand …»; a really empty one is", async () => {
    const { getTeamShiftOffers } = await import("@/features/orders/team-queries");
    answers = { team_order_offers: ok([OFFER]), team_take_candidates: FAILED, member_profiles: ok([]) };
    const failed = (await getTeamShiftOffers())![0].view;
    expect(failed).toMatchObject({ kind: "offer", candidatesLine: CANDIDATES_NOT_LOADED, nobodyLine: null, callerNotFree: null, chooseLabel: null, preselected: null, reasonLine: null });
    expect(logged).toEqual(["orders.take_candidates_failed"]);
    answers.team_take_candidates = ok([]);
    expect((await getTeamShiftOffers())![0].view).toMatchObject({ candidatesLine: null, nobodyLine: NOBODY_LINE });
    answers.team_take_candidates = ok([{ order_id: "o1", team_id: "t1", user_id: "me", is_caller: true }]);
    expect((await getTeamShiftOffers())![0].view).toMatchObject({ candidatesLine: null, nobodyLine: null, preselected: "me", chooseLabel: "Person wählen" });
  });

  it("the offer card names the failed read, keeps «Ablehnen» and offers no take", async () => {
    const { default: ShiftOffersSection } = await import("@/app/(protected)/team/shift-offers-section");
    const card = (candidates: Parameters<typeof teamOfferView>[3]) =>
      renderToStaticMarkup(createElement(ShiftOffersSection, { offers: [{ row: OFFER, view: teamOfferView(OFFER, "me", new Map([["me", "Anna Muster"]]), candidates) }] }));
    const failed = card(null);
    expect(failed).toContain(CANDIDATES_NOT_LOADED);
    expect(count(failed, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(failed).toContain(">Ablehnen<");
    for (const gone of [NOBODY_LINE, "Wählt, wer geht", "Person wählen", "Übernehmen mit"]) expect(failed).not.toContain(gone);
    expect(card([])).toContain(NOBODY_LINE);
    expect(card([{ user_id: "me", is_caller: true }])).toContain("Übernehmen mit Anna");
  });
});

describe("/team: one box names every missing list (UXR-450)", () => {
  async function team(extra: Record<string, unknown>) {
    const { default: TeamClient } = await import("@/app/(protected)/team/team-client");
    return renderToStaticMarkup(createElement(TeamClient, {
      offers: [], cases: [], continuity: [], billing: [], month: "2026-12-01", lifecycle: [], planStatus: [], signals: { rows: [], unavailable: false, notCurrentOrgs: [] },
      visitAlertsUnavailable: true, renderedAt: Date.parse("2026-12-17T08:00:00Z"), ...extra,
    } as never));
  }

  it("rule: page order, one line, the hint; the sentence about signals stands for itself", () => {
    expect(sideListLines([])).toEqual([]);
    expect(sideListLines(["leavers"])).toEqual([{ text: `Nicht geladen: ${SIDE_LIST_NAME.leavers}`, hint: SIDE_LISTS_HINT }]);
    expect(sideListLines(["admissions", "leavers", "lookback", "successors"])[0].text)
      .toBe("Nicht geladen: Rückblick nach einem Stopp · Offene Verantwortung nach Austritt · Austritte in den nächsten 14 Tagen · Aufnahme ins Team");
    expect(teamNoticeLines([], false)).toEqual([]);
    expect(teamNoticeLines([], true)).toEqual([{ text: OUTSIDE_DELIVERY_NOT_LOADED }]);
    expect(teamNoticeLines(["leavers"], true)).toHaveLength(2);
  });

  it("several lists fail: one box, below the hint on visits and above the shift offers; none fails: no box", async () => {
    const html = await team({ missingLists: ["successors", "leavers", "admissions"], pushStatus: null });
    expect(count(html, 'data-testid="side-lists-unavailable"')).toBe(1);
    expect(html).toContain(OUTSIDE_DELIVERY_NOT_LOADED);
    const at = (text: string) => html.indexOf(text);
    expect(at("visit-alerts-unavailable")).toBeGreaterThan(-1);
    expect(at("side-lists-unavailable")).toBeGreaterThan(at("visit-alerts-unavailable"));
    expect(at('data-testid="shift-offers"')).toBeGreaterThan(at("side-lists-unavailable"));
    expect(await team({})).not.toContain("side-lists-unavailable");
  });
});

describe("/team/rueckblick, /admin, /work and /intake", () => {
  const STOP = "00000000-0000-4000-a000-000000000001";
  it("/team/rueckblick: no count and never «Keine offenen Werte …» after a failed read", async () => {
    const { default: Page } = await import("@/app/(protected)/team/rueckblick/[stopId]/page");
    const html = async () => renderToStaticMarkup(await Page({ params: Promise.resolve({ stopId: STOP }) }));
    answers = { agent_stop_lookback: ok([]), team_lookback_stops: FAILED };
    const failed = await html();
    expect(failed).toContain(LOOKBACK_NOT_LOADED);
    for (const gone of ["Keine offenen Werte", "lookback-open-count"]) expect(failed).not.toContain(gone);
    answers.team_lookback_stops = ok([]);
    const empty = await html();
    expect(empty).toContain("Keine offenen Werte");
    expect(empty).toContain("lookback-open-count");
  });

  it("/admin: without the contracts no control for the contract end, and the row says so", async () => {
    const { ContractEndControl } = await import("@/app/(protected)/admin/contract-end-section");
    const control = (props: object) => renderToStaticMarkup(createElement(ContractEndControl, { userId: "u", contract: undefined, today: "2026-12-17", enabled: true, ...props }));
    const failed = control({ unavailable: true });
    expect(failed).toContain(CONTRACT_END_NOT_LOADED);
    expect(failed).not.toContain("<button");
    expect(control({})).toContain("Vertragsende erfassen");
    expect(control({ contract: { startDate: null, endDate: "2026-12-30" } })).toContain("Vertragsende ändern");
  });

  it("/admin: leavers and contracts fail together: one box, one button, both named", async () => {
    const { default: AdminClient } = await import("@/app/(protected)/admin/admin-client");
    const data = { organizationId: "org", members: [], invitations: [], teams: [], deadlines: [], rules: [], access: {}, lastAccessEventAt: {}, regions: [] };
    const admin = (props: object) => renderToStaticMarkup(createElement(AdminClient, { data, today: "2026-12-17", ...props } as never));
    const failed = admin({ leavers: null, contracts: null });
    expect(failed).toContain(`Nicht geladen: ${SIDE_LIST_NAME.leavers}`);
    expect(failed).toContain(CONTRACTS_NOT_LOADED);
    expect(count(failed, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    expect(admin({})).not.toContain("admin-lists-unavailable");
  });

  it("/work: each missing line is named and the day can still be confirmed; after her access end nothing is claimed", async () => {
    const { default: WorkClient } = await import("@/app/(protected)/work/work-client");
    const work = (props: object) => renderToStaticMarkup(createElement(WorkClient, {
      day: "2026-12-07", today: "2026-12-17", previousDay: "2026-12-06", nextDay: "2026-12-08", unexported: null, acknowledged: true, proposal: [], versions: [], ...props,
    }));
    const failed = work({ unexportedFailed: true, contractEndFailed: true });
    for (const shown of [UNEXPORTED_NOT_LOADED, MY_CONTRACT_END_NOT_LOADED, "Arbeitstag bestätigen"]) expect(failed).toContain(shown);
    expect(failed).not.toContain(NOT_LOADED_RELOAD_LABEL); // a reload could take away the day she is typing
    const asToday = work({});
    for (const gone of [UNEXPORTED_NOT_LOADED, MY_CONTRACT_END_NOT_LOADED]) expect(asToday).not.toContain(gone);
  });

  it("/intake: the line stands instead of nothing; an empty list looks as today", async () => {
    const { default: IntakeClient } = await import("@/app/(protected)/intake/intake-client");
    const intake = (alertCategories: unknown) => renderToStaticMarkup(createElement(IntakeClient, { organizationId: "org", requests: [], cases: [], linkable: {}, alertCategories } as never));
    expect(intake(null)).toContain(ALERT_CATEGORIES_NOT_LOADED);
    expect(intake(null)).toContain("Anfrage speichern");
    expect(intake([])).not.toContain(ALERT_CATEGORIES_NOT_LOADED);
  });
});
