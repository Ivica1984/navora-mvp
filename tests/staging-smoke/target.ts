// ADR-205 (founder decision 2026-11-18 ca. 23:00, live to `eng`: «Variante b»): the staging smoke clicks the founder's
// two paths in the real staging app with the three demo accounts (FE-086b). This module decides where it may run and
// with which accounts. It never skips: a missing password or a wrong host fails the run, because a skipped smoke is
// not a verification (FE-071 (4)). Passwords come only from the environment (GitHub repository secrets); they are
// never written to a file, a log line, an artifact or a comment.

import { ASSESSMENT_MINUTES, CARE_MINUTES, LAST_SLOT_END_MINUTE, durchgangSlots, hhmm, zurichDay, zurichMinuteOfDay, type DurchgangSlots, type Slot } from "../e2e/support/durchgang-time";
import { TAKE_HEADING } from "@/features/field/heading";
import { formatDayLabel } from "@/features/field/rules";
import { TAKE_ENDED_STATUS } from "@/features/field/take-end";
import { OFFER_TAKEN_LINE } from "@/lib/ui/stale-view-text";

/** The only host the smoke may open. Changing it is a reviewed code change, not a setting. */
export const STAGING_HOSTS = Object.freeze(["navora-staging.onrender.com"]);

/** The live Supabase project (never touched by any agent or job). */
const LIVE_PROJECT = "jwmfxrmougneeceldhsa";

export type Env = Record<string, string | undefined>;

/** The base URL of the staging app, or an error naming why the smoke must not run. */
export function stagingTarget(env: Env): string {
  const raw = (env.STAGING_SMOKE_BASE_URL ?? "").trim() || `https://${STAGING_HOSTS[0]}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("staging-smoke: STAGING_SMOKE_BASE_URL is not a URL");
  }
  if (raw.includes(LIVE_PROJECT)) throw new Error("staging-smoke: the live project is never a target");
  if (url.protocol !== "https:") throw new Error("staging-smoke: only https");
  if (!STAGING_HOSTS.includes(url.hostname)) throw new Error(`staging-smoke: host ${url.hostname} is not a staging host`);
  if (url.username || url.password) throw new Error("staging-smoke: no credentials in the URL");
  return url.origin;
}

export type Role = "kunde" | "pflegeBs" | "pflegeNord";

/** The three demo accounts on staging (FE-086b). E-mail addresses are the synthetic seed's; they are not secret. */
export const SMOKE_EMAILS: Readonly<Record<Role, string>> = Object.freeze({
  kunde: "kundebs.test@navora.test",
  pflegeBs: "pflegebs.test@navora.test",
  pflegeNord: "pflege.test@navora.test",
});

/**
 * SIGN-IN-WAIT-F1 path 27, condition 1 of `po` (2026-12-18 09:39 on #2811): the log says in plain words that «Abmelden»
 * ended every session of the account on all devices (SIGN-OUT-SCOPE, OPEN). One sentence; the address is synthetic.
 */
export function path27SignOutScopeLine(role: Role = "pflegeNord"): string {
  return `[smoke-action] path 27: this run ended every session of ${SMOKE_EMAILS[role]} on all devices; whoever was signed in with this account on staging is signed out and signs in again.`;
}

/** The session cookie of @supabase/ssr (`sb-<ref>-auth-token`) and its chunks `.0`, `.1`, …; not the code verifier. */
const SESSION_COOKIE = /^(sb-[^.]+-auth-token)(?:\.(\d+))?$/;
/** What may stand in the line for `alg` or `kid`. Anything else is not printed (the line never carries foreign text). */
const HEADER_WORD = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * SIGNED-OUT-SAID, staging (brief docs/agents/briefs/SIGNED-OUT-SAID.md «Staging», proposal (2) of #2806; AUT-409):
 * which key signed her access token, read from the token's header alone. The line names only `alg` and `kid`; never the
 * cookie, the token, its payload or its signature. With an asymmetric key (ES256 on `navora-staging`, read 2026-12-18)
 * the proxy checks the token locally; a symmetric one (HS256) would make it ask the sign-in service on every request. The
 * line also shows a later rotation. It never throws: what it cannot read it says, with a fixed reason and no content.
 */
export function tokenHeaderLine(cookies: ReadonlyArray<{ name: string; value: string }>, label: string): string {
  const lead = `[smoke-action] ${label}: access token header`;
  const parts = new Map<string, Array<{ index: number; value: string }>>();
  for (const { name, value } of cookies) {
    const match = SESSION_COOKIE.exec(name);
    if (!match) continue;
    const list = parts.get(match[1]) ?? [];
    list.push({ index: match[2] === undefined ? -1 : Number(match[2]), value });
    parts.set(match[1], list);
  }
  if (parts.size === 0) return `${lead} not readable (no session cookie)`;
  if (parts.size > 1) return `${lead} not readable (session cookies of more than one project)`;
  const [chunks] = [...parts.values()];
  chunks.sort((a, b) => a.index - b.index);
  if (chunks.length > 1 && chunks.some((c) => c.index < 0)) return `${lead} not readable (whole and chunked cookie at once)`;
  try {
    let raw = chunks.map((c) => c.value).join("");
    if (raw.startsWith("base64-")) raw = Buffer.from(raw.slice("base64-".length), "base64url").toString("utf8");
    const session: unknown = JSON.parse(raw);
    const token = session && typeof session === "object" ? (session as { access_token?: unknown }).access_token : undefined;
    if (typeof token !== "string" || token.split(".").length !== 3) return `${lead} not readable (no access token)`;
    const header: unknown = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
    if (!header || typeof header !== "object") return `${lead} not readable (header is not an object)`;
    const { alg, kid } = header as { alg?: unknown; kid?: unknown };
    if (typeof alg !== "string" || !HEADER_WORD.test(alg)) return `${lead} not readable (alg missing or unexpected)`;
    if (kid !== undefined && (typeof kid !== "string" || !HEADER_WORD.test(kid))) return `${lead} not readable (kid unexpected)`;
    return `${lead}: alg=${alg} kid=${kid ?? "none"}`;
  } catch {
    return `${lead} not readable (cookie is not a session)`;
  }
}

const PASSWORD_VARS: Readonly<Record<Role, string>> = Object.freeze({
  kunde: "STAGING_SMOKE_PW_KUNDEBS",
  pflegeBs: "STAGING_SMOKE_PW_PFLEGEBS",
  pflegeNord: "STAGING_SMOKE_PW_PFLEGE",
});

/** E-mail and password per role. Throws, naming only the missing variable names (never a value). */
export function smokeAccounts(env: Env): Record<Role, { email: string; password: string }> {
  const missing = (Object.keys(PASSWORD_VARS) as Role[])
    .filter((r) => !(env[PASSWORD_VARS[r]] ?? "").trim())
    .map((r) => PASSWORD_VARS[r]);
  if (missing.length) throw new Error(`staging-smoke: missing secrets ${missing.join(", ")}`);
  const out = {} as Record<Role, { email: string; password: string }>;
  for (const r of Object.keys(PASSWORD_VARS) as Role[]) {
    out[r] = { email: SMOKE_EMAILS[r], password: (env[PASSWORD_VARS[r]] as string).trim() };
  }
  return out;
}

/**
 * READ-COST-3 R1 (brief READ-COST-3.md Q2 and Q9, `po` 2026-12-26 06:39): the smoke's fresh synthetic client and home
 * lead, created by the `staging-accounts` workflow (scripts/staging/accounts-create-r1.sql) only when the founder has set
 * STAGING_SMOKE_PW_KUNDE2BS. The paths that place orders or plan the home sign in with it instead of kundebs.test, so no
 * read of theirs touches kundebs.test's older rows (nothing is deleted). Paths 19 to 22 stay on kundebs.test: the station
 * accounts and their accesses belong to its home «Testheim Rhein»; paths 23, 24 and 27 do not read the client's orders.
 * Without the secret every path stays on kundebs.test (no red smoke because a secret is missing; Q9 (b)).
 */
export const R1_CLIENT_EMAIL = "kunde2bs.test@navora.test";
export const R1_PASSWORD_VAR = "STAGING_SMOKE_PW_KUNDE2BS";
export const R1_PATHS: readonly number[] = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 18]);

/** The R1 client account, or null when its secret is not set (never throws for it; never prints the value). */
export function r1Client(env: Env): { email: string; password: string } | null {
  const password = (env[R1_PASSWORD_VAR] ?? "").trim();
  return password ? { email: R1_CLIENT_EMAIL, password } : null;
}

/** True when the test titled `title` («path N: …») signs in as the R1 client instead of kundebs.test. */
export function usesR1Client(title: string, r1Present: boolean): boolean {
  const m = /^path (\d+):/.exec(title);
  return r1Present && m !== null && R1_PATHS.includes(Number(m[1]));
}

/**
 * AG-1 S6 (contract docs/engineering/contract-drafts/AG-1.md §2 S6, §7 AG-Q6; FE-175 (b)): one synthetic staging client
 * per client kind, created by the `staging-accounts` workflow (scripts/staging/accounts-create-ag1.sql) only when the
 * founder has set STAGING_SMOKE_PW_AG1 (one secret for the three accounts). Path 28 reads /order and /heim with them,
 * read-only (no order is placed, nothing is left on staging). Without the secret path 28 is a named precondition
 * (scripts/staging-smoke-preconditions.mjs, «Vorbedingung fehlt»): left out by name, the run is never green and never
 * full, so it is never counted as staging evidence for AG-1. Started without the secret it fails with `AG1_NOT_RUN`.
 */
export const AG1_PASSWORD_VAR = "STAGING_SMOKE_PW_AG1";
export const AG1_CLIENT_EMAILS = Object.freeze({
  household: "privatbs.test@navora.test",
  hospital_ward: "spitalbs.test@navora.test",
  home: "heimkundebs.test@navora.test",
} as const);
export const AG1_NOT_RUN = `path 28: not-run (secret missing): ${AG1_PASSWORD_VAR}`;

/** The three AG-1 client accounts, or null when their secret is not set (never throws for it; never prints the value). */
export function ag1Clients(env: Env): Record<keyof typeof AG1_CLIENT_EMAILS, { email: string; password: string }> | null {
  const password = (env[AG1_PASSWORD_VAR] ?? "").trim();
  if (!password) return null;
  return {
    household: { email: AG1_CLIENT_EMAILS.household, password },
    hospital_ward: { email: AG1_CLIENT_EMAILS.hospital_ward, password },
    home: { email: AG1_CLIENT_EMAILS.home, password },
  };
}

/**
 * AG-2 S6 sending path 29 (contract docs/engineering/contract-drafts/AG-2.md §3 S6, FE-175 (b), AG-Q1): the household
 * client asks for care at home for herself, Operations of Testorganisation S states the need and opens the case, the Basel
 * nurse reads the offer with the need's source (AUT-485) and no client name, takes it, reads that the needs assessment
 * comes first, and closes the case; the household then reads «Fall abgeschlossen». It needs the household account
 * (STAGING_SMOKE_PW_AG1) and the Operations account (STAGING_SMOKE_PW_OPSBS); without either it is a named
 * precondition (scripts/staging-smoke-preconditions.mjs), started anyway it fails with ag2SendNotRun's text.
 *
 * Own records only (LEARNINGS Kernregel 9): the request carries no free text, so the run marks it by its wished start,
 * AG2_SEND_FIRST_OFFSET + (2 × run number + pass mod AG2_SEND_OFFSET_SPAN) days ahead, which differs between consecutive runs and between a run and its one rerun; the
 * case gets the run's own name (path29Names). The path acts only on the one /intake card and the one /team offer that
 * carry this run's wished start, and on the case with this run's name. Earlier residue is counted, never touched.
 */
export const AG2_SEND_PASSWORD_VARS = Object.freeze([AG1_PASSWORD_VAR, "STAGING_SMOKE_PW_OPSBS"] as const);
/** The fixed title `request_care_at_home` gives a household's own request, and the team search's title of it. */
export const AG2_SELF_TITLE = "Pflege zu Hause angefragt (Privatperson, selbst)";
export const AG2_SELF_OFFER_TITLE = `Teamsuche: ${AG2_SELF_TITLE}`;
/** The source in words on the /intake card (the household account's display name and kind). */
export const AG2_SELF_SOURCE = "Haushalt Muster (synthetisch) · Privatperson, selbst";
/** A Basel-Stadt service postcode of the synthetic list (the same as the CI e2e). */
export const AG2_SEND_POSTCODE = "4051";
export const AG2_SEND_FIRST_OFFSET = 20;
export const AG2_SEND_OFFSET_SPAN = 60;

/** The named not-run text when a secret path 29 needs is missing (names only), or null when both are set. */
export function ag2SendNotRun(env: Env): string | null {
  const missing = AG2_SEND_PASSWORD_VARS.filter((v) => !(env[v] ?? "").trim());
  return missing.length ? `path 29: not-run (secret missing): ${missing.join(", ")}` : null;
}

/** The value the workflow's one rerun step sets in STAGING_SMOKE_PASS (.github/workflows/staging-smoke.yml). */
export const AG2_RERUN_PASS = "rerun";
/** Path 29's own limit: three roles sign in, a take and a close, as paths 24–26 (10 minutes each). */
export const PATH29_LIMIT_MS = 600_000;

/** 1 for the first pass of the click paths, 2 for the one rerun in the same job (same run number and attempt). */
export function path29Pass(env: Env): 1 | 2 {
  return (env.STAGING_SMOKE_PASS ?? "").trim() === AG2_RERUN_PASS ? 2 : 1;
}

/**
 * Days ahead of the run's wished start: 20 … 79. The first pass takes 2 × run, the rerun of the same run 2 × run + 1
 * (mod 60), so a first-pass residue with its own wished start is never the rerun's own card, and the next run number
 * gives the next two days (wraps after 30 runs). Review of 2027-01-01 03:12 on #3115, finding (2).
 */
export function path29WishedOffset(runNumber: number, pass = 1): number {
  const run = Number.isInteger(runNumber) && runNumber > 0 ? runNumber : 0;
  const second = pass === 2 ? 1 : 0;
  return AG2_SEND_FIRST_OFFSET + ((2 * run + second) % AG2_SEND_OFFSET_SPAN);
}

/** The run's synthetic client name for the case (as path23Names: digits of run, attempt and minute as letters, «Test»). */
export function path29Names(runNumber: number, attempt: number, nowMs: number): { first: string; last: string } {
  const run = Number.isInteger(runNumber) && runNumber > 0 ? runNumber : 0;
  const att = Number.isInteger(attempt) && attempt > 0 ? attempt : 1;
  const key = `${run}${att}${zurichMinuteOfDay(nowMs).toString().padStart(4, "0")}`;
  return { first: "Test", last: `Pflegeanfrage${key.replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)))}` };
}

/** The line «Gewünschter Beginn (laut Zuweiser): …» of the /intake card for the run's wished start. */
export function path29IntakeStartLine(wished: string): string {
  return `Gewünschter Beginn (laut Zuweiser): ${formatDayLabel(wished)}`;
}

/**
 * Named failure when the run does not find exactly one own card (counts only). More than one means an earlier run with
 * the same wished start left its request (60 runs back or a re-run of the same number); none means the send did not land.
 */
export function path29OwnCardError(site: "/intake" | "/team", found: number): string | null {
  if (found === 1) return null;
  return `staging-smoke path 29: ${found} own card(s) with this run's wished start on ${site}, expected exactly 1${found > 1 ? " (residue of an earlier run with the same wished start; not touched)" : ""}`;
}

/** Path 29's own row on /order, by the run's wished start as the page prints it («ab dd.mm.yyyy»). */
export function path29RowDay(wished: string): string {
  const [y, m, d] = wished.split("-");
  return `ab ${d}.${m}.${y}`;
}

/** AG-2 withdrawal (migration 0263): the `[smoke-residue]` line of a run stopped after the send (counts only). */
export function path29WithdrawLine(withdrawn: number, ms: number): string {
  return withdrawn > 0
    ? `[smoke-residue] path 29: own clean-up: send pressed, ${withdrawn} own request withdrawn by the household in ${ms} ms`
    : `[smoke-residue] path 29: own clean-up: send pressed, 0 own request(s) open on /order (nothing withdrawn) in ${ms} ms`;
}

/** The `[smoke-residue]` line of path 29: how many household requests and offers are open before the run (counts only). */
export function path29ResidueLine(intakeCards: number, offers: number): string {
  return `[smoke-residue] path 29: before the send, ${intakeCards} household request card(s) on /intake and ${offers} household offer(s) on /team are open (earlier runs; not touched)`;
}

