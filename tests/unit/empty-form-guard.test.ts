import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_LOADED_RELOAD_LABEL } from "@/components/feedback/NotLoaded";
import { channelNotLoaded, CHANNEL_NOT_LOADED, HOURS_NOT_LOADED, NO_WATCHED_HOURS, VENDORS_NOT_LOADED, WATCHED_HOURS_HELP, WATCHED_HOURS_WHOLE_WEEK } from "@/features/push/rules";
import type { AdminPush } from "@/features/push/queries";
import { VISIT_ALERTS_RELOAD_LABEL } from "@/features/team/aux-list";
import type { DayVersion } from "@/features/work/queries";
import {
  DAY_NOT_LOADED, PROPOSAL_NOT_LOADED, PROPOSAL_NOT_LOADED_CONFIRMED, VERSIONS_NOT_LOADED, dayFormMissing, type ProposalRow,
} from "@/features/work/rules";

// EMPTY-FORM-GUARD (#2712, AUT-397, ADR-264): a form whose current content could not be read is not offered. The reads say
// «failed» (null) apart from «nothing recorded»; the pages name the failed read. Synthetic values only.

type Answer = { data: unknown; error: { code: string; message: string } | null };
const FAILED: Answer = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } };
let answers: Record<string, Answer> = {};
const logged: string[] = [];

