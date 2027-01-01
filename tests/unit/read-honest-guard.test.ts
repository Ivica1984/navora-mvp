import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// TEAM-DEGRADE 1 (AUT-399, ADR-265): a read function never answers with its normal empty value after an error. Found in the
// syntax tree of every `*queries.ts`, not by text:
//   empty:    the error branch (also `x.error ? [] : …`) returns [], {}, 0, false or "";
//   continue: the error branch neither returns nor throws, so the code goes on with whatever is missing;
//   null:     the error branch returns null. Right only where the page names it, which the syntax cannot show;
//   ignored:  `const { data } = await …` takes the data and never looks at the error.
// Each place that stays stands below with its number, its reason and, where the fault is open, READ-HONEST-REST (the
// follow-up package of `po`, before real persons). A new place, one more in a listed function, or an entry that is no
// longer needed makes this test red.
// Limits: it does not see reads outside `*queries.ts`, nor whether a page really names a null.
type Kind = "empty" | "null" | "continue" | "ignored";
type Finding = { where: string; kind: Kind };

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /queries\.ts$/.test(p) ? [p] : [];
  });
}

function findings(path: string, text = readFileSync(path, "utf8")): Finding[] {
  const src = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const out: Finding[] = [];
  const bare = (e: ts.Expression): ts.Expression => (ts.isAsExpression(e) || ts.isParenthesizedExpression(e) ? bare(e.expression) : e);
  const isEmpty = (x: ts.Expression): boolean => {
    const e = bare(x);
    return (ts.isArrayLiteralExpression(e) && e.elements.length === 0) ||
      (ts.isObjectLiteralExpression(e) && e.properties.every((p) => ts.isPropertyAssignment(p) && isEmpty(p.initializer))) ||
      e.kind === ts.SyntaxKind.FalseKeyword ||
      (e.kind === ts.SyntaxKind.NullKeyword && ts.isPropertyAssignment(e.parent)) || // `{ count: 0, firstId: null }`
      (ts.isNumericLiteral(e) && e.text === "0") ||
      (ts.isStringLiteral(e) && e.text === "") ||
      (ts.isNewExpression(e) && !e.arguments?.length);
  };
  // Only a positive test of an error: `if (error)`, `if (r.error)`, `if (a.error || b.error)`; not `if (!error)`.
  const testsError = (e: ts.Expression) => /(^|[.\s(|])error\b(?!\.)/.test(e.getText()) && !/!\s*[\w.]*error\b/.test(e.getText());
  const inspect = (fn: string, branch: ts.Node) => {
    let left = false;
    const walk = (n: ts.Node) => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isThrowStatement(n)) left = true;
      if (ts.isReturnStatement(n)) {
        left = true;
        if (!n.expression || isEmpty(n.expression)) out.push({ where: `${path}#${fn}`, kind: "empty" });
        else if (bare(n.expression).kind === ts.SyntaxKind.NullKeyword) out.push({ where: `${path}#${fn}`, kind: "null" });
      }
      // `fail(…)` of the admin reads is declared `never`: it logs and throws.
      if (ts.isCallExpression(n) && n.expression.getText() === "fail") left = true;
      ts.forEachChild(n, walk);
    };
    walk(branch);
    if (!left) out.push({ where: `${path}#${fn}`, kind: "continue" });
  };
  const visit = (n: ts.Node, fn: string) => {
    const name = ts.isFunctionDeclaration(n) && n.name ? n.name.text : fn;
    if (ts.isIfStatement(n) && testsError(n.expression)) inspect(name, n.thenStatement);
    if (ts.isConditionalExpression(n) && testsError(n.condition) && isEmpty(n.whenTrue)) out.push({ where: `${path}#${name}`, kind: "empty" });
    if (ts.isCatchClause(n)) inspect(name, n.block);
    if (ts.isVariableDeclaration(n) && ts.isObjectBindingPattern(n.name) && n.initializer && ts.isAwaitExpression(n.initializer)) {
      const taken = n.name.elements.map((e) => (e.propertyName ?? e.name).getText());
      if (taken.includes("data") && !taken.includes("error")) out.push({ where: `${path}#${name}`, kind: "ignored" });
    }
    ts.forEachChild(n, (c) => visit(c, name));
  };
  visit(src, "module");
  return out;
}

type Allowed = Record<string, readonly [count: number, reason: string]>;
const REST = "READ-HONEST-REST: ";