/** One log line per run that says which client account the order and plan paths use (addresses only, synthetic). */
export function r1AccountLine(r1Present: boolean): string {
  return r1Present
    ? `[smoke-account] R1: ${R1_CLIENT_EMAIL} in use for paths ${R1_PATHS.join(", ")}; ${SMOKE_EMAILS.kunde} for the others`
    : `[smoke-account] R1 secret not set, ${SMOKE_EMAILS.kunde} in use`;
}

/**
 * Run-number offsets (from today, Europe/Zurich). Since the #1642 follow-up only path 4 uses `day` (its week of its
 * own); paths 1 and 2 take the first day free of client orders from 40 and 75 (`freeDayOffset`), because a run-number
 * window repeats after 30 runs and a re-run keeps the run number.
 */
export function smokeDayOffsets(runNumber: number): { day: number; night: number } {
  const n = Number.isFinite(runNumber) && runNumber > 0 ? Math.floor(runNumber) % 30 : 0;
  return { day: 40 + n, night: 75 + n };
}

/**
 * #1642 (root cause from raw data, staging-smoke 44858240792 attempt 2, job 136718352894): a re-run of a workflow run
 * keeps GITHUB_RUN_NUMBER, so `smokeDayOffsets` gave attempt 2 the day of attempt 1 (27.01.2027). The demo nurse
 * already held attempt 1's take 07:00–15:30 of that day, so the database correctly offered the new order to no team
 * (overlap rule CGR-224) and the client read «Nicht gedeckt», not «Noch nicht gedeckt». So, as path 3 does since
 * STAB1-F3, the day is read free in the real app: the first offset on whose days (`span` days from it, 2 for a night)
 * the client has no order at all. Any order counts, taken or not, so the result is a superset-safe choice.
 *
 * #1642 follow-up (staging-smoke 44873616277 on 7128de1, job 136753359033): the cyclic window of 30 days of #1644 filled
 * («every day of offsets 75–104 already holds a client order»), because no smoke order can be withdrawn in the app
 * (no un-take of a self-named take, UXR-221; no client cancellation) and staging received 20 nights in 24 hours. So the
 * search is no longer bounded by a window: it walks forward from `from` until the first free day. Repeated runs move
 * the front of used days forward, they can no longer run out of days. `horizon` is only a sanity stop against a broken
 * order list (it would throw, never skip); staging is capped earlier by the API row cap (`assertBelowRowCap`).
 */
export const SMOKE_HORIZON_DAYS = 3650;

export function freeDayOffset(
  nowMs: number,
  from: number,
  usedDays: ReadonlySet<string>,
  span = 1,
  horizon = SMOKE_HORIZON_DAYS,
): number {
  if (!Number.isInteger(from) || from < 1 || !Number.isInteger(span) || span < 1) {
    throw new RangeError("freeDayOffset: from must be a whole day after today and span at least 1");
  }
  for (let offset = from; offset <= from + horizon; offset++) {
    const days = Array.from({ length: span }, (_, k) => zurichDay(nowMs, offset + k));
    if (days.every((d) => !usedDays.has(d))) return offset;
  }
  throw new Error(`staging-smoke: no free day in the ${horizon} days from offset ${from}; the order list looks broken`);
}

/**
 * STAB1-F4 (checked in #1642): `client_orders()` is called through PostgREST, which returns at most `max_rows` rows
 * (1000 in `supabase/config.toml`; 1000 is also the Supabase default, the staging value itself was not read: UNKNOWN).
 * The function orders by `starts_at` ascending and keeps past orders, so a capped list drops the LATEST orders: the
 * smoke would read occupied days as free, and even its own new order would be missing from /order. At the cap the
 * smoke therefore refuses with this message instead of choosing on a truncated list (fail closed, never a skip).
 */
export const API_ROW_CAP = 1000;

export function assertBelowRowCap(rows: number, cap = API_ROW_CAP): void {
  if (!Number.isInteger(rows) || rows < 0) throw new RangeError("assertBelowRowCap: rows must be a count");
  if (rows >= cap) {
    throw new Error(
      `staging-smoke: the client's order list shows ${rows} rows, the API row cap (${cap}); later orders may be hidden, so no day is chosen`,
    );
  }
}

/**
 * R-SMK-CAP (PO decision 2026-12-10 18:39 on #2449; eng classification 18:25): the smoke client crossed the row cap
 * (1018 upcoming orders, ~70 new per day). `client_orders()` lists upcoming orders by start ascending, so every fresh
 * smoke order (always later than the old ones) is cut from /order and its row does not exist. Each /order read of the
 * smoke therefore reads the shown count from the heading «Ihre Aufträge (N)» first: at the cap the OC4 line must be
 * visible (the cut is proven, never silent), and a row that may be cut is not looked for in the list.
 */
export function orderListShown(heading: string): number {
  const m = /^Ihre Aufträge \((\d+)\)$/.exec(heading.trim());
  if (!m) throw new Error(`staging-smoke: R-SMK-CAP: the /order heading «${heading.trim()}» names no count; the list was not read`);
  return Number(m[1]);
}

export function orderListAtCap(shown: number, cap = API_ROW_CAP): boolean {
  if (!Number.isInteger(shown) || shown < 0) throw new RangeError("orderListAtCap: shown must be a count");
  return shown >= cap;
}

/**
 * The failure of a path whose fresh order may be cut from /order at the cap and whose id the smoke does not hold, so it
 * cannot read the order through GET /api/order/state either: named, never «element(s) not found», never a pass.
 */