/** A fake client: `rpc(name)` and `from(table)` with any chain of filters answer what `answers` holds. */
const fakeClient = {
  rpc: (name: string) => Promise.resolve(answers[name]),
  from: (table: string) => {
    const chain: Record<string, unknown> = {};
    for (const step of ["select", "eq", "order", "maybeSingle"]) chain[step] = () => chain;
    chain.then = (ok: (a: Answer) => unknown, no: (e: unknown) => unknown) => Promise.resolve(answers[table]).then(ok, no);
    return chain;
  },
};

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser: async () => ({ supabase: fakeClient }) }));
vi.mock("@/lib/log", () => ({ logEvent: (_level: string, name: string) => logged.push(name), errorFields: () => ({}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("@/features/push/dispatch", () => ({ vapidPublicKey: () => null }));
vi.mock("@/features/push/commands", () => ({}));
vi.mock("@/features/work/commands", () => ({}));

beforeEach(() => {
  logged.length = 0;
  answers = {};
});

describe("the reads keep «failed» apart from «nothing recorded»", () => {
  it("/work: null and a log line after an error, the empty value after an empty answer", async () => {
    const q = await import("@/features/work/queries");
    answers = { my_working_time_notice: FAILED, my_working_day: FAILED, my_working_day_versions: FAILED };
    expect(await q.getWorkingTimeNotice()).toBeNull();
    expect(await q.getMyWorkingDay("2026-12-07")).toBeNull();
    expect(await q.getMyWorkingDayVersions("2026-12-07")).toBeNull();
    expect(logged).toEqual(["work.notice_failed", "work.proposal_failed", "work.versions_failed"]);
    answers = {
      my_working_time_notice: { data: { text_version: "work1-notice-v3", acknowledged: false }, error: null },
      my_working_day: { data: [], error: null }, my_working_day_versions: { data: [], error: null },
    };
    expect(await q.getWorkingTimeNotice()).toEqual({ textVersion: "work1-notice-v3", acknowledged: false });
    expect(await q.getMyWorkingDay("2026-12-07")).toEqual([]);
    expect(await q.getMyWorkingDayVersions("2026-12-07")).toEqual([]);
  });

  it("/admin: each of the three parts fails on its own", async () => {
    const { getAdminPush } = await import("@/features/push/queries");
    const empty = { organization_push_settings: { data: null, error: null }, push_vendors: { data: [], error: null }, organization_watched_hours: { data: [], error: null } };
    answers = empty; // no settings row means «off», not «failed»
    expect(await getAdminPush("org")).toEqual({ enabled: false, vendors: [], hours: [] });
    answers = { ...empty, organization_push_settings: FAILED };
    expect(await getAdminPush("org")).toEqual({ enabled: null, vendors: [], hours: [] });
    answers = { ...empty, push_vendors: FAILED };
    expect(await getAdminPush("org")).toEqual({ enabled: false, vendors: null, hours: [] });
    answers = { ...empty, organization_watched_hours: FAILED };
    expect(await getAdminPush("org")).toEqual({ enabled: false, vendors: [], hours: null });
  });
});

const VISIT: ProposalRow = { seq: 1, visit_no: 1, kind: "care", starts_at: "2026-12-07T07:00:00Z", ends_at: "2026-12-07T07:45:00Z", corrected: false };
const V1: DayVersion = {
  version: 1, confirmed_at: "2026-12-07T16:00:00Z", day_start: "2026-12-07T06:00:00Z", day_end: "2026-12-07T15:15:00Z",
  breaks_answer: "none", outside_answer: "none", entries: [], paid_minutes: 555, care_minutes: 0, break_minutes: 0, reason_code: null, note: null,
};
const EMPTY_DAY = "Keine Einsatzzeiten an diesem Tag.";
const CONFIRM = "Arbeitstag bestätigen";
const count = (html: string, text: string) => html.split(text).length - 1;

async function work(state: { acknowledged?: boolean | null; proposal: ProposalRow[] | null; versions: DayVersion[] | null }) {
  const { default: WorkClient } = await import("@/app/(protected)/work/work-client");
  return renderToStaticMarkup(createElement(WorkClient, {
    day: "2026-12-07", today: "2026-12-16", previousDay: "2026-12-06", nextDay: "2026-12-08", unexported: 0, acknowledged: true, ...state,
  }));
}

describe("/work: the day form", () => {
  it("rule: which read takes the form away", () => {
    expect(dayFormMissing([], [])).toEqual([]);
    expect(dayFormMissing(null, [])).toEqual([PROPOSAL_NOT_LOADED]);
    expect(dayFormMissing([], null)).toEqual([VERSIONS_NOT_LOADED]);
    expect(dayFormMissing(null, null)).toEqual([PROPOSAL_NOT_LOADED, VERSIONS_NOT_LOADED]);
    expect(dayFormMissing(null, [V1])).toEqual([]); // the form starts from her confirmed version
  });

  it("every read worked: the form as before, with and without visits", async () => {
    for (const proposal of [[], [VISIT]]) {
      const html = await work({ proposal, versions: [] });
      expect(html).toContain(CONFIRM);
      expect(html).not.toContain(NOT_LOADED_RELOAD_LABEL);
      expect(count(html, EMPTY_DAY)).toBe(proposal.length ? 0 : 1);
    }
  });

  it.each([
    ["proposal", { proposal: null, versions: [] }, [PROPOSAL_NOT_LOADED]],
    ["versions", { proposal: [VISIT], versions: null }, [VERSIONS_NOT_LOADED]],
    ["both", { proposal: null, versions: null }, [PROPOSAL_NOT_LOADED, VERSIONS_NOT_LOADED]],
  ])("%s failed: no form, the failed read is named, one reload; the export stays", async (_name, state, lines) => {
    const html = await work(state);
    for (const line of lines) expect(html).toContain(line);
    expect(count(html, NOT_LOADED_RELOAD_LABEL)).toBe(1);
    for (const gone of [CONFIRM, EMPTY_DAY, "Beginn des Arbeitstags?"]) expect(html).not.toContain(gone);
    expect(html).toContain("Als CSV herunterladen");
  });

  it("the state of the information text failed: neither the text nor the form", async () => {
    const html = await work({ acknowledged: null, proposal: [], versions: [] });
    expect(html).toContain(DAY_NOT_LOADED);
    for (const gone of ["Gelesen und verstanden", CONFIRM, EMPTY_DAY]) expect(html).not.toContain(gone);
    expect(await work({ acknowledged: false, proposal: [], versions: [] })).toContain("Gelesen und verstanden");
  });

  it("a confirmed day stays without its proposal, and does not claim that there were no visits", async () => {
    const html = await work({ proposal: null, versions: [V1] });
    expect(html).toContain("Bestätigt (Fassung 1)");
    expect(html).toContain("Korrigieren");
    expect(html).toContain(PROPOSAL_NOT_LOADED_CONFIRMED);
    expect(html).not.toContain(EMPTY_DAY);
    expect(await work({ proposal: [], versions: [V1] })).toContain(EMPTY_DAY);
  });
});

const RELEASED = { vendor: "google_fcm", legal_entity: "Google LLC", country: "USA", dpf_swiss_status: "active", dpf_read_on: "2026-12-01" };
async function admin(push: AdminPush) {
  const { default: OutsideDelivery } = await import("@/app/(protected)/admin/outside-section");
  return renderToStaticMarkup(createElement(OutsideDelivery, { organizationId: "org", push }));
}

describe("/admin: channel, vendors and watched hours", () => {
  it("every read worked: as before, and the form says that the whole week is saved (UXR-451)", async () => {
    const html = await admin({ enabled: false, vendors: [RELEASED], hours: [] });
    for (const shown of ["Ausgeschaltet", "Einschalten", NO_WATCHED_HOURS, "Zeiten speichern", WATCHED_HOURS_WHOLE_WEEK]) expect(html).toContain(shown);
    expect(html).not.toContain(NOT_LOADED_RELOAD_LABEL);
    expect(WATCHED_HOURS_HELP).not.toContain("Leer =");
  });

  it("the hours failed: no form and no «Keine besetzten Zeiten»; the switch stays", async () => {
    const html = await admin({ enabled: false, vendors: [RELEASED], hours: null });
    expect(html).toContain(HOURS_NOT_LOADED);
    for (const gone of [NO_WATCHED_HOURS, "Zeiten speichern", "<input"]) expect(html).not.toContain(gone);
    expect(html).toContain("Einschalten");
  });

  it("the channel failed: no state and no switch; the form stays", async () => {
    const html = await admin({ enabled: null, vendors: [RELEASED], hours: [] });
    expect(html).toContain(CHANNEL_NOT_LOADED);
    for (const gone of ["Ausgeschaltet", "Eingeschaltet", ">Einschalten<", ">Ausschalten<"]) expect(html).not.toContain(gone);
    expect(html).toContain("Zeiten speichern");
  });

  it("the vendors failed: never «kein Anbieter freigegeben»; off has no switch, on can still be switched off", async () => {
    const off = await admin({ enabled: false, vendors: null, hours: [] });
    expect(off).toContain(VENDORS_NOT_LOADED);
    for (const gone of ["Noch kein Anbieter freigegeben", ">Einschalten<"]) expect(off).not.toContain(gone);
    const on = await admin({ enabled: true, vendors: null, hours: [] });
    expect(on).toContain(VENDORS_NOT_LOADED);
    expect(on).toContain(">Ausschalten<");
  });

  it("rule: channel and vendors failed together are both named, without a promise about the switch", () => {
    expect(channelNotLoaded(null, false)).toEqual([CHANNEL_NOT_LOADED, VENDORS_NOT_LOADED]);
    expect(channelNotLoaded(null, true)).toEqual([CHANNEL_NOT_LOADED]);
    expect(channelNotLoaded(true, true)).toEqual([]);
    expect(channelNotLoaded(false, true)).toEqual([]);
  });
});

it("«Erneut laden» is the same word everywhere", () => expect(NOT_LOADED_RELOAD_LABEL).toBe(VISIT_ALERTS_RELOAD_LABEL));