const ALLOWED: Record<Kind, Allowed> = {
  empty: {
    "admission#getMyTeamAdmissions": [1, "returns `incomplete: true` with it, and /team names the list"],
    "ai#getTeamSuggestions": [1, "`dayPlanLines` becomes null; /team/vorschlaege counts those lines as not readable"],
    "ai#coordinatorOrganizations": [1, `${REST}the list of assistants looks empty for the coordination`],
    "ai#getRecordLookback": [1, `${REST}the look-back actions on /visits/[id] are missing without a word`],
    "home-plan#getMyInstitutions": [1, `${REST}/heim says «Ihr Zugang ist keinem Heim zugeordnet.»`],
    "home-plan#getOrderChoices": [1, `${REST}the choices for an order on /heim are empty`],
    "invoices#getTakeInvoiceStates": [1, "display only: the line on the card of /field is left out, nothing is claimed"],
    "contract-end#getLeaverOpenReports": [1, "her entry is left out of the map; the page then says «Offene Berichte konnten nicht geladen werden.»"],
  },
  continue: {
    "absence#getAbsenceView": [1, "each of the three lists becomes null after its error, and the box on /field names it (FIELD-DEGRADE-1b)"],
    "absence#colleaguesOf": [1, "only the display names; the page falls back to «Teammitglied»"],
    "ai#loadTeams": [1, "only the display names; the page falls back to the member number"],
    "ai#getHomeLink": [1, "only the target of the back link"],
    "ai#getVisitRecord": [2, `${REST}the line that a value came from an assistant is missing on /visits/[id] without a word; the second place is only the member number`],
    "cover#getCover": [1, "the sync of new offers; the read after it becomes null when it fails (FIELD-DEGRADE-1b)"],
    "field#getSinceLast": [1, "the function ends with unavailable(), and the card on /field says so (FIELD-DEGRADE-1a)"],
    "field#getLookBackSeen": [1, "LOOK-BACK-UNSEEN (ADR-283): the function ends with unavailable(); the card then counts every entry not hers as unseen"],
    "operations#getOperationsDashboard": [1, "the sync of handled exceptions; the read after it throws when it fails"],
    "planning#getPlanStatus": [1, "the refresh of the series; the read after it throws when it fails"],
    "orders#loadClientOrders": [1, "the function ends with null and the list on /order says so (ORDER-F1)"],
    "orders#loadClientOrderCounts": [1, "the function ends with null; /order says that it cannot compare, where that matters (ORDER-CAP)"],
    "orders#getClientCareRequests": [1, "AG-2: the function ends with null and the requests list on /order says so"],
    "orders/team-queries#getTeamShiftOffers": [3, "the candidates become null and every card says so (CGR-377); the third place is only the display names"],
    "push#getAdminPush": [1, "each part becomes null after its error (ADR-264)"],
    "push#getMyPushState": [1, `${REST}/settings says «nicht aktiv»`],
    "push#recordPushTap": [1, "a write without an answer for the page"],
    "signals#getSignalEvaluatorHealth": [2, "two log lines; the branch around them returns null"],
    "team#getTeamVisitAlerts": [3, "the function ends with unavailable(); the other two places count the failure"],
    "team#getTeamClientOverlaps": [1, "SAVED-SAID (ADR-282): the catch logs and the function ends with return null (unread), never an empty list"],
  },
  null: {
    "assessment#getMyAssessmentsToConfirm": [1, "the box on /field names it (FIELD-DEGRADE-1b)"],
    "cover#getCover": [1, "the box on /field names it (FIELD-DEGRADE-1b)"],
    "field#getOpenTeamOfferCount": [1, "the box on /field names it (FIELD-DEGRADE-1b)"],
    "quality#getQualityEventTypes": [1, "the box and the section on the card of /field say so (FIELD-DEGRADE-1b)"],
    "admission#getAdminAdmissions": [1, `${REST}the admission section and the contract controls are missing on /admin without a word`],
    "assessment#getAssessmentInstruments": [1, "/team says so and offers no recording (TEAM-DEGRADE 2)"],
    "assessment#getTeamCaseAssessments": [1, "every case card of /team says so and offers no act (TEAM-DEGRADE 2)"],
    "billing#getBillingPreview": [1, "/team and /operations say so (TEAM-DEGRADE 2)"],
    "gp#getGpNotices": [1, "every case card of /team says so (TEAM-DEGRADE 2)"],
    "invoices#getMyTeamInvoiceDrafts": [1, "the section on /team says so (TEAM-DEGRADE 2)"],
    "invoices#getMyTeamPrices": [1, "the section on /team says so (TEAM-DEGRADE 2)"],
    "lifecycle#getCaseLifecycle": [1, "every case card of /team and its list of closed cases say so (TEAM-DEGRADE 2)"],
    "team#getContinuity": [1, "every case card of /team and /operations say so (TEAM-DEGRADE 2)"],
    "ai#getOpenSuggestionCount": [1, "the link reads plain «Vorschläge», without a number"],
    "ai#getPlanTeamMeasures": [1, "both pages say so"],
    "ai#getStopMeasures": [1, "the page says «Die Zahlen konnten nicht geladen werden.»"],
    "ai#getTeamLookbackStops": [1, "/team and /team/rueckblick say so"],
    "contract-end#getAdminContracts": [1, "/admin says so and offers no control for the contract end"],
    "contract-end#getContractEndHandover": [1, "/team and /admin say so"],
    "contract-end#getSuccessorItems": [1, "/team says so"],
    "door#getActiveAlertCategories": [1, "/intake says so"],
    "home-plan#getAccessList": [1, "the settings of /heim say so"],
    "home-plan#getDraftProposal": [1, `${REST}/heim says «Dieser Vorschlag ist nicht mehr vorhanden.», which is not known; nothing wrong can be taken over`],
    "home-plan#getDraftRunRefusals": [1, `${REST}the refused rows after a take-over are missing on /heim without a word`],
    "home-plan#getPlan": [1, "/heim says that the plan could not be loaded"],
    "home-plan#getRuleNotes": [1, "/heim says so"],
    "home-plan#previewGapOrder": [1, `${REST}the order from a gap cannot be sent and the page does not say why`],
    "orders/team-queries#getTeamShiftOffers": [2, "/team says «Schichtangebote konnten nicht geladen werden …»"],
    "planning/day-plan-queries#getWeekStripData": [1, "the week strip says so"],
    "push#getTeamPushStatus": [1, "/team says so"],
    "signals#getMySignalRunState": [1, "the evaluator line says so"],
    "signals#getSignalEvaluatorHealth": [1, "/admin says so"],
    "signals#getVisitsOutsideWatchedHours": [1, "/team and /admin say so"],
    "work#getMyWorkingDay": [1, "/work says so and offers no day form (ADR-264)"],
    "work#getMyWorkingDayVersions": [1, "/work says so and offers no day form (ADR-264)"],
    "work#getWorkingTimeNotice": [1, "/work says so (ADR-264)"],
  },
  ignored: {},
};