export function orderRowBeyondCapError(site: string, cap = API_ROW_CAP): Error {
  return new Error(
    `staging-smoke: R-SMK-CAP: ${site}: /order is at the API row cap (${cap}) and shows the OC4 line; the fresh order ranks behind the cut, `
      + "and no order id was read, so its cover state cannot be read through /api/order/state",
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** R-SMK-CAP-A (PO decision 2026-12-10 19:39 on #2453): the query of GET /api/order/state for one order id. */
export function orderStateQuery(orderId: string): string {
  if (!UUID.test(orderId)) throw new Error(`staging-smoke: R-SMK-CAP: «${orderId}» is no order id; /api/order/state is not read`);
  return new URLSearchParams({ id: orderId }).toString();
}

export type OrderState = { headline: string; detail: string | null };

/**
 * R-SMK-CAP-A: the answer of GET /api/order/state, checked. Exactly the two /order cover lines `{ headline, detail }`
 * (headline a non-empty string, detail a string or null); any other shape (an error body, an extra key, a missing
 * line) fails the path, never reads as a state.
 */
export function parseOrderState(body: unknown): OrderState {
  const bad = (why: string) => new Error(`staging-smoke: R-SMK-CAP: /api/order/state answered ${why}; no cover state is read`);
  if (body === null || typeof body !== "object" || Array.isArray(body)) throw bad("no object");
  const keys = Object.keys(body).sort();
  if (keys.length !== 2 || keys[0] !== "detail" || keys[1] !== "headline") throw bad(`the keys ${JSON.stringify(keys)}`);
  const { headline, detail } = body as { headline: unknown; detail: unknown };
  if (typeof headline !== "string" || headline.trim() === "") throw bad("no headline");
  if (detail !== null && typeof detail !== "string") throw bad("a detail that is no text");
  return { headline, detail };
}

/**
 * ORDER-CAP OC6 path (C1, PO decision 2026-12-08 02:39 CET on #2300): with OC1/OC2 the staging smoke account still
 * held 802 upcoming + 198 recent orders = 1000 /order rows (2026-12-08 ~02:05), so reading the whole list to find free
 * days kept every run at the row cap. The smoke now reads only the days of the window it searches, through
 * GET /api/order/days (`client_order_days()`, migration 0218: days only, window at most 366 days server-side).
 * `fromDay`/`toDay` are Zurich days, `toDay` exclusive; the reader throws on any failure (never «no days»).
 */
export type OrderDayReader = (fromDay: string, toDay: string) => Promise<Set<string>>;

/** Days read per window while walking forward; with a span of 2 the window stays far below the 366-day bound. */
export const ORDER_DAYS_CHUNK = 180;

/** The server's window bound (`client_order_days()`, SQLSTATE 22023 beyond it). */
export const ORDER_DAYS_MAX_WINDOW_DAYS = 366;

/**
 * Every instant at which the Zurich wall clock shows `minute` on `day`: one, two on the autumn hour that repeats, and
 * for the spring hour that does not exist the instant PostgreSQL gives it (standard time, one hour after midnight UTC
 * offset +01). A probe window spans from the earliest to the latest, so it is never narrower than the wall slot.
 */
export function zurichInstants(day: string, minute: number): number[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(minute) || minute < 0 || minute > 24 * 60) {
    throw new RangeError("zurichInstants: day must be YYYY-MM-DD and minute within the day");
  }
  const base = Date.parse(`${day}T00:00:00Z`) + minute * 60_000;
  if (minute === 24 * 60) return zurichInstants(new Date(base).toISOString().slice(0, 10), 0);
  const hits = [120, 60].map((off) => base - off * 60_000)
    .filter((ms) => zurichDay(ms) === day && zurichMinuteOfDay(ms) === minute);
  return hits.length > 0 ? hits : [base - 60 * 60_000];
}

/** The query of GET /api/order/days for the instants [fromMs, toMs). */
export function orderDaysQuery(fromMs: number, toMs: number): string {
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) {
    throw new RangeError("orderDaysQuery: the window must run forward");
  }
  if (toMs - fromMs > ORDER_DAYS_MAX_WINDOW_DAYS * 86_400_000) {
    throw new RangeError(`orderDaysQuery: the window spans more than ${ORDER_DAYS_MAX_WINDOW_DAYS} days`);
  }
  return new URLSearchParams({ von: new Date(fromMs).toISOString(), bis: new Date(toMs).toISOString() }).toString();
}

/** The instants of the Zurich days [fromDay, toDay) (toDay exclusive), for `orderDaysQuery`. */
export function zurichDayWindow(fromDay: string, toDay: string): { fromMs: number; toMs: number } {
  return { fromMs: Math.min(...zurichInstants(fromDay, 0)), toMs: Math.max(...zurichInstants(toDay, 0)) };
}

/**
 * READ-COST-3 scope 1 (brief Q10 (ii), `po` 2026-12-26 06:39): every order a smoke path creates starts within this many
 * days of the run (Zurich calendar days, today = 0). `client_orders()` reads every row until 30 days after its end, so a
 * row created far ahead stays in every /order read for months; a row created within N days leaves the read at most
 * N + 30 days after it was written. Pinned by tests/unit/read-cost-3-smoke-window.test.ts.
 */
export const SMOKE_CREATE_WINDOW_DAYS = 14;

/** Throws (fail closed, nothing is created) when `day` (YYYY-MM-DD) lies before today or after today + N (Zurich). */
export function assertCreateWithinWindow(nowMs: number, day: string, path: number | string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new RangeError("assertCreateWithinWindow: day must be YYYY-MM-DD");
  const last = zurichDay(nowMs, SMOKE_CREATE_WINDOW_DAYS);
  if (day < zurichDay(nowMs) || day > last) {
    throw new Error(`staging-smoke path ${path}: READ-COST-3: ${day} lies outside today..+${SMOKE_CREATE_WINDOW_DAYS} (${last}); nothing is ordered`);
  }
}

/**
 * READ-COST-3 path 6: its late-shift gap order lies in days +8..+N. Paths 1 and 2 use day +1 (and its night), path 3
 * today, paths 5 and 9 start at +4 and take the first gap free of any client order: a withdrawn path-6 order still
 * counts as a client order on its day (`client_order_days`), so path 6 keeps clear of the days the others need first.
 */
export const PATH6_FIRST_OFFSET = 8;

/** Path 6: the first Rhein 2 Spät cell (in date order) that is a gap without an order and lies in +8..+N, else null. */
export function path6Day(cells: readonly GapCell[], nowMs: number): string | null {
  const first = zurichDay(nowMs, PATH6_FIRST_OFFSET);
  const last = zurichDay(nowMs, SMOKE_CREATE_WINDOW_DAYS);
  const hit = [...cells]
    .filter((c) => c.date >= first && c.date <= last && c.status === "gap" && !c.order)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return hit ? hit.date : null;
}

/**
 * READ-COST-3 scope 1 (brief Q10 (iii)): why a row the path created stays. The product rules allow no un-take of a
 * self-named take (UXR-221) and no withdrawal of a covered gap order (HD.md §3, CGR-234 (c)); a sent, untaken gap order
 * of paths 5 and 9 is kept for its anchor's next run (FIELD-57014c-C3), never withdrawn.
 */
export const KEPT_REASON = Object.freeze({
  taken: "taken by her, no un-take, UXR-221",
  worked: "taken, worked and invoiced, no un-take, UXR-221",
  covered: "covered gap order, no withdrawal of a covered order, HD.md §3",
  sent: "sent, not taken: the anchor's next run takes it, FIELD-57014c-C3",
  open: "placed, not taken: no client cancellation, HD.md §3",
} as const);
export type KeptReason = keyof typeof KEPT_REASON;

/**
 * READ-COST-3 scope 1: the `[smoke-residue]` line of an order path, written in `finally` (counts and fixed texts only,
 * never a name or an id, as SMK-RESIDUE-2526 R2). `kept` names a row the product rules keep; `withdrawn` a row this run
 * cleaned up; `failed` a clean-up that did not succeed («residue not cleaned», with the count). Never throws.
 */
export function orderResidueLine(
  path: number,
  r: { created: number; kept?: { count: number; reason: KeptReason }; withdrawn?: number; failed?: { count: number; reason: string } },
): string {
  const parts = [`${r.created} order(s) created`];
  if (r.kept && r.kept.count > 0) parts.push(`${r.kept.count} kept (${KEPT_REASON[r.kept.reason]})`);
  if (r.withdrawn) parts.push(`${r.withdrawn} withdrawn (read until 30 days after its end)`);
  if (r.failed && r.failed.count > 0) {
    const reason = (r.failed.reason.split("\n")[0] ?? "").slice(0, 200);
    parts.push(`residue not cleaned: ${r.failed.count} sent order(s) not withdrawn: ${reason}`);
  }
  return `[smoke-residue] path ${path}: ${parts.join("; ")}`;
}

/** The days answer of GET /api/order/days, checked: an array of YYYY-MM-DD strings, else it throws (fail closed). */
export function parseOrderDays(body: unknown): Set<string> {
  const days = (body as { days?: unknown } | null)?.days;
  if (!Array.isArray(days) || !days.every((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))) {
    throw new Error("staging-smoke: /api/order/days did not answer a list of days");
  }
  assertBelowRowCap(days.length);
  return new Set(days as string[]);
}

/**
 * `freeDayOffset` without the whole order list: walks forward from `from` in windows of `chunk` days, reading only each
 * window's used days, until the first offset whose `span` days are all free. Same result as `freeDayOffset` on the
 * full set of used days (unit test); same sanity stop and refusal.
 */
export async function freeDayOffsetPaged(
  nowMs: number,
  from: number,
  readDays: OrderDayReader,
  span = 1,
  horizon = SMOKE_HORIZON_DAYS,
  chunk = ORDER_DAYS_CHUNK,
): Promise<number> {
  if (!Number.isInteger(from) || from < 1 || !Number.isInteger(span) || span < 1) {
    throw new RangeError("freeDayOffset: from must be a whole day after today and span at least 1");
  }
  if (!Number.isInteger(chunk) || chunk < 1 || chunk + span - 1 > ORDER_DAYS_MAX_WINDOW_DAYS - 1) {
    throw new RangeError("freeDayOffsetPaged: chunk must keep the window within the server bound");
  }
  const last = from + horizon;
  for (let start = from; start <= last; start += chunk) {
    const used = await readDays(zurichDay(nowMs, start), zurichDay(nowMs, start + chunk + span - 1));
    for (let offset = start; offset < start + chunk && offset <= last; offset++) {
      const days = Array.from({ length: span }, (_, k) => zurichDay(nowMs, offset + k));
      if (days.every((d) => !used.has(d))) return offset;
    }
  }
  throw new Error(`staging-smoke: no free day in the ${horizon} days from offset ${from}; the order list looks broken`);
}

/**
 * Path 3 slot (as `smokePath3Slot`) without the whole order list: the first 10-minute slot from 20 minutes after `nowMs`
 * on which `isBusy` reads no client order (a probe of `client_order_days()` over the slot's instants). An order ending
 * exactly at the slot start counts as busy there (superset: the slot only moves later). Same time window and refusals.
 */
export async function smokePath3SlotSearch(
  nowMs: number,
  isBusy: (fromMs: number, toMs: number) => Promise<boolean>,
): Promise<{ day: string; from: string; to: string }> {
  const minute = zurichMinuteOfDay(nowMs);
  if (minute + 20 + SLOT_MINUTES > LAST_END || minute < 30) {
    throw new Error("staging-smoke path 3: run it between 00:30 and 23:20 Zurich (the shift and its times stay on one day)");
  }
  const day = zurichDay(nowMs);
  for (let start = minute + 20; start + SLOT_MINUTES <= LAST_END; start += SLOT_MINUTES) {
    const fromMs = Math.min(...zurichInstants(day, start));
    const toMs = Math.max(...zurichInstants(day, start + SLOT_MINUTES));
    if (!(await isBusy(fromMs, toMs))) return { day, from: hhmm(start), to: hhmm(start + SLOT_MINUTES) };
  }
  throw new Error("staging-smoke path 3: no free 10-minute slot left today before 23:50 Zurich (earlier smoke orders fill it)");
}

/** Every calendar day (YYYY-MM-DD) touched by an order span of the client's /order lines (from day to end day). */
export function orderDaysFromLines(lines: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const line of lines) {
    const m = ORDER_SPAN.exec(line);
    if (!m) continue;
    const fromDay = `${m[3]}-${m[2]}-${m[1]}`;
    const toDay = `${m[8]}-${m[7]}-${m[6]}`;
    for (let d = fromDay, n = 0; d <= toDay && n < 400; n++) {
      out.add(d);
      const next = new Date(`${d}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      d = next.toISOString().slice(0, 10);
    }
  }
  return out;
}

/** A busy interval of today in minutes of the Zurich day, [from, to); `to` may be 1440 (midnight). */
export type BusyMinutes = [number, number];

const SLOT_MINUTES = 10;
const LAST_END = 23 * 60 + 50;

/**
 * Path 3 (BK-f) shift of one run: today (Europe/Zurich), 10 minutes long, starting at the first minute from 20 minutes
 * after `nowMs` at which the slot overlaps no `busy` interval of today. Path 3 must run on today (the nurse works and
 * signs the shift), so it cannot use a day offset of its own like paths 1 and 2.
 *
 * STAB1-F3 (root cause from raw data, staging 2026-11-20; journal 2026-11-20-2210-eng): two push-triggered runs are
 * serialised by the concurrency group and reach path 3 about 4 minutes apart. The run on f7dfd2d0 ordered 18:20–18:30
 * like the run on d3b2233d before it; the database correctly offered it to no team (order_exclusions
 * «no_member_available»: the demo nurse already held the live take of the same slot, order_member_step step 3, overlap
 * rule CGR-224), so the only «20.11.2026 18:20» card was the earlier, taken one. A merely different start (#1624 head
 * 21f011ff) still overlaps for runs less than 10 minutes apart; only a slot after every busy interval is free.
 * `busy` is read in the real app before ordering (the client's own orders of today, `busyFromOrderLines`).
 * Throws outside 00:30–23:20 Zurich, or when no free slot is left today; a refusal, never a skip.
 */
export function smokePath3Slot(nowMs: number, busy: readonly BusyMinutes[]): { day: string; from: string; to: string } {
  const minute = zurichMinuteOfDay(nowMs);
  if (minute + 20 + SLOT_MINUTES > LAST_END || minute < 30) {
    throw new Error("staging-smoke path 3: run it between 00:30 and 23:20 Zurich (the shift and its times stay on one day)");
  }
  let start = minute + 20;
  for (let moved = true; moved; ) {
    moved = false;
    for (const [a, b] of busy) {
      if (a < start + SLOT_MINUTES && b > start) {
        start = b;
        moved = true;
      }
    }
  }
  if (start + SLOT_MINUTES > LAST_END) {
    throw new Error("staging-smoke path 3: no free 10-minute slot left today before 23:50 Zurich (earlier smoke orders fill it)");
  }
  return { day: zurichDay(nowMs), from: hhmm(start), to: hhmm(start + SLOT_MINUTES) };
}

const ORDER_SPAN = /(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}) – \S+ (\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})/;

/**
 * Busy intervals of `day` (YYYY-MM-DD, Zurich) from the client's order sentences on /order (`client_orders().sentence`
 * = the order's `request_title`, e.g. «Schichtauftrag · HF · Fr 20.11.2026 18:20 – Fr 20.11.2026 18:30 (…) · 4051 Basel»).
 * A span from an earlier day starts at 0, one into a later day ends at 1440; lines without a span are ignored. Every
 * order counts, taken or not: a superset of the nurse's live takes is safe (it only moves the slot later).
 */
export function busyFromOrderLines(lines: readonly string[], day: string): BusyMinutes[] {
  const out: BusyMinutes[] = [];
  for (const line of lines) {
    const m = ORDER_SPAN.exec(line);
    if (!m) continue;
    const fromDay = `${m[3]}-${m[2]}-${m[1]}`;
    const toDay = `${m[8]}-${m[7]}-${m[6]}`;
    if (fromDay > day || toDay < day) continue;
    const a = fromDay < day ? 0 : Number(m[4]) * 60 + Number(m[5]);
    const b = toDay > day ? 24 * 60 : Number(m[9]) * 60 + Number(m[10]);
    if (b > a) out.push([a, b]);
  }
  return out;
}

/**
 * STG-SMK-RESIDUE (PO decision 2026-12-08 18:39 CET on #2319): staging-smoke 48098140704 and 48109383743 were red on
 * path 3 because a red path 23 of an earlier run left the Basel nurse's care visit 17:40–18:25 `started`. The database
 * correctly offered path 3's order to no team: order_member_step step 3 counts her live visits (responsible or
 * covering; planned, on_the_way, started, paused, by `visit_interval`), her live takes and her absences on the slot.
 * Path 3 read only the client's orders. It now also reads her own cards on today's /field (`field_visits()`: her team's
 * visits, take visits only for the named member) and treats every card «Verantwortlich: du» that is not finished as
 * busy. That covers her visits and takes as a superset (an ended take or an assigned card only moves the slot later).
 * Not covered: her absences and visits she covers for another team (not on these cards); no smoke path leaves either.
 */
export type FieldCardFacts = { name: string; status: string; responsible: string; blocks?: string };

/** `getVisitStatusLabel` of completed, cancelled, no_show, interrupted: statuses order_member_step does not count. */
export const FIELD_FINAL_STATUS = ["Abgeschlossen", "Abgesagt", "Nicht angetroffen", "Nicht abgeschlossen"] as const;

/** «Einsatz <time>, <client>» (`cardAccessibleName`); <time> is «HH:MM – HH:MM», «ab HH:MM» or «Zeit offen». */
const FIELD_CARD_TIME = /^Einsatz (?:(\d{2}):(\d{2}) – (\d{2}):(\d{2})|ab (\d{2}):(\d{2})|(Zeit offen)),/;

export function nurseBusyFromFieldCards(cards: readonly FieldCardFacts[]): BusyMinutes[] {
  const out: BusyMinutes[] = [];
  for (const c of cards) {
    if (c.responsible.trim() !== "du") continue;
    if ((FIELD_FINAL_STATUS as readonly string[]).includes(c.status.trim())) continue;
    const m = FIELD_CARD_TIME.exec(c.name);
    if (!m) throw new Error(`staging-smoke path 3: cannot read the time of her /field card «${c.name}»; no slot is chosen`);
    if (m[7]) {
      out.push([0, 24 * 60]);
    } else if (m[5]) {
      out.push([Number(m[5]) * 60 + Number(m[6]), 24 * 60]);
    } else {
      const a = Number(m[1]) * 60 + Number(m[2]);
      const b = Number(m[3]) * 60 + Number(m[4]);
      if (b > a) out.push([a, b]);
      else out.push([0, b], [a, 24 * 60]); // overnight: carried from yesterday or running into tomorrow; both sides
    }
  }
  return out.filter(([a, b]) => b > a);
}

/**
 * A take card's accessible name (`cardAccessibleName` with TAKE_HEADING in place of the client): «Einsatz <time>,
 * Übernommene Schicht», plus «, <i> von <n> zu dieser Zeit» (`sameSlotLine`) when another card has the same time. The
 * time part has no comma. Without the optional suffix a signed take sharing its slot would be read as a finished visit.
 */
const FIELD_TAKE_CARD = new RegExp(`^Einsatz [^,]+, ${TAKE_HEADING}(?:, \\d+ von \\d+ zu dieser Zeit)?$`);

/**
 * SMK-P23 (b) (eng 2026-12-11 09:25 on #2468; PO 16:39: SMK-P23 feature code may start): path 23 planned its assessment
 * into the window of the Basel nurse's live path-3 take of the same run (staging-smoke 48692082748: take 03:41–03:51,
 * assessment 03:45–04:30). `public.plan_visit` refuses that correctly (`member_take_window`, CGR-289 (c)), and the PLAN3
 * day proposer would not propose the care visit to her either. A path-3 take stays live after its shift is signed, so
 * its card reads «Abgeschlossen» and `nurseBusyFromFieldCards` (which drops finished visits) does not see it.
 * Busy for path 23 = her open cards as for path 3, plus every «Übernommene Schicht» card whatever its visit status,
 * except a take that no longer holds (TAKE_ENDED_STATUS). A superset: an extra interval only moves path 23 later.
 */
export function path23BusyFromFieldCards(cards: readonly FieldCardFacts[]): BusyMinutes[] {
  return nurseBusyFromFieldCards(cards.flatMap((c) => {
    if (!FIELD_TAKE_CARD.test(c.name)) return [c];
    if (c.status.trim() === TAKE_ENDED_STATUS) return [];
    return [{ name: c.name, status: "", responsible: "du" }]; // listed only to its named member: hers, live
  }));
}

/** «Teil <i> von 2 · Geteilter Dienst <HH:MM – HH:MM> und <HH:MM – HH:MM>» (`takeBlocksLine`, data-testid take-blocks). */
const TAKE_BLOCKS_LEAD = /^Teil [12] von 2 · Geteilter Dienst /;
const TAKE_BLOCK_PAIR = /(\d{2}):(\d{2})\s*–\s*(\d{2}):(\d{2})/g;

/**
 * SMK-SPLIT-BUSY (brief docs/agents/briefs/SMK-SPLIT-BUSY.md; PO 2026-12-18 11:39 on #2809): the first morning window
 * of the SMK-MORNING trial (staging-smoke 50259222362) was red on path 23 although the product answered correctly.
 * `plan_visit` refused an assessment 11:30–12:15 because the Basel nurse had a split take 07:00–11:30 and 16:00–20:00:
 * the product counts the pause between the blocks as busy (`src/features/team/take-window.ts`, HD-3s), the smoke read
 * only each block's own card. For every live take card («Übernommene Schicht», not TAKE_ENDED_STATUS) that carries the
 * block line, the span from the start of the first block to the end of the last block is busy. A block line that does
 * not read as two blocks fails closed (no slot is chosen). A last end at or before the first start (a night take) is
 * read widest: both sides of the day. A card without the line adds nothing. Superset: an extra interval only moves a
 * slot later.
 */
export function splitTakeBusyFromFieldCards(cards: readonly FieldCardFacts[]): BusyMinutes[] {
  const out: BusyMinutes[] = [];
  for (const c of cards) {
    const line = (c.blocks ?? "").trim();
    if (!line || !FIELD_TAKE_CARD.test(c.name) || c.status.trim() === TAKE_ENDED_STATUS) continue;
    const pairs = TAKE_BLOCKS_LEAD.test(line) ? [...line.matchAll(TAKE_BLOCK_PAIR)] : [];
    if (pairs.length !== 2) throw new Error(`staging-smoke: cannot read the blocks of her split take «${line}» on «${c.name}»; no slot is chosen`);
    const first = Number(pairs[0][1]) * 60 + Number(pairs[0][2]);
    const last = Number(pairs[1][3]) * 60 + Number(pairs[1][4]);
    if (last > first) out.push([first, last]);
    else out.push([0, last], [first, 24 * 60]);
  }
  return out.filter(([a, b]) => b > a);
}

/**
 * SMK-SPLIT-BUSY: busy for paths 23 to 26 = `path23BusyFromFieldCards` plus the whole span of each live split take
 * (`splitTakeBusyFromFieldCards`). Path 1 keeps `path23BusyFromFieldCards` (outside this brief).
 */
export function teamFlowBusyFromFieldCards(cards: readonly FieldCardFacts[]): BusyMinutes[] {
  return [...path23BusyFromFieldCards(cards), ...splitTakeBusyFromFieldCards(cards)];
}

/** True when `name` is a take card's accessible name («Einsatz <time>, Übernommene Schicht[, i von n zu dieser Zeit]»). */
export function isFieldTakeCardName(name: string): boolean {
  return FIELD_TAKE_CARD.test(name);
}

/**
 * SMK-GAP-DAYS step 1 (B′) (brief docs/agents/briefs/SMK-GAP-DAYS.md; PO 2026-12-28 12:39; red probe #3051): the day
 * rule of paths 24 and 26. A day is busy for her when she holds a LIVE take on it (`member_take_window` counts live
 * takes only). A take card whose status is TAKE_ENDED_STATUS («Nicht mehr deine Schicht», CGR-242: kept on her day after
 * the take was released) does not make the day busy; the same filter as the spec's take-card filter (R6 fix) and
 * `path23BusyFromFieldCards`. One live take card keeps the day busy whatever else is on it (whole-day rule kept).
 * Client visits are not takes. Fixed rule; no AI.
 */
export function liveTakeOnDay(cards: readonly FieldCardFacts[]): boolean {
  return cards.some((c) => FIELD_TAKE_CARD.test(c.name) && c.status.trim() !== TAKE_ENDED_STATUS);
}

/**
 * SMK-GAP-DAYS step 1b (brief docs/agents/briefs/SMK-GAP-DAYS.md, PO amendment 2026-12-28 14:39; `aia` AUT-466): the
 * articles path 2 counts among the «22:00 – 07:00» cards of her /field day. Only an ended take card (a take card whose
 * status is exactly TAKE_ENDED_STATUS, the compare of `liveTakeOnDay`) is left out; an unknown or empty status reads as
 * live, and a non-take card always counts. So «exactly one, and it is a take card» still fails on a second live card
 * or a client visit at that time. Fixed rule; no AI.
 */
export function path2NightCards(cards: readonly FieldCardFacts[]): FieldCardFacts[] {
  return cards.filter((c) => !(FIELD_TAKE_CARD.test(c.name) && c.status.trim() === TAKE_ENDED_STATUS));
}

/**
 * SMK-P23-FINISHED (R6 window 36, staging-smoke 49738717140): what the day proposal counts as busy for her today. It
 * counts every visit of hers that is not cancelled, finished ones included (`private.plan3_lines`), by its planned times.
 * An earlier run's finished care visit 12:10-12:40 therefore blocked this run's care visit at the same time: it was
 * correctly proposed to the care assistant. Only the care visit needs this; `plan_visit` allows the assessment there.
 */
export function path23CareBusyFromFieldCards(cards: readonly FieldCardFacts[]): BusyMinutes[] {
  return [
    ...path23BusyFromFieldCards(cards),
    ...nurseBusyFromFieldCards(cards
      .filter((c) => (FIELD_FINAL_STATUS as readonly string[]).includes(c.status.trim()) && c.status.trim() !== "Abgesagt")
      .map((c) => ({ ...c, status: "" }))),
  ];
}

/** The gap between assessment end and care-visit start in `durchgangSlots` (the care assistant's slot, DELEGATED_MINUTES). */
const DELEGATED_GAP_MINUTES = 15;

/** Minutes the Basel nurse is held by path 23: assessment, the 15-minute care-assistant gap, care visit (superset). */
export const PATH23_SPAN_MINUTES = ASSESSMENT_MINUTES + DELEGATED_GAP_MINUTES + CARE_MINUTES;

/**
 * The first five-minute start from `from` (HH:MM) at which `span` minutes meet none of her `busy` intervals of today.
 * Throws, naming the path, when the span would no longer end by 23:40: a named refusal, never a skip.
 */
function firstFreeStart(path: number, from: string, span: number, busy: readonly BusyMinutes[]): number {
  let a = Number(from.slice(0, 2)) * 60 + Number(from.slice(3, 5));
  for (let moved = true; moved; ) {
    moved = false;
    for (const [x, y] of busy) {
      if (x < a + span && y > a) {
        a = Math.ceil(y / 5) * 5;
        moved = true;
      }
    }
  }
  if (a + span > LAST_SLOT_END_MINUTE) {
    throw new Error(`staging-smoke path ${path}: Vorbedingung fehlt: kein freies Zeitfenster von ${span} Minuten mehr heute vor ${hhmm(LAST_SLOT_END_MINUTE)} (Übernahmen und Einsätze der Pflegekraft belegen den Tag)`);
  }
  return a;
}

/**
 * SMK-P23 (b): the slots of path 23, as `durchgangSlots(nowMs)` (same window, same refusal as `null`), moved to the first
 * five-minute start at which the whole span assessment → care visit meets none of her `busy` intervals of today. Throws
 * when no such span ends by 23:40 (a named refusal, never a skip). Same durations and gap, so `path23DelegatedSlot`
 * and every correction stay as they were. `careBusy` (SMK-P23-FINISHED) only keeps the care visit free: an interval that
 * ends at b frees the care visit once the span starts at b minus the care visit's offset in the span.
 */
export function path23Slots(nowMs: number, busy: readonly BusyMinutes[], careBusy: readonly BusyMinutes[] = []): DurchgangSlots | null {
  const base = durchgangSlots(nowMs);
  if (base === null) return null;
  const a = firstFreeStart(23, base.assessment.from, PATH23_SPAN_MINUTES, [
    ...busy,
    ...careBusy.map(([x, y]): BusyMinutes => [x, y - (PATH23_SPAN_MINUTES - CARE_MINUTES)]),
  ]);
  const aTo = a + ASSESSMENT_MINUTES;
  const cFrom = aTo + DELEGATED_GAP_MINUTES;
  return { assessment: { from: hhmm(a), to: hhmm(aTo) }, care: { from: hhmm(cFrom), to: hhmm(cFrom + CARE_MINUTES) } };
}

/**
 * PATH23-RESIDUE (FE-175 package 4, option (A) approved by `po` 2026-12-30 16:39; `eng` note on #3094 16:20): the named
 * outcome of path 23 when its 90-minute span no longer fits today because an earlier staging-smoke run of the same day
 * already filled the Basel nurse's day. The path still fails (never a skip, never green), so the run stays red and
 * `full=no`; only the words change, so nobody reads a smoke residue as a product break. VIS1 (`not_today`, CGR-87) is
 * not touched: no visit is moved to another day.
 */
export const PATH23_RESIDUE_OUTCOME = "not-run (smoke residue, second run today)";

/** The text `firstFreeStart` throws for path 23; any other error is never re-labelled. */
export const PATH23_NO_SPAN_REFUSAL = /^staging-smoke path 23: Vorbedingung fehlt: kein freies Zeitfenster von \d+ Minuten mehr heute/;

/** The client of a /field card «Einsatz <time>, <client>[, <same-slot line>]»; null when the name does not read so. */
export function fieldCardClient(cardName: string): string | null {
  const m = FIELD_CARD_TIME.exec(cardName);
  if (!m) return null;
  const client = cardName.slice(m[0].length).trim().split(", ")[0]?.trim() ?? "";
  return client === "" ? null : client;
}

export type Path23ResidueReading = {
  /** (run, attempt) of the earlier path-23 runs whose cards stand on her day today, oldest first; empty: no evidence. */
  earlierRuns: readonly (readonly [number, number])[];
  /** Her busy cards today (`responsible` «du», not finished) whose client carries a staging-smoke run key. */
  smokeBusy: number;
  /** Her busy cards today with any other client (a take, a person's own visit, an unreadable name). */
  otherBusy: number;
};

/**
 * Evidence for «second run today»: path 23 plans both its visits for today only (`plan.getByLabel("Datum").fill(today)`),
 * so a /field card of today whose client carries a path-23 key (`path23Names`) of a different, earlier (run, attempt)
 * proves that an earlier staging-smoke run of this day ran path 23. Finished cards count as evidence too. The cards of
 * this run's own first pass (same run and attempt, earlier minute: the one --last-failed rerun) are never evidence. When
 * this run has no readable key of its own (a local run) there is no evidence. Fixed rule; no AI.
 */
export function path23ResidueReading(cards: readonly FieldCardFacts[], own: { last: string }): Path23ResidueReading {
  const mine = runKeyOf("Teamablauf", `Fall Test ${own.last}`)?.key;
  const runs = new Map<string, readonly [number, number]>();
  let smokeBusy = 0;
  let otherBusy = 0;
  for (const c of cards) {
    const client = fieldCardClient(c.name);
    const name = client === null ? null : `Fall ${client}`;
    const p23 = name === null ? null : runKeyOf("Teamablauf", name);
    if (mine && p23 && (p23.key[0] < mine[0] || (p23.key[0] === mine[0] && p23.key[1] < mine[1]))) {
      runs.set(`${p23.key[0]}.${p23.key[1]}`, [p23.key[0], p23.key[1]]);
    }
    if (c.responsible.trim() !== "du" || (FIELD_FINAL_STATUS as readonly string[]).includes(c.status.trim())) continue;
    const smoke = name !== null && (["Teamablauf", "Wochenvorschlag", "Abwesenheitsvorschlag"] as const).some((w) => runKeyOf(w, name) !== null);
    if (smoke) smokeBusy += 1;
    else otherBusy += 1;
  }
  const earlierRuns = [...runs.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { earlierRuns, smokeBusy, otherBusy };
}

/**
 * The error path 23 throws when `path23Slots` refused. Only the no-span refusal with evidence of an earlier run today
 * becomes PATH23_RESIDUE_OUTCOME; every other error, and the refusal without that evidence, is returned unchanged.
 */
export function path23SlotRefusal(failed: unknown, reading: Path23ResidueReading): Error {
  const error = failed instanceof Error ? failed : new Error(String(failed));
  if (!PATH23_NO_SPAN_REFUSAL.test(error.message) || reading.earlierRuns.length === 0) return error;
  const runs = reading.earlierRuns.map(([run, attempt]) => `${run}${attempt > 1 ? `/${attempt}` : ""}`).join(", ");
  return new Error(
    `staging-smoke path 23: ${PATH23_RESIDUE_OUTCOME}: ${error.message.replace(/^staging-smoke path 23: /, "")}; ` +
    `path 23 of an earlier staging-smoke run today stands on her day (run ${runs}); ` +
    `${reading.smokeBusy} of ${reading.smokeBusy + reading.otherBusy} busy card(s) are staging-smoke rows. ` +
    "Not green and no delivery or R6 evidence (full=no).",
  );
}

/**
 * SMK-P24-BUSY: the needs-assessment slot of paths 24 to 26, as `durchgangSlots(nowMs).assessment` (same window, same
 * refusal as `null`, same 45 minutes), moved behind her `busy` intervals of today. Staging-smoke 49481438697 planned
 * 08:40–09:25 over her live path-3 take 08:50–09:00, which `plan_visit` refuses correctly (CGR-289 (c)). Only the
 * assessment is today; the care visit of these paths lies on a later day, so path 23's 90-minute span is not needed.
 */
export function assessmentSlot(path: number, nowMs: number, busy: readonly BusyMinutes[]): Slot | null {
  const base = durchgangSlots(nowMs);
  if (base === null) return null;
  const a = firstFreeStart(path, base.assessment.from, ASSESSMENT_MINUTES, busy);
  return { from: hhmm(a), to: hhmm(a + ASSESSMENT_MINUTES) };
}

/** True when [fromMs, toMs) meets a busy interval of `day` (Zurich); the clock-change hour is read widest. */
export function overlapsBusyMinutes(day: string, busy: readonly BusyMinutes[], fromMs: number, toMs: number): boolean {
  return busy.some(([a, b]) => Math.min(...zurichInstants(day, a)) < toMs && Math.max(...zurichInstants(day, b)) > fromMs);
}

/**
 * Path 5 (HD-2): the day of the week whose Rhein 2 Früh cell the home orders externally. `candidates` are the week's
 * days (YYYY-MM-DD, in screen order) whose cell still shows «Auftrag vorbereiten»; `usedDays` the client's order days
 * read in /order (`orderDaysFromLines`). Returns null when no candidate fits; the caller then tries the next week.
 *
 * staging-smoke 45656894809 and 45669102936 (raw staging rows read 2026-11-25): a /order order of path 1 (07:00–15:30)
 * is not a gap order, so the home's Früh cell of that day still offers «vorbereiten»; but the Basel nurse holds its take,
 * so the database correctly offers the path-5 order to no team (CGR-224, `no_member_available`) and the cell reads «K».
 * Any order of the client on the day excludes it (superset-safe, as `freeDayOffset`).
 */
export function path5GapDay(candidates: readonly string[], usedDays: ReadonlySet<string>): string | null {
  return candidates.find((d) => !usedDays.has(d)) ?? null;
}

/**
 * STG-SMK-P5 (staging-smoke 46268765547 on d85b8c2f and 46268848386 on fd956028, path 5 red «no Rhein 2 Früh gap free
 * of client orders in 26 weeks»): paths 1 and 2 take the first free day from 40 and 75 and so fill used days forward
 * without a gap; no smoke order can be withdrawn after a take. On 2026-11-29 (read-only aggregate on navora-staging)
 * every day from today + 120 to today + 330 held a client order (377 orders, first free day today + 344). The fixed
 * run-number start of path 5 (120 + 7·n) and its 26 weeks lay wholly behind that front. So the search starts at the
 * first day free of client orders from the run-number offset (`freeDayOffset`, unbounded, superset-safe) and walks its
 * weeks from there. Returns that day (YYYY-MM-DD, Zurich); the caller takes its week. Test code only: no app change.
 */
export function path5StartDay(nowMs: number, from: number, usedDays: ReadonlySet<string>): string {
  return zurichDay(nowMs, freeDayOffset(nowMs, from, usedDays));
}

/** ORDER-CAP OC6 path (C1): `path5StartDay` reading only the windows it walks (`freeDayOffsetPaged`). */
export async function path5StartDayPaged(nowMs: number, from: number, readDays: OrderDayReader): Promise<string> {
  return zurichDay(nowMs, await freeDayOffsetPaged(nowMs, from, readDays));
}

/** Path 5 tries at most this many weeks in a row before it fails (never skips): a sanity stop, not a window. */
export const PATH5_MAX_WEEKS = 26;

/**
 * FIELD-57014c-C3 (STG-SMK-GROWTH; PO decisions 2026-12-13 00:39 and 01:39 (option A) in brief FIELD-57014c.md, design
 * note docs/engineering/FIELD-57014c-C3_DESIGN.md). No product path ends a taken smoke order (no client cancellation of
 * a person, HD.md §3), and the order paths used to take the first whole day free of client orders far ahead, so with r
 * runs a day their front moved forward r − 1 days a day and «upcoming» never aged out (baseline §1.3 (C): 1 134 upcoming
 * on the smoke client). From C3 every order path creates **at most one new order per Zurich day** (C3-b) and places it
 * near (C3-a); every other run re-reads that order and asserts the same states, logged `created` / `re-read` (a re-read
 * never counts as proof of creation):
 * - path 1: a 10-minute slot on day +1 (PATH1_DAY_OFFSET), 07:00–22:00, free of the nurse's busy times and of orders;
 * - path 2: the night 22:00–07:00 of day +1 (PATH2_NIGHT_OFFSET);
 * - paths 5 and 9: one gap order per GAP_ORDER_CYCLE_DAYS (design note §7: one a day each would starve paths 24/26).
 * Why path 1 stays on day +1: paths 24 and 26 take the first day of +2.. on which the nurse holds no take at all
 * (`path24Days`, `path26Days`, a whole-day rule for `member_take_window`). Test code only; no `src/`, no `supabase/`.
 */
export const NEAR_WINDOW_DAYS = 7;
export const PATH1_DAY_OFFSET = 1;
export const PATH2_NIGHT_OFFSET = 1;

/** Path 1 slots: from 07:00 (after a night take of the evening before) to 22:00 (path 2's night of the same day). */
export const PATH1_FIRST_MINUTE = 7 * 60;
export const PATH1_LAST_END = 22 * 60;

/**
 * C3 path 1 («created»): the first 10-minute slot of day `+dayOffset` (Zurich), from PATH1_FIRST_MINUTE, ending by
 * PATH1_LAST_END, on which `isBusy` reads nothing (the caller checks the nurse's busy minutes and the client's orders
 * over the slot's instants, as path 3). A refusal with a named reason when the day is full, never a skip and never
 * another day.
 */
export async function smokeNearSlotSearch(
  nowMs: number,
  dayOffset: number,
  isBusy: (fromMs: number, toMs: number) => Promise<boolean>,
): Promise<{ day: string; from: string; to: string }> {
  if (!Number.isInteger(dayOffset) || dayOffset < 1 || dayOffset > NEAR_WINDOW_DAYS) {
    throw new RangeError(`smokeNearSlotSearch: the day must lie inside the near window +1..+${NEAR_WINDOW_DAYS}`);
  }
  const day = zurichDay(nowMs, dayOffset);
  for (let start = PATH1_FIRST_MINUTE; start + SLOT_MINUTES <= PATH1_LAST_END; start += SLOT_MINUTES) {
    const fromMs = Math.min(...zurichInstants(day, start));
    const toMs = Math.max(...zurichInstants(day, start + SLOT_MINUTES));
    if (!(await isBusy(fromMs, toMs))) return { day, from: hhmm(start), to: hhmm(start + SLOT_MINUTES) };
  }
  throw new Error(`staging-smoke path 1: Vorbedingung fehlt: kein freier 10-Minuten-Slot am ${day} zwischen ${hhmm(PATH1_FIRST_MINUTE)} und ${hhmm(PATH1_LAST_END)} (Aufträge und Übernahmen belegen den Tag)`);
}

/**
 * C3-b path 1: the instants of the path-1 band of day +1 for GET /api/order/days. `client_order_days()` counts an order
 * when `starts_at < to and ends_at >= from` (migration …0218), so the band starts one minute after 07:00: the night of the
 * evening before ends at 07:00 exactly and must not count; path 2's night of the same day starts at 22:00 = `to`.
 */
export function path1Band(nowMs: number): { day: string; fromMs: number; toMs: number } {
  const day = zurichDay(nowMs, PATH1_DAY_OFFSET);
  return { day, fromMs: Math.min(...zurichInstants(day, PATH1_FIRST_MINUTE + 1)), toMs: Math.max(...zurichInstants(day, PATH1_LAST_END)) };
}

/**
 * One /order row as the spec reads it: its `data-order-id`, its text and (SMK-NEAR-OWN) the text of its
 * `order-cover-state` headline (`clientCoverLines`), when read.
 */
export type OrderRowFacts = { id: string | null; text: string; state?: string | null };
export type BandHit = { id: string; start: string };

/** The rows of the path-1 band of one day: path 1's own 10-minute orders and the other orders lying in the band. */
export type BandRead = { hits: BandHit[]; foreign: string[] };

const WEEKDAY = "(?:Mo|Di|Mi|Do|Fr|Sa|So)";

/** SMK-NEAR-OWN: a row whose headline reads «Zurückgezogen · …» (`clientCoverLines`, cover_state `withdrawn`). */
export function isWithdrawnOrderRow(r: OrderRowFacts): boolean {
  return (r.state ?? r.text).trimStart().startsWith("Zurückgezogen ·");
}

/** SMK-NEAR-OWN: « [Status]» for a foreign row's log label (the headline before its first « · »), empty when not read. */
function statusSuffix(r: OrderRowFacts): string {
  const head = r.state?.replace(/\s+/g, " ").trim().split(" · ")[0];
  return head ? ` [${head}]` : "";
}

type RowOnDay = { start: number; end: number; endDate: string | undefined; sameDay: boolean; split: boolean; hh: string; mm: string; eh: string; em: string };

/**
 * The window of a /order row starting on `day` (DD.MM.YYYY), from the order sentence «… Do 31.12.2026 07:00 – Do
 * 31.12.2026 15:30 (…)» (`private.client_order_check`; a split shift reads «07:00 – 11:30 und 16:00 – 20:00»). `null`
 * when the row does not start on that day; a row of the day whose end cannot be read fails named (`site`).
 */
function rowOnDay(r: OrderRowFacts, day: string, site: string): RowOnDay | null {
  const date = day.split("-").reverse().join(".");
  const dateRe = date.replace(/\./g, "\\.");
  const m = new RegExp(`(?:^|\\D)${dateRe} (\\d{2}):(\\d{2}) –`).exec(r.text);
  if (!m) return null;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const rest = r.text.slice(m.index + m[0].length);
  const e = new RegExp(`^ (?:${WEEKDAY} (\\d{2}\\.\\d{2}\\.\\d{4}) )?(\\d{2}):(\\d{2})( und )?`).exec(rest);
  if (!e) {
    throw new Error(`staging-smoke ${site}: the end of a row of ${day} ${m[1]}:${m[2]} cannot be read; nothing is ordered`);
  }
  const sameDay = e[1] === undefined || e[1] === date;
  // An end on a later day lies after the day's end; only its overlap with the day matters.
  const end = sameDay ? Number(e[2]) * 60 + Number(e[3]) : 24 * 60;
  return { start, end, endDate: sameDay ? undefined : e[1], sameDay, split: Boolean(e[4]), hh: m[1], mm: m[2], eh: e[2], em: e[3] };
}

/** Path 1 only ever orders one slot of SLOT_MINUTES between PATH1_FIRST_MINUTE and PATH1_LAST_END of one day. */
function isPath1Shape(w: RowOnDay): boolean {
  return w.sameDay && !w.split && w.end === w.start + SLOT_MINUTES && w.start >= PATH1_FIRST_MINUTE && w.start + SLOT_MINUTES <= PATH1_LAST_END;
}

/**
 * C3-b path 1 (SMK-P1-BAND): the /order rows of `day` read against the path-1 band (07:00 to 22:00). A row is path 1's
 * (`hits`) only when it starts 07:00 to 21:50 on `day` and ends on the same day at start + SLOT_MINUTES. Every other row
 * starting on `day` whose window touches the band (a home's gap order of the same client that has aged onto day +1, as
 * on 30.12.; path 6's withdrawn late shift, as on 02.01.) is `foreign`: named with its status when read (SMK-NEAR-OWN),
 * never taken for path 1's order. A row of `day` whose end cannot be read, or a path-1 row without `data-order-id`,
 * fails named; nothing is ordered.
 */
export function path1BandRead(rows: readonly OrderRowFacts[], day: string): BandRead {
  const read: BandRead = { hits: [], foreign: [] };
  for (const r of rows) {
    const w = rowOnDay(r, day, "path 1: C3-b");
    if (!w) continue;
    const label = `${w.hh}:${w.mm} – ${w.sameDay ? "" : `${w.endDate} `}${w.eh}:${w.em}${w.split ? " (geteilt)" : ""}${statusSuffix(r)}`;
    if (isPath1Shape(w)) {
      if (!r.id) throw new Error(`staging-smoke path 1: C3-b: a row of ${day} ${w.hh}:${w.mm} has no data-order-id; nothing is ordered`);
      read.hits.push({ id: r.id, start: `${w.hh}:${w.mm}` });
    } else if (w.start < PATH1_LAST_END && w.end > PATH1_FIRST_MINUTE) {
      read.foreign.push(label);
    }
  }
  return read;
}

/**
 * SMK-NEAR-OWN: whether the shown /order rows hold every order starting before `untilDay` `untilMinute` (Zurich).
 * `client_orders()` lists running and upcoming orders first, by start ascending (`public.client_orders.sql`,
 * ORDER-CAP OC1/OC2), and the API cuts the list at API_ROW_CAP. Below the cap the list is whole. At the cap (the smoke
 * client `kunde` shows 1000 rows, path 6 log of 02.01., job 164912760804) it is whole up to any shown row that starts
 * later than that instant: every upcoming order starting before it ranks before it. Otherwise a row may be cut: false.
 * The heading counts the rows of the chosen client account (`order/page.tsx`, AG-1), so this holds while the smoke
 * client has one account, as today (review N-1 on #3159; the R-SMK-CAP assumption).
 */
export function orderRowsCoverUntil(rows: readonly OrderRowFacts[], atCap: boolean, untilDay: string, untilMinute: number): boolean {
  if (!atCap) return true;
  const limit = epochDay(untilDay) * 24 * 60 + untilMinute;
  return rows.some((r) => {
    const m = /(?:^|\D)(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}) –/.exec(r.text);
    return m !== null && epochDay(`${m[3]}-${m[2]}-${m[1]}`) * 24 * 60 + Number(m[4]) * 60 + Number(m[5]) > limit;
  });
}

/** SMK-NEAR-OWN (b′): one shown row of day +1 as minutes of that day (end clipped at 24:00), its status and its shape. */
export type DayRow = { start: number; end: number; withdrawn: boolean; own: boolean };

/**
 * SMK-NEAR-OWN (b′): every shown /order row lying on `day`: the rows starting on `day` (see `path1BandRead` for the
 * parse and its failures) and (review R-1 on #3159) the rows starting the day before and ending on `day` or later,
 * read from 00:00 of `day` to their end. A row of the day before is never path 1's (path 1 orders within one day).
 */
export function path1DayRows(rows: readonly OrderRowFacts[], day: string): DayRow[] {
  const prev = zurichDay(Date.parse(`${day}T12:00:00Z`), -1);
  const date = day.split("-").reverse().join(".");
  const out: DayRow[] = [];
  for (const r of rows) {
    const w = rowOnDay(r, day, "path 1: C3-b");
    if (w) {
      out.push({ start: w.start, end: w.end, withdrawn: isWithdrawnOrderRow(r), own: isPath1Shape(w) });
      continue;
    }
    const before = rowOnDay(r, prev, "path 1: C3-b");
    if (!before || before.sameDay) continue;
    const end = before.endDate === date ? Number(before.eh) * 60 + Number(before.em) : 24 * 60;
    out.push({ start: 0, end, withdrawn: isWithdrawnOrderRow(r), own: false });
  }
  return out;
}

/**
 * SMK-NEAR-OWN (b′, PO decision 2027-01-02 07:39, condition 3): whether a path-1 slot `fromMin`..`toMin` of day +1 counts
 * as busy by the client's orders. `probeBusy` is GET /api/order/days over the slot's instants, which counts every order
 * whatever its state (`client_order_days()`). The slot is free only when the probe is empty, or when the /order list is
 * complete (not at the row cap) and every shown row the probe rule (`starts_at < to and ends_at >= from`) puts on the
 * slot is a **withdrawn foreign** row: no team is offered a withdrawn order, so it never meets path 1's take. An active
 * foreign row (also one starting the day before, review R-1), a withdrawn row of path 1's shape, a probe hit that no
 * shown row explains (a row not listed) and a cut list all keep the slot busy. A slot starting at the minute a shown row starts stays busy too:
 * the spec finds path 1's order by «DD.MM.YYYY HH:MM –», which would then name two rows.
 */
export function path1OrderBusy(probeBusy: boolean, fromMin: number, toMin: number, dayRows: readonly DayRow[], listComplete: boolean): boolean {
  if (dayRows.some((w) => w.start === fromMin)) return true;
  if (!probeBusy) return false;
  if (!listComplete) return true;
  const onSlot = dayRows.filter((w) => w.start < toMin && w.end >= fromMin);
  return !(onSlot.length > 0 && onSlot.every((w) => w.withdrawn && !w.own));
}

/** C3-b path 1: path 1's own rows of the band (see `path1BandRead`). */
export function path1BandRows(rows: readonly OrderRowFacts[], day: string): BandHit[] {
  return path1BandRead(rows, day).hits;
}

/**
 * C3-b path 1: «created» when the client holds no path-1 order in the band, «re-read» when exactly one path-1 row lies
 * in it. Zero rows in the band while the day probe reads the day, a row while the probe is empty, or two path-1 rows
 * fail with a named message (PO condition 2026-12-13 01:39): never a second order ordered silently. SMK-P1-BAND: the
 * day probe also counts other orders in the band; when it reads the day, no path-1 row is shown and `foreign` names the
 * visible rows that explain it, the run orders («created»), on a slot the per-slot probe of `smokeNearSlotSearch` reads
 * free of every order, so it never lands on the foreign order.
 */
export function path1Mode(
  bandDays: ReadonlySet<string>,
  hits: readonly BandHit[],
  foreign: readonly string[] = [],
): { mode: "created"; besides?: readonly string[] } | { mode: "re-read"; hit: BandHit } {
  if (hits.length > 1) {
    throw new Error(`staging-smoke path 1: C3-b: ${hits.length} orders in the band of day +1 (${hits.map((h) => h.start).join(", ")}); at most one per Zurich day is allowed, nothing is ordered`);
  }
  if (bandDays.size === 0) {
    if (hits.length === 0 && foreign.length === 0) return { mode: "created" };
    throw new Error("staging-smoke path 1: C3-b: the day probe reads the band free but /order shows a row in it; nothing is ordered");
  }
  if (hits.length === 0) {
    if (foreign.length > 0) return { mode: "created", besides: foreign };
    throw new Error("staging-smoke path 1: C3-b: the day probe reads an order in the band of day +1 but /order shows none (row cap or another order); nothing is ordered");
  }
  return { mode: "re-read", hit: hits[0] };
}

/**
 * SMK-P1-BAND: the named failure of `reReadOwnTake` when the nurse's card for path 1's order carries no
 * `shift-offer-tag` (a released card shows only its release line, `shift-offers-section.tsx`). Never a wait, never green.
 */
export function untaggedOfferCardError(path: string, when: string, stateLine: string | null): Error {
  const line = stateLine?.replace(/\s+/g, " ").trim();
  return new Error(`${path} (re-read): the nurse's offer card for ${when} carries no tag (neither «Neues Angebot» nor «Übernommen»); the card reads ${line ? `«${line}»` : "no state line"}; nothing is taken`);
}

/**
 * C3-b path 2: the night of one run, day `+PATH2_NIGHT_OFFSET` 22:00 to the next day 07:00 (Zurich), as instants for
 * GET /api/order/days. It starts one minute after 22:00: a path-1 slot ending at 22:00 must not count
 * (`ends_at >= from`, migration …0218); path 1 of the next day starts at 07:00 = `to` (`starts_at < to`).
 */
export function path2Night(nowMs: number): { day: string; fromMs: number; toMs: number } {
  const day = zurichDay(nowMs, PATH2_NIGHT_OFFSET);
  const next = zurichDay(nowMs, PATH2_NIGHT_OFFSET + 1);
  return { day, fromMs: Math.min(...zurichInstants(day, 22 * 60 + 1)), toMs: Math.max(...zurichInstants(next, 7 * 60)) };
}

/** SMK-NEAR-OWN (a): the /order rows touching the night of day +1: path 2's own night row and the other rows, named. */
export type NightRead = { own: BandHit[]; foreign: string[] };

const NIGHT_FROM = 22 * 60 + 1; // `path2Night`: one minute after 22:00 of the day
const NIGHT_TO = 24 * 60 + 7 * 60; // to 07:00 of the next day

/**
 * SMK-NEAR-OWN (a): the /order rows of the night `day` 22:00 to the next day 07:00. Path 2's own row starts at 22:00 on
 * `day` and ends at 07:00 on the next day, not split (`order(page, day, "22:00", "07:00")`); it must carry its
 * `data-order-id` and must not read «Zurückgezogen» (path 2 never withdraws): both fail named. Every other row starting
 * on `day` or on the next day that the probe rule (`starts_at < to and ends_at >= from`) puts in the night is `foreign`,
 * named with its status when read (the withdrawn late shift 14:30–23:00 of 03.01.), never read as path 2's night.
 */
export function path2NightRead(rows: readonly OrderRowFacts[], day: string): NightRead {
  const next = zurichDay(Date.parse(`${day}T12:00:00Z`), 1);
  const nextDate = next.split("-").reverse().join(".");
  const read: NightRead = { own: [], foreign: [] };
  for (const r of rows) {
    for (const [startDay, offset] of [[day, 0], [next, 24 * 60]] as const) {
      const w = rowOnDay(r, startDay, "path 2");
      if (!w) continue;
      const start = offset + w.start;
      // End of the row in minutes from `day` 00:00: on its start day, on the next day, or later (past the night).
      const end = w.sameDay ? offset + w.end : w.endDate === nextDate ? 24 * 60 + Number(w.eh) * 60 + Number(w.em) : 48 * 60;
      if (offset === 0 && !w.split && start === 22 * 60 && end === NIGHT_TO) {
        if (!r.id) throw new Error(`staging-smoke path 2: the night row of ${day} 22:00 has no data-order-id; nothing is ordered`);
        if (isWithdrawnOrderRow(r)) throw new Error(`staging-smoke path 2: path 2's night row of ${day} reads «Zurückgezogen»; path 2 never withdraws, nothing is ordered`);
        read.own.push({ id: r.id, start: "22:00" });
      } else if (start < NIGHT_TO && end >= NIGHT_FROM) {
        const startLabel = `${offset === 0 ? "" : `${nextDate} `}${w.hh}:${w.mm}`;
        read.foreign.push(`${startLabel} – ${w.sameDay ? "" : `${w.endDate} `}${w.eh}:${w.em}${w.split ? " (geteilt)" : ""}${statusSuffix(r)}`);
      }
      break;
    }
  }
  return read;
}

/**
 * C3-b path 2 (SMK-NEAR-OWN (a)): «created» when /order shows no own night row of path 2 (this run orders it), «re-read»
 * when exactly one is shown (an earlier run of the same Zurich day ordered it; this run asserts its states and orders
 * nothing). Like `path1Mode`, the night probe (`nightDays`, GET /api/order/days) and the rows must agree: an own row while
 * the probe is empty, two own rows, or a probe hit with neither an own nor a foreign row shown fail named. A foreign row
 * in the night (02.01.: path 6's withdrawn late shift 14:30–23:00) is named in `besides`, never read as path 2's night.
 * With a cut /order list (`listComplete` false) an own row may be hidden, so a probe hit without an own row fails named.
 * A re-read run never counts as proof of creation; the `[smoke-action]` line names the mode.
 */
export function path2Mode(
  nightDays: ReadonlySet<string>,
  read: NightRead,
  listComplete = true,
): { mode: "created"; besides?: readonly string[] } | { mode: "re-read"; hit: BandHit } {
  const day = [...nightDays][0];
  if (read.own.length > 1) {
    throw new Error(`staging-smoke path 2: C3-b: ${read.own.length} night rows of path 2${day ? ` on ${day}` : ""}; at most one per Zurich day is allowed, nothing is ordered`);
  }
  if (nightDays.size === 0) {
    if (read.own.length === 0 && read.foreign.length === 0) return { mode: "created" };
    throw new Error("staging-smoke path 2: C3-b: the day probe reads the night free but /order shows a row in it; nothing is ordered");
  }
  if (read.own.length === 1) return { mode: "re-read", hit: read.own[0] };
  if (!listComplete) {
    throw new Error(`staging-smoke path 2: C3-b: the day probe reads an order in the night of ${day}, /order is at the row cap and shows no night row of path 2; nothing is ordered`);
  }
  if (read.foreign.length > 0) return { mode: "created", besides: read.foreign };
  throw new Error(`staging-smoke path 2: the day probe reads an order in the night of ${day} but /order shows none (row cap or another order); nothing is ordered`);
}

/**
 * C3-b paths 5 and 9 (design note §7). Every gap order the nurse takes lies ahead and ages down through +2..+7 day by
 * day, and paths 24 and 26 need one day there without any take. One gap order a day per path (or even one a day for both)
 * would fill every day of +2..+7 within a week and also move the front forward (both need a day of their own). So path 5
 * creates on the Zurich days with epoch day ≡ 0 (mod 4), path 9 on ≡ 2: one gap order every two days in total. A run on
 * another day re-reads the order of its path's latest anchor day.
 */
export const GAP_ORDER_CYCLE_DAYS = 4;
export const PATH5_ANCHOR_RESIDUE = 0;
export const PATH9_ANCHOR_RESIDUE = 2;
/** The gap order lies at least this many days after its anchor day (clear of paths 1, 2 and of +2.. at creation). */
export const GAP_ORDER_LEAD_DAYS = 7;

/** Days since 1970-01-01 of a Zurich calendar day (YYYY-MM-DD). */
export function epochDay(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new RangeError("epochDay: day must be YYYY-MM-DD");
  return Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/**
 * C3-b paths 5 and 9: the latest Zurich day ≤ today whose epoch day ≡ `residue` (mod GAP_ORDER_CYCLE_DAYS), how many
 * days back it lies, and the first day the path may use (`anchor + GAP_ORDER_LEAD_DAYS`, as an offset from today).
 */
export function gapOrderAnchor(nowMs: number, residue: number): { anchor: string; back: number; fromOffset: number } {
  if (!Number.isInteger(residue) || residue < 0 || residue >= GAP_ORDER_CYCLE_DAYS) throw new RangeError("gapOrderAnchor: residue");
  const today = epochDay(zurichDay(nowMs));
  const back = (((today - residue) % GAP_ORDER_CYCLE_DAYS) + GAP_ORDER_CYCLE_DAYS) % GAP_ORDER_CYCLE_DAYS;
  return { anchor: zurichDay(nowMs, -back), back, fromOffset: GAP_ORDER_LEAD_DAYS - back };
}

/** One week cell of the path's station and shift: its day, `data-status` and `data-order` (the order's code or null). */
export type GapCell = { date: string; status: string; order: string | null };
export type GapTarget = { mode: "created"; date: string } | { mode: "re-read"; date: string; code: string };

/**
 * C3-b paths 5 and 9: the path's target from `fromDay` on, in date order: the first cell that carries an order (this
 * path's order of the anchor: «re-read»), or the first gap without an order on a day free of client orders («created»).
 * A day another path ordered on is skipped (any client order excludes the day: the nurse must be free). Deterministic,
 * so every run of an anchor finds the same cell, and once it carries an order no second order is created for the anchor.
 * Null when the cells given hold no target (the caller reads the next week).
 */
export function gapOrderTarget(cells: readonly GapCell[], usedDays: ReadonlySet<string>, fromDay: string): GapTarget | null {
  const sorted = [...cells].filter((c) => c.date >= fromDay).sort((a, b) => a.date.localeCompare(b.date));
  for (const c of sorted) {
    if (c.order) return { mode: "re-read", date: c.date, code: c.order };
    if (c.status === "gap" && !usedDays.has(c.date)) return { mode: "created", date: c.date };
  }
  return null;
}

/**
 * HD-3b-F-MONAT-STG path 18 (brief HEIM-DP-R R1): the shift codes one cell of the month grid shows (`monthCode` in
 * src/features/home-plan/rules.ts): «F», «(F)» (assigned, does not count), «F!» (rule warning), «F/N», «A» (absent),
 * «A (F)». An empty cell has none. Read from what the home lead sees, never from the database.
 */
export function monthCellCodes(text: string): string[] {
  const t = text.trim();
  const inner = /^A(?:\s*\((.*)\))?$/.exec(t);
  const codes = inner ? (inner[1] ?? "") : t;
  if (codes === "") return [];
  return codes.split("/").map((c) => c.trim().replace(/!$/, "").replace(/^\((.*)\)$/, "$1")).filter((c) => c !== "");
}

/** Path 18: months of its own, 1700 days and more ahead (path 16 uses 1300 to about 1510), one month per run number. */
export const PATH18_FIRST_DAY = 1700;
/** Path 18 moves on by one month while the chosen month already shows a shift (a failed earlier reset), at most this often. */
export const PATH18_MAX_MONTHS = 6;

export function path18FirstDayOffset(dayOffset: number): number {
  if (!Number.isInteger(dayOffset) || dayOffset < 40) throw new RangeError("path18FirstDayOffset: a smokeDayOffsets day (40 or more)");
  return PATH18_FIRST_DAY + 31 * (dayOffset - 40);
}

/** One option of a row's person select in the stored proposal: its value (a person id, "" = «— Dienst entfernen —»). */
export type HandOption = { value: string; text: string };
/** The hand change path 18 makes: another person on row `index` (`to` is the name the lead sees), else removal of row 0. */
export type HandChange = { kind: "person"; index: number; value: string; to: string } | { kind: "removed"; index: number };

/**
 * STG-SMK-P13 (PO decision 2026-12-08 22:39 CET, journal 2026-12-08-2239-po.md F): whether path 13 can use a stored
 * week proposal. Path 13 changes row 0 by hand (another person if its select offers one, else «— Dienst entfernen —»)
 * and must then take over at least one row. staging-smoke 48145106545 was red because the proposal of its week had
 * exactly one row without another person (residue of an earlier applied proposal); removing that row leaves nothing,
 * and the product correctly refuses (`nothing_to_apply`, «Alle Zeilen wurden entfernt. Es gibt nichts zu übernehmen.»).
 * Usable: at least two rows, or row 0 offers another person. Test code only; no assertion of path 13 changes.
 */
export function path13UsableProposal(rowCount: number, firstRowOptions: ReadonlyArray<HandOption>): boolean {
  if (rowCount < 1) return false;
  return rowCount >= 2 || firstRowOptions.slice(1).some((o) => o.value !== "");
}

/**
 * HD-3b-F-MONAT-STG path 18 fix (PO decision variant (a), #2057 comment 7323236565): the one row path 18 changes by hand.
 * The first option of a row is the proposed person (`handChoices` in src/features/home-plan/proposal.ts puts it first),
 * "" is «— Dienst entfernen —». (1) If a row offers another person, the first such row gets that person (one with the
 * grade the shift still needs first, i.e. without «·» after the name; else any other person). (2) Only if no row offers
 * one, row 0 is removed by hand (always allowed, the same hand change as path 13's fallback). No rows: throws (the path
 * asserts the proposal has rows before). Test code only.
 */
export function path18HandChange(rows: ReadonlyArray<ReadonlyArray<HandOption>>): HandChange {
  if (rows.length === 0) throw new RangeError("path18HandChange: the proposal has no row");
  for (let i = 0; i < rows.length; i++) {
    const others = rows[i].slice(1).filter((o) => o.value !== "");
    const other = others.find((o) => !o.text.includes("·")) ?? others[0];
    if (other) return { kind: "person", index: i, value: other.value, to: other.text.replace(/\s*·.*$/, "").replace(/\s*\([^)]*\)\s*$/, "").trim() };
  }
  return { kind: "removed", index: 0 };
}

/** Path 18: the Mondays of every week that has at least one day in `from`..`to` (ISO dates, `from` <= `to`). */
export function mondaysOverlapping(from: string, to: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    throw new RangeError("mondaysOverlapping: two ISO dates, from <= to");
  }
  const out: string[] = [];
  for (let d = isoMonday(from); d <= to; d = isoAddDays(d, 7)) out.push(d);
  return out;
}

function isoAddDays(date: string, n: number): string {
  const t = new Date(`${date}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function isoMonday(date: string): string {
  const wd = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return isoAddDays(date, wd === 0 ? -6 : 1 - wd);
}

/**
 * HEIM-DP-R R6 (founder 2026-12-01 ca. 21:40, live to `eng`, «Ja, messen und bis 60 s warten»): the longest the smoke
 * waits for the complete answer of one server action. Measured on `navora-staging` (Render plan free, CPU limit 0.15):
 * a month proposal needs 6.1–7.4 s of solver time alone (app log `draft.proposed`, 2026-12-01 19:12–19:32 UTC), plus
 * the database write and the page it renders; the former fixed 20 s on the next screen was shorter than that answer.
 * A budget, not a retry: one click, one answer, its duration in the log; no assertion is relaxed.
 */
export const ACTION_BUDGET_MS = 60_000;

/** R6: how long after a click a POST must have started to count as a server action (else the click was a link). */
export const ACTION_START_GRACE_MS = 3_000;

/**
 * R6 fix (staging-smoke 46772397903, job 143091631933, path 1 on 636fde95): after the server's status line arrived
 * (HTTP 200 after 585 ms), Playwright's `response.finished()` never settled and the path ran into its 180 s test
 * timeout. The body of an answer can stay open when the page leaves it (the action redirects and the document is
 * replaced), so its end is no proof of anything. The wait for the body is therefore bounded: at most BODY_SETTLE_MS
 * and never past ACTION_BUDGET_MS. 2 s, not 15 s (staging-smoke 46780992723 on 1627b93b): 39 of 107 answers never
 * closed their body, so each cost the whole bound (paths 7 and 8 took 3.3 and 3.9 min, a full run nears the 90 min job
 * limit); the bodies that did close did so within 2.6 s; before R6 the smoke waited for the status line only, green. The status line is still required within the budget (else the path is red), and every
 * assertion after the click still decides the step; nothing is skipped or relaxed.
 */
export const BODY_SETTLE_MS = 2_000;

/** The time left for the body of one answer: BODY_SETTLE_MS, cut to what is left of ACTION_BUDGET_MS, never below 0. */
export function bodySettleBudget(elapsedMs: number): number {
  return Math.max(0, Math.min(BODY_SETTLE_MS, ACTION_BUDGET_MS - elapsedMs));
}

/**
 * Waits for `finished` (Playwright `response.finished()`) at most `budgetMs`. «complete» when it settled (resolved or
 * rejected: the status line is already known), «open» when the budget ran out first. Never waits longer than the budget.
 */
export async function settleBody(finished: Promise<unknown>, budgetMs: number): Promise<"complete" | "open"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const open = new Promise<"open">((resolve) => {
    timer = setTimeout(() => resolve("open"), Math.max(0, budgetMs));
  });
  const done = finished.then(() => "complete" as const, () => "complete" as const);
  try {
    return await Promise.race([done, open]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * HEIM-ACL paths 19–21 (founder decision FE-148): the three station accounts the founder makes by hand on staging
 * (FE-067; e-mail confirmed, own password). Their passwords come only from these two repository secrets. Like
 * `smokeAccounts` it never skips: a missing secret fails the path and names only the variable names.
 */
export const STATION_SMOKE_EMAILS = Object.freeze({
  stationLead: "stationsleitung.test@navora.test",
  stationLeadB: "stationsleitung2.test@navora.test",
  staff: "mitarbeit.test@navora.test",
});
export const STATION_PASSWORD_VARS = Object.freeze({
  stationLead: "STAGING_SMOKE_PW_STATIONSLEITUNG",
  stationLeadB: "STAGING_SMOKE_PW_STATIONSLEITUNG2",
  staff: "STAGING_SMOKE_PW_MITARBEIT",
});
export type StationSmokeRole = keyof typeof STATION_SMOKE_EMAILS;

export function stationSmokeAccounts(env: Env): Record<StationSmokeRole, { email: string; password: string }> {
  const roles = Object.keys(STATION_PASSWORD_VARS) as StationSmokeRole[];
  const missing = roles.filter((r) => !(env[STATION_PASSWORD_VARS[r]] ?? "").trim()).map((r) => STATION_PASSWORD_VARS[r]);
  if (missing.length) throw new Error(`staging-smoke: missing secrets ${missing.join(", ")}`);
  const out = {} as Record<StationSmokeRole, { email: string; password: string }>;
  for (const r of roles) out[r] = { email: STATION_SMOKE_EMAILS[r], password: (env[STATION_PASSWORD_VARS[r]] as string).trim() };
  return out;
}

// ── TEAM-1 path 23 (brief docs/agents/briefs/TEAM-1.md, C2–C4, C7): the outpatient chain of a self-organised team. ──

/**
 * TEAM-1 C1: the Operations account of Testorganisation S. Its password is set only by the founder as a repository
 * secret (FE-086b (1)); until then path 23 is a precondition of its own (scripts/staging-smoke-preconditions.mjs).
 */
export const TEAM_FLOW_EMAILS = Object.freeze({ ops: "opsbs.test@navora.test", assist: "assistbs.test@navora.test" });
// TEAM-1 C5 (founder set both secrets 2026-12-06 00:40, `staging-accounts` run 47583705591): the care assistant of
// Testteam Basel signs one visit and the registered nurse countersigns it (F7). Both secrets are one precondition.
export const TEAM_FLOW_PASSWORD_VARS = Object.freeze({ ops: "STAGING_SMOKE_PW_OPSBS", assist: "STAGING_SMOKE_PW_ASSISTBS" });
export type TeamFlowRole = keyof typeof TEAM_FLOW_EMAILS;

export function teamFlowAccounts(env: Env): Record<TeamFlowRole, { email: string; password: string }> {
  const roles = Object.keys(TEAM_FLOW_PASSWORD_VARS) as TeamFlowRole[];
  const missing = roles.filter((r) => !(env[TEAM_FLOW_PASSWORD_VARS[r]] ?? "").trim()).map((r) => TEAM_FLOW_PASSWORD_VARS[r]);
  if (missing.length) throw new Error(`staging-smoke: missing secrets ${missing.join(", ")}`);
  const out = {} as Record<TeamFlowRole, { email: string; password: string }>;
  for (const r of roles) out[r] = { email: TEAM_FLOW_EMAILS[r], password: (env[TEAM_FLOW_PASSWORD_VARS[r]] as string).trim() };
  return out;
}

/**
 * TEAM-1 C3: the synthetic names of one path-23 run. Each run makes its own referral and client, so no row of another
 * run or path is read back as its own: the run number, the attempt and the Zurich minute make the key; name fields get
 * it as letters (a = 0 … j = 9, since a person's name holds no digits), the referral title as digits. Every name says
 * «Test».
 */
export function path23Names(runNumber: number, attempt: number, nowMs: number): { title: string; first: string; last: string } {
  const run = Number.isInteger(runNumber) && runNumber > 0 ? runNumber : 0;
  const att = Number.isInteger(attempt) && attempt > 0 ? attempt : 1;
  const key = `${run}${att}${zurichMinuteOfDay(nowMs).toString().padStart(4, "0")}`;
  const letters = key.replace(/\d/g, (d) => String.fromCharCode(97 + Number(d)));
  return { title: `Testlauf Teamablauf ${key}`, first: "Test", last: `Teamablauf${letters}` };
}

/**
 * SMK-P23-LEFTOVER (`po` 2026-12-17 11:39, brief docs/agents/briefs/SMK-P23-LEFTOVER.md): a path 23 that stops leaves its
 * case open, and its planned visit then takes the nurse's time in the next run (window 64). Which cases of the /team page
 * path 23 closes before it plans anything: only cases that carry exactly the name `path23Names` gives and whose key (run,
 * attempt, minute) lies before this run's own key. Any other name, a later key and a key that cannot be read stay untouched.
 * First those with an open visit today, newest first (their times can still collide), at most PATH23_LEFTOVER_TODAY_MAX;
 * then older ones, oldest first, at most PATH23_LEFTOVER_OLDER_MAX, so the pile goes down without a much longer window.
 */
export const PATH23_LEFTOVER_TODAY_MAX = 5;
export const PATH23_LEFTOVER_OLDER_MAX = 3;
/** No further case is closed once the clean-up has used this much time. */
export const PATH23_LEFTOVER_BUDGET_MS = 90_000;
/**
 * SMK-P3-REOPEN (`po` 2026-12-17 16:14): the clean-up is a step of its own before path 23 and no longer uses up the path's
 * 10 minutes (70 s in window 71, 96 s in window 70). Path 23 keeps exactly PATH23_LIMIT_MS for its own steps. The clean-up
 * starts no closing after its budget; what it takes beyond PATH23_LEFTOVER_LIMIT_MS is paid by the path, as before.
 */
export const PATH23_LIMIT_MS = 600_000;
export const PATH23_LEFTOVER_LIMIT_MS = 120_000;
export const path23Timeout = (cleanUpMs: number) => PATH23_LIMIT_MS + Math.min(Math.max(cleanUpMs, 0), PATH23_LEFTOVER_LIMIT_MS);

/** One case card of /team: its accessible name and the first line of each planned visit («Donnerstag, 17. Dezember 2026 13:15–13:45 · Geplant»). */
export type TeamCaseCard = { name: string; visits: readonly string[] };
export type Path23Leftover = { client: string; run: number; today: boolean };

/** The key `path23Names` wrote into a client's name; null for every other name. */
function path23Key(cardName: string): { client: string; key: [number, number, number] } | null {
  return runKeyOf("Teamablauf", cardName);
}

/**
 * The key (run, attempt, Zurich minute) that path23Names, path25Names or path26Names wrote into a client's name after
 * `word`; null for every other name. SMK-RESIDUE-2526: path 23's reader, with the path's own word as a parameter.
 */
function runKeyOf(word: "Teamablauf" | "Wochenvorschlag" | "Abwesenheitsvorschlag", cardName: string): { client: string; key: [number, number, number] } | null {
  const m = new RegExp(`^Fall (Test ${word}([a-j]+))$`).exec(cardName);
  if (!m) return null;
  const digits = m[2].replace(/[a-j]/g, (c) => String(c.charCodeAt(0) - 97));
  const parts = /^([1-9]\d*)([1-9])(\d{4})$/.exec(digits); // run, attempt, Zurich minute of the day
  if (!parts || Number(parts[3]) >= 24 * 60) return null;
  return { client: m[1], key: [Number(parts[1]), Number(parts[2]), Number(parts[3])] };
}

export function path23Leftovers(cards: readonly TeamCaseCard[], own: { last: string }, todayLabel: string): { close: Path23Leftover[]; found: number; foundToday: number } {
  const mine = path23Key(`Fall Test ${own.last}`)?.key;
  if (!mine) return { close: [], found: 0, foundToday: 0 }; // no readable key of its own (not in a workflow run): nothing is closed
  const compare = (a: readonly number[], b: readonly number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const found = cards.flatMap((card) => {
    const read = path23Key(card.name);
    if (!read || compare(read.key, mine) >= 0) return [];
    const today = card.visits.some((line) => line.trim().startsWith(todayLabel) && !FIELD_FINAL_STATUS.some((status) => line.includes(`· ${status}`)));
    return [{ client: read.client, key: read.key, today }];
  }).sort((a, b) => compare(a.key, b.key));
  const withToday = found.filter((c) => c.today);
  const close = [...withToday.reverse().slice(0, PATH23_LEFTOVER_TODAY_MAX), ...found.filter((c) => !c.today).slice(0, PATH23_LEFTOVER_OLDER_MAX)];
  return { close: close.map(({ client, key, today }) => ({ client, run: key[0], today })), found: found.length, foundToday: withToday.length };
}

/**
 * TEAM-1 (ADR-113, as BD-2 `durchgangSlots`): path 23 plans its two visits today and in the future and sets their
 * times back by up to 120 minutes (F3, Q-BD-1 (A)), so it runs only between 02:20 and about 22:00 Zurich. Outside that
 * window it refuses with this message (never a skip, never a false red that reads like a product break).
 */
export const PATH23_WINDOW_REFUSAL =
  "staging-smoke path 23: Vorbedingung fehlt: zu nahe an Mitternacht (the visits and their time corrections must stay on one Zurich day; runs 02:20–22:00)";

/** «12 abrechenbare Einsätze · A 45 min …» of the team's billing preview → 12; null when the line has no count. */
export function billableVisitCount(text: string): number | null {
  const m = /(\d+) abrechenbare Einsätze/.exec(text);
  return m ? Number(m[1]) : null;
}

/**
 * TEAM-1 C5: the care assistant's visit of path 23, category C only (by the PROPOSED QUAL1 matrix she may perform C1,
 * not A1; synthetic, no rule set here). It is planned in the 15 minutes between the assessment and the care visit, so
 * no slot of the run moves and the day window of TEAM-1-F1 stays as it is. Planned minutes = the slot = the corrected
 * care time, so the billable minutes are not scaled and stay above the 10-minute minimum of `billing_rules`.
 */
export const DELEGATED_MINUTES = 15;

/**
 * F3 corrections of the care assistant's visit, set a few minutes after the assessment's corrections (T1 ≥ T0) and
 * before the nurse's care visit's corrections (T2 ≥ T1): departure 60, start 55, completion 40 minutes back. In effective
 * time the sequence is assessment (completed T0 − 65) → care assistant (T1 − 60 … T1 − 40) → care visit (from T2 − 40),
 * so no two visits of the client overlap (CGR-180 (1) applied to three visits). Synthetic test values, no care rule.
 */
export const DELEGATED_BACK = Object.freeze({ departed: 60, started: 55, completed: 40 });

/** The care assistant's slot: from the assessment's end to the care visit's start; null if that gap is not 15 min. */
export function path23DelegatedSlot(slots: { assessment: { from: string; to: string }; care: { from: string; to: string } }): { from: string; to: string } | null {
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return min(slots.care.from) - min(slots.assessment.to) === DELEGATED_MINUTES ? { from: slots.assessment.to, to: slots.care.from } : null;
}

/**
 * TEAM-2 A4 (brief docs/agents/briefs/TEAM-2.md, option C): the synthetic names of one path-24 run, built like
 * path23Names (run number, attempt, Zurich minute; letters in the name fields) with its own words, so neither path ever
 * reads the other's referral, case or client as its own. Every name says «Test».
 */
export function path24Names(runNumber: number, attempt: number, nowMs: number): { title: string; first: string; last: string } {
  const { title, last } = path23Names(runNumber, attempt, nowMs);
  return {
    title: title.replace("Testlauf Teamablauf ", "Testlauf Teamabwesenheit "),
    first: "Test",
    last: last.replace(/^Teamablauf/, "Teamabwesenheit"),
  };
}

/** TEAM-2 A4: the path-24 refusal outside its day window (never a skip; the verdict class is TEAM-1-F1's). */
export const PATH24_WINDOW_REFUSAL =
  "staging-smoke path 24: Vorbedingung fehlt: zu nahe an Mitternacht (the needs-assessment visit and its time corrections must stay on one Zurich day)";

/**
 * TEAM-2 A4: the released visit of path 24 is a 30-minute category-C visit at midday (C1 «E» for the care assistant and
 * for the registered nurse in the PROPOSED, synthetic QUAL1 matrix; no rule set here). Midday keeps it clear of a night
 * take (22:00–07:00) that began the evening before; a day on which the nurse holds any take is skipped (path24Days).
 */
export const PATH24_SLOT = Object.freeze({ from: "12:00", to: "12:30" });
export const PATH24_MINUTES = 30;

/**
 * TEAM-2 A4: candidate days for the released visit, 2 to 12 days ahead: inside the 14 days «Offen im Team» lists from
 * the shown day (0046), far enough ahead that OPS1's 24-hour uncovered rule and a late-cancellation exception at the
 * clean-up (the case is closed, which cancels the planned visit) do not apply. The spec takes the first day on which the
 * nurse holds no take, because a take overlapping the visit refuses her take-over (`member_take_window`, CGR-289 (c)).
 */
export function path24Days(nowMs: number): string[] {
  return Array.from({ length: 11 }, (_, k) => zurichDay(nowMs, k + 2));
}

/**
 * TEAM-2 A4 clean-up: «Mi., 09.12. 12:00 – Mi., 09.12. 12:30» (formatAbsencePeriod) of a path-24 absence matches; a
 * whole-day absence or another time does not. Used to withdraw only this path's own absences (and those an aborted
 * earlier run left), never another absence of the care assistant.
 */
export function isPath24AbsenceText(text: string): boolean {
  const day = String.raw`(\d{2}\.\d{2}\.)`;
  const m = new RegExp(`${day} ${PATH24_SLOT.from} – \\S+ ${day} ${PATH24_SLOT.to}`).exec(text);
  return m !== null && m[1] === m[2];
}

/**
 * TEAM-AUTOPLAN-1 R7 (brief docs/agents/briefs/TEAM-AUTOPLAN-1.md R7; contract input §5): the synthetic names of one
 * path-25 run, built like path23Names with their own words, so no path ever reads another path's referral, case or
 * client as its own. Every name says «Test».
 */
export function path25Names(runNumber: number, attempt: number, nowMs: number): { title: string; first: string; last: string } {
  const { title, last } = path23Names(runNumber, attempt, nowMs);
  return {
    title: title.replace("Testlauf Teamablauf ", "Testlauf Wochenvorschlag "),
    first: "Test",
    last: last.replace(/^Teamablauf/, "Wochenvorschlag"),
  };
}

/** TEAM-AUTOPLAN-1 R7: the path-25 refusal outside its day window (never a skip; the verdict class is TEAM-1-F1's). */
export const PATH25_WINDOW_REFUSAL =
  "staging-smoke path 25: Vorbedingung fehlt: zu nahe an Mitternacht (the needs-assessment visit and its time corrections must stay on one Zurich day)";

/**
 * TEAM-AUTOPLAN-1 R7: the visit path 25 leaves open for the week proposal: day +2 (SMK-RESIDUE-2526: the first day 2–7
 * ahead whose slot is free, flowFreeDay), 13:00–13:30, 30 minutes of
 * category C, nobody responsible («Team (noch niemand)»). 13:00 keeps it clear of path 24's 12:00 slot and of a night
 * take; synthetic test values, no care rule. The case is closed at the end, which cancels it (0031).
 */
export const PATH25_SLOT = Object.freeze({ from: "13:00", to: "13:30" });
export const PATH25_MINUTES = 30;

/**
 * TEAM-AUTOPLAN-1 R6 state line on /team/tagesplan, every form (read-only in path 25; no person in it). TEAM-AUTOPLAN-3
 * R6 adds «Vorschlag nach Abwesenheit, hh:mm» (a run right after an absence, e.g. path 26 of an earlier smoke today).
 */
export const WEEK_STATE_LINE = /^(Vorschlag von heute Nacht, \d{2}:\d{2}|Vorschlag von heute, \d{2}:\d{2} \(im Team angefordert\)|Vorschlag nach Abwesenheit, \d{2}:\d{2}|Heute Nacht nicht berechnet: .+)$/;

/**
 * TEAM-AUTOPLAN-3 R7 (brief docs/agents/briefs/TEAM-AUTOPLAN-3.md; contract input §5): the synthetic names of one path-26
 * run, built like path23Names with their own words, so no path ever reads another path's referral, case or client as its
 * own. Every name says «Test».
 */
export function path26Names(runNumber: number, attempt: number, nowMs: number): { title: string; first: string; last: string } {
  const { title, last } = path23Names(runNumber, attempt, nowMs);
  return {
    title: title.replace("Testlauf Teamablauf ", "Testlauf Abwesenheitsvorschlag "),
    first: "Test",
    last: last.replace(/^Teamablauf/, "Abwesenheitsvorschlag"),
  };
}

/** TEAM-AUTOPLAN-3 R7: the path-26 refusal outside its day window (never a skip; the verdict class is TEAM-1-F1's). */
export const PATH26_WINDOW_REFUSAL =
  "staging-smoke path 26: Vorbedingung fehlt: zu nahe an Mitternacht (the needs-assessment visit and its time corrections must stay on one Zurich day)";

/**
 * TEAM-AUTOPLAN-3 R7: the care assistant's visit path 26 releases by her absence: 30 minutes of category C at 14:00
 * (clear of path 24's 12:00 and path 25's 13:00 and of a night take); synthetic test values, no care rule. The case is
 * closed at the end, which cancels it (0031).
 */
export const PATH26_SLOT = Object.freeze({ from: "14:00", to: "14:30" });
export const PATH26_MINUTES = 30;

/**
 * TEAM-AUTOPLAN-3 R7: candidate days for the released visit, 2 to 7 days ahead: inside the proposal window +1..+7 of
 * propose_after_absence (po decisions 1 and 2), and, as path 24, far enough ahead that OPS1's 24-hour uncovered rule and
 * a late-cancellation exception at the clean-up do not apply. The spec takes the first day without a take of the nurse.
 */
export function path26Days(nowMs: number): string[] {
  return Array.from({ length: 6 }, (_, k) => zurichDay(nowMs, k + 2));
}

/** TEAM-AUTOPLAN-3 R7 clean-up: a path-26 absence (one day, PATH26_SLOT) matches; nothing else of the care assistant. */
export function isPath26AbsenceText(text: string): boolean {
  const day = String.raw`(\d{2}\.\d{2}\.)`;
  const m = new RegExp(`${day} ${PATH26_SLOT.from} – \\S+ ${day} ${PATH26_SLOT.to}`).exec(text);
  return m !== null && m[1] === m[2];
}

/** TEAM-AUTOPLAN-3 R6/R7: the proposal line the /field dialog shows after a proposal run that wrote lines. */
export const AFTER_ABSENCE_PROPOSED = /^Vorschlag erstellt für \d+ (Einsatz|Einsätze), \d+ ohne Vorschlag \(nächste 7 Tage\)\.$/;

// ── SMK-RESIDUE-2526 (`po` 2026-12-23 20:39, brief docs/agents/briefs/SMK-RESIDUE-2526.md (a) to (c), R1 to R4) ──────────
// Paths 25 and 26 that stop leave their case open with a planned visit in their slot; the next run plans into the same
// slot, the day proposal refuses with `overlap` (the double-booking rule working) and the path fails again. Test code
// only: these helpers choose which of the path's own earlier cases to close, which day is free, and what is logged.
// No name of a person is ever logged (R2, AUT-438); counts and fixed texts only.

export type FlowPath = 25 | 26;
const FLOW_WORD: Readonly<Record<FlowPath, "Wochenvorschlag" | "Abwesenheitsvorschlag">> = { 25: "Wochenvorschlag", 26: "Abwesenheitsvorschlag" };
/** (a): at most this many leftover cases per path and run, oldest first; the rest waits for the next run (logged). */
export const FLOW_LEFTOVER_MAX = 8;
/** (a): no further case is closed once the clean-up has used this much time (as PATH23_LEFTOVER_BUDGET_MS). */
export const FLOW_LEFTOVER_BUDGET_MS = 90_000;

/**
 * (a): the cases of /team that an earlier run of the same path left open: exactly the name path25Names or path26Names
 * gives, with a key (run, attempt, minute) before this run's own key. Any other name, a later key, a key that cannot be
 * read and the cases of the other paths stay untouched. Oldest first, at most FLOW_LEFTOVER_MAX.
 */
export function flowLeftovers(path: FlowPath, cards: readonly TeamCaseCard[], own: { last: string }): { close: { client: string; run: number }[]; found: number } {
  const word = FLOW_WORD[path];
  const mine = runKeyOf(word, `Fall Test ${own.last}`)?.key;
  if (!mine) return { close: [], found: 0 }; // no readable key of its own (not in a workflow run): nothing is closed
  const compare = (a: readonly number[], b: readonly number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const found = cards.flatMap((card) => {
    const read = runKeyOf(word, card.name);
    return read && compare(read.key, mine) < 0 ? [read] : [];
  }).sort((a, b) => compare(a.key, b.key));
  return { close: found.slice(0, FLOW_LEFTOVER_MAX).map(({ client, key }) => ({ client, run: key[0] })), found: found.length };
}

/** «Freitag, 25. Dezember 2026 13:00–13:30 · Geplant» of a /team visit line → minutes and status; null otherwise. */
function teamVisitLine(line: string, dayLabel: string): { from: number; to: number; open: boolean } | null {
  const text = line.trim();
  if (!text.startsWith(`${dayLabel} `)) return null;
  const m = /^(\d{2}):(\d{2})–(\d{2}):(\d{2}) · (.+)$/.exec(text.slice(dayLabel.length + 1));
  if (!m) return null;
  const status = m[5].trim();
  return { from: Number(m[1]) * 60 + Number(m[2]), to: Number(m[3]) * 60 + Number(m[4]), open: !FIELD_FINAL_STATUS.some((s) => status === s) };
}

const slotMinutes = (slot: { from: string; to: string }) => {
  const [fh, fm] = slot.from.split(":").map(Number);
  const [th, tm] = slot.to.split(":").map(Number);
  return { from: fh * 60 + fm, to: th * 60 + tm };
};

/** (b): open team visits of the /team page that lie in the slot on that day (any case, any person; a count only). */
export function slotOpenVisits(cards: readonly TeamCaseCard[], dayLabel: string, slot: { from: string; to: string }): number {
  const s = slotMinutes(slot);
  return cards.reduce((n, card) => n + card.visits.filter((line) => {
    const v = teamVisitLine(line, dayLabel);
    return v !== null && v.open && v.from < s.to && v.to > s.from;
  }).length, 0);
}

/** Paths 25 and 26: the candidate days, 2 to 7 days ahead (path 26's window, path26Days; path 25 used day +2 only). */
export function flowDays(nowMs: number): string[] {
  return path26Days(nowMs);
}

/**
 * (b) and R3: the first candidate day on which no open team visit lies in the slot, with the count for every day passed
 * over (logged, so a later day is never chosen silently). null when every day is busy: the path then fails with
 * residueNotCleaned (R3), never a quiet move further out.
 */
export function flowFreeDay(cards: readonly TeamCaseCard[], days: readonly string[], slot: { from: string; to: string }): { day: string | null; passed: { day: string; open: number }[] } {
  const passed: { day: string; open: number }[] = [];
  for (const day of days) {
    const open = slotOpenVisits(cards, formatDayLabel(day), slot);
    if (open === 0) return { day, passed };
    passed.push({ day, open });
  }
  return { day: null, passed };
}

/** R3: the named failure when no candidate day is free after the clean-up (counts only, no names). */
export function residueNotCleaned(path: FlowPath, slot: { from: string; to: string }, passed: readonly { day: string; open: number }[]): string {
  const days = passed.map((p) => `${p.day}: ${p.open}`).join(", ");
  return `staging-smoke path ${path}: residue not cleaned: every day 2 to 7 days ahead has an open team visit at ${slot.from}–${slot.to} (${days}); the path does not move further out`;
}

/** R2: the count part of a `[smoke-residue]` line (numbers and milliseconds only, never a name or an id). */
export function residueCounts(r: { closed: number; found: number; ms: number }): string {
  return `${r.closed} of ${r.found} closed in ${r.ms} ms, ${r.found - r.closed} left`;
}

/**
 * (c) (AUT-438): what the day list says about the path's slot before the path asserts «one proposed line»: the reason
 * text of the run's own line(s) (fixed texts of day-plan-labels.ts, no name), and counts of the slot: lines, lines with
 * a colleague proposed, lines «kein Vorschlag», overlap notes, and the open team visits counted before the path planned.
 */
export type DayPlanSlotFacts = { reasons: readonly string[]; lines: number; proposed: number; noProposal: number; overlaps: number; openBefore: number };
export function dayPlanReasonLine(path: FlowPath, slot: { from: string; to: string }, f: DayPlanSlotFacts): string {
  const reason = f.reasons.length === 0 ? "(no line of this run in the slot)" : f.reasons.map((r) => `«${r}»`).join(", ");
  return `[smoke-note] path ${path}: day-plan-reason ${reason}; slot ${slot.from}–${slot.to}: ${f.lines} line(s), ${f.proposed} proposed, ${f.noProposal} «kein Vorschlag», ${f.overlaps} overlap note(s); open team visits in the slot before planning: ${f.openBefore}`;
}

/**
 * R1: the case a path 25 or 26 run created and has not closed yet. The path records it once its case is open and clears
 * it once its own closing has landed; an afterEach hook closes what is still recorded, also after a failed assertion or a
 * time-out (Playwright 1.64 runs afterEach in its own time slot after the test body, also after a time-out; a `finally`
 * inside the body does not run on a time-out, because the body's promise is abandoned, not rejected).
 */
export type OwnCases = Map<FlowPath, string>;

/**
 * R1 and R2: takes the path's recorded case (so a late body step can not close it a second time), closes it with
 * `close` and returns the `[smoke-residue]` line: a count (0 or 1), or FAILED with the first line of the reason. Never
 * throws: a clean-up failure must not hide the path's own verdict; the next run's (a) finds the case.
 */
export async function ownCaseCleanUp(path: FlowPath, own: OwnCases, close: (client: string) => Promise<boolean>): Promise<string> {
  const client = own.get(path);
  own.delete(path);
  if (client === undefined) return `[smoke-residue] path ${path}: own clean-up: 0 case(s) to close`;
  const started = Date.now();
  try {
    const closed = await close(client);
    return `[smoke-residue] path ${path}: own clean-up: ${closed ? 1 : 0} case(s) closed in ${Date.now() - started} ms${closed ? "" : " (not on her /team list: closed already, or never taken by the team)"}`;
  } catch (failed) {
    const reason = (failed instanceof Error ? failed.message : String(failed)).split("\n")[0];
    return `[smoke-residue] path ${path}: own clean-up FAILED after ${Date.now() - started} ms: ${reason}; the next run's clean-up closes it`;
  }
}

/**
 * STG-SMK-GUARD (PO amendment 2026-12-10 04:39, brief docs/agents/briefs/FIELD-57014.md; `eng` proposal on #2395).
 * Staging case: push smoke 48450395557, path 23 «assessment record»: the record was stored (HTTP 200), the render carried
 * by the answer was late (one `57014` ten seconds later), F1-GUARD showed its line, asked its one bounded reload after
 * 6 s and showed «Seite neu laden» 8 s later; the smoke waited 20 s for the stored state only and was red although the
 * product did what a person needs. After a guarded write the smoke now waits at most GUARD_WAIT_MS for
 *   - the stored state, counted only while no F1-GUARD line shows (a client-side change such as a form that closes at
 *     once is not the stored state while the line says the display is not yet current), or
 *   - the stale line («Gespeichert. Die Anzeige ist noch nicht aktuell. Bitte Seite neu laden.»): then «Seite neu
 *     laden» is pressed exactly once and the spec's own assertions decide on the loaded page.
 * Everything else is a named failure `STG-SMK-GUARD: <site>`: nothing within the bound, a line that never reaches
 * «Seite neu laden», and a stored state that shows only after the step budget without the line ever showing (a late
 * render without the guard line is a product failure, never a pass). No write is repeated (AUT-363: the guarded control
 * stays held back while the line shows); no assertion is weakened; no other timeout changes. Fixed rule; no AI.
 */
export const GUARD_WAIT_MS = 30_000;
/** The step budget of the smoke (`expect.timeout` of playwright.staging-smoke.config.ts). */
export const GUARD_STEP_MS = 20_000;
export const GUARD_POLL_MS = 250;
/** F1-GUARD's line on the page (`data-phase` of `write-committed`), or none. */
export type GuardPhase = "none" | "waiting" | "reloaded" | "stale";
/**
 * SMK-P23 (a) (eng 2026-12-11 12:12 on #2468): the three guard lines of the app with the same phases and the same
 * «Seite neu laden» button (`<test id>-reload`): F1-GUARD (`useWriteGuard`), the /field card guard of a status step and
 * the /field time-line row guard of a time correction (FIELD-57014a-F1, F1-CORR; committed-line.tsx). Staging-smoke
 * 48710431540 path 23: `start_visit` was stored, the card showed `step-committed` up to its stale line, and the smoke,
 * reading only `write-committed`, never pressed reload.
 */
export const GUARD_LINE_TEST_IDS = ["write-committed", "step-committed", "correction-committed"] as const;
export type GuardPort = {
  now(): number;
  sleep(ms: number): Promise<void>;
  /** The most advanced F1-GUARD line on the page (stale over reloaded over waiting), or "none". */
  phase(): Promise<GuardPhase>;
  /** Whether the step's stored state is shown. */
  stored(): Promise<boolean>;
  /** Presses «Seite neu laden» on the stale line and waits for the page load. */
  reload(): Promise<void>;
  /**
   * SMK-P23 (b): the step's visible refusal text (`command-error` of its form, card or row), or null. A refusal is an
   * answer of the product, never a lost write: it fails the step at once and is named in the message.
   */
  refusal?(): Promise<string | null>;
  /** SMK-P3-REOPEN: whether the page shows its error page (`route-error`) now. Read only for the message of a red step. */
  routeError?(): Promise<boolean>;
};
export type GuardOutcome = { kind: "stored"; ms: number; lineSeen: boolean } | { kind: "reloaded"; ms: number };

/**
 * SMK-P3-REOPEN (brief docs/agents/briefs/SMK-P3-REOPEN.md; windows 69 and 71). One look at the page gets its own limit.
 * The smoke sets no action timeout, so reading the text of an element that is gone waits without end, and the bound of
 * `awaitGuardedStored` was never reached: in window 71 (50072476177) path 23 stood still for 4:49 min, until its 10 minutes
 * were used up. A look without an answer counts as «not shown», so the same bound (GUARD_WAIT_MS) now ends the step.
 */
export const GUARD_LOOK_MS = 5_000;

/** The answer of one look, or `unanswered` after GUARD_LOOK_MS. A real timer, also when the port's clock is a fake. */
async function look<T>(read: Promise<T>, unanswered: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<T>((done) => { timer = setTimeout(() => done(unanswered), GUARD_LOOK_MS); });
  return Promise.race([read, limit]).finally(() => clearTimeout(timer));
}

/**
 * SMK-P3-REOPEN: one look at a time correction. The time line is closed again when /field was rendered anew (an error page
 * that loaded again by itself, window 69), and a closed line hides its rows. So it is opened, never closed, and the next
 * look reads the row. No write: a correction that was not stored stays red, and it is never entered a second time.
 */
export type CorrectionPort = { lineVisible(): Promise<boolean>; canOpen(): Promise<boolean>; open(): Promise<void>; saved(): Promise<boolean> };
export async function correctionShown(port: CorrectionPort): Promise<boolean> {
  if (await port.lineVisible()) return port.saved();
  if (await port.canOpen()) await port.open();
  return false;
}

export async function awaitGuardedStored(site: string, port: GuardPort): Promise<GuardOutcome> {
  const start = port.now();
  let lineSeen = false;
  for (;;) {
    const phase = await look<GuardPhase>(port.phase(), "none");
    const ms = port.now() - start;
    if (phase !== "none") lineSeen = true;
    if (phase === "stale") {
      await port.reload(); // exactly once; the caller's assertions run on the loaded page
      return { kind: "reloaded", ms };
    }
    if (phase === "none" && port.refusal) {
      const text = (await look(port.refusal(), null))?.trim();
      if (text) throw new Error(`STG-SMK-GUARD: ${site}: Ablehnung sichtbar nach ${ms} ms: «${text}»`);
    }
    if (phase === "none" && (await look(port.stored(), false))) {
      if (ms > GUARD_STEP_MS && !lineSeen) {
        throw new Error(`STG-SMK-GUARD: ${site}: gespeicherter Zustand erst nach ${ms} ms und ohne Hinweiszeile (Produktfehler: späte Anzeige ohne F1-GUARD-Zeile)`);
      }
      return { kind: "stored", ms, lineSeen };
    }
    if (ms >= GUARD_WAIT_MS) {
      const errorPage = port.routeError && (await look(port.routeError(), false)) ? "; die Seite zeigt ihre Fehlerseite (route-error)" : "";
      throw new Error((phase === "none"
        ? `STG-SMK-GUARD: ${site}: ${lineSeen ? "Hinweiszeile verschwand, gespeicherter Zustand" : "weder gespeicherter Zustand noch Hinweiszeile"} nach ${ms} ms nicht sichtbar`
        : `STG-SMK-GUARD: ${site}: Hinweiszeile nach ${ms} ms noch in Phase ${phase}, nicht «Seite neu laden»`) + errorPage);
    }
    await port.sleep(GUARD_POLL_MS);
  }
}

/**
 * SMK-P24 (PO decision 2026-12-14 13:39 on #2563, comment 7699998143). Staging case: push smoke 49277866451, path 24
 * «take case»: the take was committed (`matching_requests` accepted), the card switched to `OfferDone` («Fall
 * übernommen. Gespeichert.»), which keeps the accessible name `Anfrage <title>`, and `expect(offer).toHaveCount(0)`
 * waited for the refreshed list only. A take step now passes when the offer is
 *   - gone (the refreshed list no longer carries it), or
 *   - done: it shows `offer-done-line` «Fall übernommen. Gespeichert.» and no «Fall übernehmen» button.
 * It fails at once, named `SMK-P24: <site>`, when `offer-stale` («Ansicht nicht aktuell») is visible, and when neither
 * state shows within the step budget. The spec's next assertion (the case card «Bedarfsabklärung ausstehend» within its
 * own timeout) is unchanged and still fails a refresh that never arrives. No write is repeated, no assertion weakened,
 * no timeout changed. The spec logs the state seen and after how many ms, and when the case card showed, so the
 * render-after-take delay stays measured. Fixed rule; no AI.
 */
export const TAKE_WAIT_MS = GUARD_STEP_MS;
export const TAKE_POLL_MS = GUARD_POLL_MS;
export type TakeState = "open" | "gone" | "done" | "stale";
export type OfferCardFacts = { count: number; stale: boolean; doneLine: string | null; takeButtons: number };

/** The take state of one offer card as the spec reads it (count of `Anfrage <title>` articles and their content). */
export function offerTakeState(card: OfferCardFacts): TakeState {
  if (card.count === 0) return "gone";
  if (card.stale) return "stale";
  if (card.doneLine?.trim() === OFFER_TAKEN_LINE && card.takeButtons === 0) return "done";
  return "open";
}

export type TakePort = { now(): number; sleep(ms: number): Promise<void>; state(): Promise<TakeState> };

export async function awaitOfferTaken(site: string, port: TakePort): Promise<{ state: "gone" | "done"; ms: number }> {
  const start = port.now();
  for (;;) {
    const state = await port.state();
    const ms = port.now() - start;
    if (state === "stale") throw new Error(`SMK-P24: ${site}: «Ansicht nicht aktuell» (offer-stale) nach ${ms} ms`);
    if (state === "gone" || state === "done") return { state, ms };
    if (ms >= TAKE_WAIT_MS) throw new Error(`SMK-P24: ${site}: Angebot nach ${ms} ms weder weg noch übernommen`);
    await port.sleep(TAKE_POLL_MS);
  }
}

/**
 * SMK-NAV-ROUTE-ERROR (PO decision 2026-12-14 16:39 on #2563, comment 7704581838, point 3). Staging case: push smoke
 * 49306226044 on d3b0abda (R6 window 4), path 23: `getSinceLast` threw (`57014` inside a measured stall), so `/field`
 * fell to its error boundary `route-error` (TEAM-HYDRATE H4) and the smoke waited 20 s for a visit card that could not
 * come, red as «card missing». After every navigation of the smoke (goto, reload, waited URL change) the page is now
 * read until it is hydrated or shows `route-error`, at most NAV_SETTLE_MS:
 *   - `route-error` fails the step at once: «Seite nach Navigation nicht geladen (route-error): <step>». «Erneut laden»
 *     is never pressed, so a page that fell over stays red;
 *   - hydrated: the step goes on;
 *   - neither within the bound: «pending», the step goes on and its own assertions decide (no new failure, no timeout
 *     changed; only the route-error case becomes earlier and named).
 * Only /field and /team carry the boundary (src/app/(protected)/{field,team}/error.tsx); elsewhere one look suffices.
 * Fixed rule; no AI.
 */
export const ROUTE_ERROR_LINE = "Seite nach Navigation nicht geladen (route-error)";
export const NAV_SETTLE_MS = GUARD_STEP_MS;
export const NAV_POLL_MS = GUARD_POLL_MS;
export type NavState = "loading" | "hydrated" | "route-error";
export type NavPort = { now(): number; sleep(ms: number): Promise<void>; state(): Promise<NavState> };

/** Whether the route has an error boundary that renders `route-error` (/field, /team and their sub-pages). */
export function hasRouteErrorBoundary(pathOrUrl: string): boolean {
  const path = pathOrUrl.split(/[?#]/)[0];
  return /^\/(field|team)(\/|$)/.test(path);
}

export async function awaitNavigationSettled(step: string, port: NavPort): Promise<{ state: "hydrated" | "pending"; ms: number }> {
  const start = port.now();
  for (;;) {
    const state = await port.state();
    const ms = port.now() - start;
    if (state === "route-error") throw new Error(`${ROUTE_ERROR_LINE}: ${step} (nach ${ms} ms)`);
    if (state === "hydrated") return { state, ms };
    if (ms >= NAV_SETTLE_MS) return { state: "pending", ms };
    await port.sleep(NAV_POLL_MS);
  }
}

/**
 * The month-preview instrument (same decision; R6 window 3 on 5a5047c9: preview 142 < 145 after the 20 s poll, facts
 * committed, «late» vs «never» UNKNOWN). Only after the spec's 20 s poll has failed: the count is read once a second
 * for a further LATE_COUNT_WINDOW_MS and one line is logged. Log only: the spec rethrows the poll's own failure, so
 * the assertion stays exactly as it is. `null` = the count was not readable at that look (never logged as a number).
 */
export const LATE_COUNT_WINDOW_MS = 40_000;
export const LATE_COUNT_POLL_MS = 1_000;
export type LateCount = { first: number | null; last: number | null; changedAfterMs: number | null; reachedAfterMs: number | null };
export type CountPort = { now(): number; sleep(ms: number): Promise<void>; count(): Promise<number | null> };

export async function awaitLateCount(port: CountPort, target: number): Promise<LateCount> {
  const start = port.now();
  const first = await port.count();
  let last = first;
  let changedAfterMs: number | null = null;
  let reachedAfterMs: number | null = first !== null && first >= target ? 0 : null;
  while (reachedAfterMs === null && port.now() - start < LATE_COUNT_WINDOW_MS) {
    await port.sleep(LATE_COUNT_POLL_MS);
    last = await port.count();
    const ms = port.now() - start;
    if (changedAfterMs === null && last !== first) changedAfterMs = ms;
    if (last !== null && last >= target) reachedAfterMs = ms;
  }
  return { first, last, changedAfterMs, reachedAfterMs };
}

export function lateCountLine(site: string, target: number, o: LateCount): string {
  const show = (n: number | null) => (n === null ? "nicht lesbar" : String(n));
  const head = `[smoke-preview] ${site}: Ziel ≥ ${target}; Zählung ${show(o.first)} → ${show(o.last)}`;
  if (o.reachedAfterMs !== null) return `${head}; erste Änderung nach ${o.changedAfterMs ?? 0} ms; Ziel erreicht nach ${o.reachedAfterMs} ms (spät)`;
  if (o.changedAfterMs !== null) return `${head}; erste Änderung nach ${o.changedAfterMs} ms; Ziel in ${LATE_COUNT_WINDOW_MS} ms nicht erreicht`;
  return `${head}; keine Änderung in ${LATE_COUNT_WINDOW_MS} ms (nie)`;
}