const short = (where: string) => where.replace(/^src\/features\//, "").replace(/\/queries\.ts#/, "#").replace(/\.ts#/, "#");
const all = files("src").flatMap((f) => findings(f));
function found(kind: Kind): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of all.filter((x) => x.kind === kind)) out[short(f.where)] = (out[short(f.where)] ?? 0) + 1;
  return out;
}
const allowed = (kind: Kind) => Object.fromEntries(Object.entries(ALLOWED[kind]).map(([k, [n]]) => [k, n]));

describe("a read function says when it failed (AUT-399, ADR-265)", () => {
  it("control: finds each shape, and leaves a thrown error alone", () => {
    const probe = (body: string) => findings("x-queries.ts", `export async function f() { ${body} }`).map((f) => f.kind);
    expect(probe("if (r.error) { log(); return []; } return r.data;")).toEqual(["empty"]);
    expect(probe("if (error) { return { lines: [], members: [] }; } return data;")).toEqual(["empty"]);
    expect(probe("if (error) { return { count: 0, firstId: null }; } return data;")).toEqual(["empty"]);
    expect(probe("return r.error ? ([] as Row[]) : r.data;")).toEqual(["empty"]);
    expect(probe("if (error) log(); return data ?? [];")).toEqual(["continue"]);
    expect(probe("try { await g(); } catch (e) { log(e); }")).toEqual(["continue"]);
    expect(probe("if (r.error) return null; return r.data;")).toEqual(["null"]);
    expect(probe("const { data } = await db.rpc('x'); return data ?? [];")).toEqual(["ignored"]);
    expect(probe("const { data, error } = await db.rpc('x'); if (error) throw error; return data ?? [];")).toEqual([]);
    expect(probe("if (r.error) throw new Error('x'); if (!r.error) return []; return r.data;")).toEqual([]);
  });

  it.each(["empty", "continue", "null", "ignored"] as const)("%s: only the listed places, each as often as listed", (kind) => {
    expect(found(kind)).toEqual(allowed(kind));
  });

  it("every listed place has a reason", () => {
    for (const list of Object.values(ALLOWED)) for (const [where, [, reason]] of Object.entries(list)) expect(reason.length, where).toBeGreaterThan(9);
  });
});
