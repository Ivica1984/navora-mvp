// HEIM-DP-R R4 HD-TXT-F4 (brief docs/agents/briefs/HEIM-DP-R.md R4): the named text and check findings of HD-3b/HD-3c.
// One describe per finding; the source of each is named in the PR. Fixed texts and checkable rules only; no AI.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { heldByTakeLine } from "@/features/planning/day-plan-labels";
import { pickHeld } from "@/app/(protected)/team/tagesplan/held-by-take";
import { GRADE_UNCHECKED_TEXT, gradeDeltaText, handChangeParts, refusedRowReason } from "@/features/home-plan/proposal";
import { GRADE_UNCHECKED, messageText, parseGradeDelta, periodTitle, supersededOtherText, withGradeUnchecked } from "@/features/home-plan/rules";

const read = (p: string) => readFileSync(p, "utf8");
const d0 = { kept: 3, changed: 1, removed: 0, added: 0, refused_unchanged: 0, refused_hand: 0 };

describe("UXR-361: the plural take line has a singular subject for «ihn»", () => {
  it("two sentences; the singular stays", () => {
    expect(heldByTakeLine(2)).toBe("2 Einsätze gehören je zu einer laufenden Übernahme. Jeder bleibt bei der Person, die ihn übernommen hat.");
    expect(heldByTakeLine(1)).toBe("1 Einsatz gehört zu einer laufenden Übernahme und bleibt bei der übernehmenden Person.");
  });
});

describe("CGR-312: after a refusal the take line counts the ASKED day and names it", () => {
  it("the line names the asked day when it is not the day of the page", () => {
    expect(heldByTakeLine(2, "2026-12-07")).toBe("Am 07.12.2026: 2 Einsätze gehören je zu einer laufenden Übernahme. Jeder bleibt bei der Person, die ihn übernommen hat.");
    expect(heldByTakeLine(2, null)).toBe(heldByTakeLine(2));
    expect(heldByTakeLine(0, "2026-12-07")).toBeNull();
  });
  it("page on day X, request for day Y refused: the count stays on X's page and carries Y", () => {
    const h = { teamId: "t", day: "2026-12-05", asked: "2026-12-07", count: 2 };
    expect(pickHeld(h, "t", "2026-12-05")).toEqual({ count: 2, otherDay: "2026-12-07" });
    expect(pickHeld({ ...h, asked: "2026-12-05" }, "t", "2026-12-05")).toEqual({ count: 2, otherDay: null });
    expect(pickHeld(h, "other-team", "2026-12-05")).toEqual({ count: 0, otherDay: null });
    expect(pickHeld(h, "t", "2026-12-07")).toEqual({ count: 0, otherDay: null });
  });
  it("the form stores the asked day with every count", () => {
    const client = read("src/app/(protected)/team/tagesplan/day-plan-client.tsx");
    expect(client).toMatch(/held\.set\(\{ teamId, day: result\.ok \? day : date, asked: day, count: result\.heldByTake \}\)/);
    expect(client).toMatch(/heldByTakeLine\(held\.count, held\.otherDay\)/);
  });
});

describe("CGR-317: an external order (prepared or sent) never reads or counts as covered", () => {
  const two = { ...d0, refused_unchanged: 1, refused_hand: 1 };
  it("[\"cell_has_order\"] → no «gedeckt» in the summary or the row, and the row counts as open", () => {
    const one = handChangeParts({ ...d0, refused_hand: 1 }, ["cell_has_order"]).refused;
    expect(one).toBe("1 Zeile vom System abgelehnt (bleibt offen).");
    expect(one).not.toMatch(/gedeckt/i);
    expect(refusedRowReason("cell_has_order")).not.toMatch(/gedeckt/i);
  });
  it("[\"cell_full\",\"cell_has_order\"] → the order row is not in a covered count", () => {
    const line = handChangeParts(two, ["cell_full", "cell_has_order"]).refused;
    expect(line).toBe("2 Zeilen vom System abgelehnt, davon 1 offen.");
    expect(line).not.toMatch(/gedeckt|besetzt/i);
  });
  it("the summary never says «gedeckt» for any reason mix (cell_full reads «schon besetzt»)", () => {
    const reasons = ["cell_full", "cell_has_order", "planning_rule", "not_found"];
    for (const a of reasons) for (const b of reasons) expect(handChangeParts(two, [a, b]).refused).not.toMatch(/gedeckt/i);
    for (const r of reasons) expect(refusedRowReason(r)).not.toMatch(/gedeckt/i);
  });
});

describe("CGR-313: «offen» only for refusals that leave the place open", () => {
  const two = { ...d0, refused_unchanged: 1, refused_hand: 1 };
  it("with the reasons known", () => {
    expect(handChangeParts(two, ["planning_rule", "rest_too_short"]).refused).toBe("2 Zeilen vom System abgelehnt (bleiben offen).");
    expect(handChangeParts(two, ["cell_full", "cell_full"]).refused).toBe("2 Zeilen vom System abgelehnt (Plätze sind schon besetzt).");
    expect(handChangeParts({ ...d0, refused_hand: 1 }, ["cell_full"]).refused).toBe("1 Zeile vom System abgelehnt (Platz ist schon besetzt).");
    expect(handChangeParts(two, ["cell_full", "planning_rule"]).refused).toBe("2 Zeilen vom System abgelehnt, davon 1 offen.");
  });
  it("without the reasons (or a count that does not match) the former, over-reporting wording stays", () => {
    expect(handChangeParts(two).refused).toBe("2 Zeilen vom System abgelehnt (bleiben offen).");
    expect(handChangeParts(two, ["cell_full"]).refused).toBe("2 Zeilen vom System abgelehnt (bleiben offen).");
  });
  it("each refused row names its reason", () => {
    expect(refusedRowReason("cell_full")).toBe("schon besetzt");
    expect(refusedRowReason("cell_has_order")).toBe("externer Auftrag vorbereitet oder versandt, siehe Woche");
    for (const r of ["planning_rule", "pensum_missing", "not_found", "no_staffing_rule", "anything"]) expect(refusedRowReason(r)).toBe("bleibt offen");
    const page = read("src/app/(protected)/heim/page.tsx");
    expect(page).toMatch(/\{refusedRowReason\(r\.reason\)\}/);
    expect(page).toMatch(/handChangeParts\(hand, refusals \? refusals\.map\(\(r\) => r\.reason\) : null\)/);
  });
});

describe("CGR-314 (1), AUT-291: a grade count that could not be made says so", () => {
  it("the command marks «nicht geprüft» when the input is not readable", () => {
    expect(withGradeUnchecked("/heim?ansicht=woche")).toBe(`/heim?ansicht=woche&stufe=${GRADE_UNCHECKED}`);
    expect(parseGradeDelta(GRADE_UNCHECKED)).toBeNull();  // never read as a count
    expect(GRADE_UNCHECKED_TEXT).toBe("Stufe nach Ihren Änderungen nicht geprüft.");
    const commands = read("src/features/home-plan/commands.ts");
    expect(commands).toMatch(/target = input\s*\?\s*withGradeDelta\([\s\S]*?:\s*withGradeUnchecked\(target\);/);
  });
  it("the page shows the neutral line only for «ungeprueft»", () => {
    const page = read("src/app/(protected)/heim/page.tsx");
    expect(page).toMatch(/const gradeUnchecked = one\(sp\.stufe\) === GRADE_UNCHECKED;/);
    expect(page).toMatch(/data-testid="heim-grade-unchecked"/);
  });
});

describe("UXR-365, UXR-366: the grade line", () => {
  it("qualifier first, then the list, then the step", () => {
    expect(gradeDeltaText({ early: 1, night: 2 })).toBe(
      "Nach Ihren Änderungen sind mehr Plätze ohne verlangte Stufe als im Vorschlag: Früh 1, Nacht 2. Die Dienste sind in der Woche markiert.");
    expect(gradeDeltaText({})).toBeNull();
  });
  it("the step is true: a cell with a missing grade shows «… fehlt» in the week (cellStatusText)", () => {
    expect(read("src/features/home-plan/rules.ts")).toMatch(/parts\.push\(`\$\{lack\} \$\{gradeLabel\(cell\.required_grade\)\} fehlt`\)/);
  });
  it("the two amber lines come before the neutral count", () => {
    const page = read("src/app/(protected)/heim/page.tsx");
    const refused = page.indexOf('data-testid="heim-hand-refused"');
    const grade = page.indexOf('data-testid="heim-grade-delta"');
    const hand = page.indexOf('data-testid="heim-hand-changes"');
    expect(refused).toBeGreaterThan(0);
    expect(grade).toBeGreaterThan(refused);
    expect(hand).toBeGreaterThan(grade);
  });
});

describe("UXR-367, UXR-368: a newer proposal of another period is named", () => {
  it("period titles", () => {
    expect(periodTitle("woche", "2026-12-07", "2026-12-01")).toBe("KW 50");
    expect(periodTitle("woche", "2031-06-02", "2026-12-01")).toBe("KW 23/2031");
    expect(periodTitle("monat", "2026-12-01", "2026-12-01")).toBe("Dezember 2026");
  });
  it("a refused take-over onto a newest proposal of another period names it, without «hier noch einmal»", () => {
    const t = messageText("proposal_superseded_other", { applied: 0, refused: 0, periodTitle: "KW 50" });
    expect(t).toEqual({ kind: "error", text: supersededOtherText("KW 50") });
    expect(t!.text).toContain("Der neueste Vorschlag gilt für KW 50. Ihre Änderungen wurden nicht gespeichert.");
    expect(t!.text).not.toContain("hier noch einmal");
    // Without a title: the same-period text (never an empty name).
    expect(messageText("proposal_superseded_other")?.text).toBe(messageText("proposal_superseded")?.text);
  });
  it("the command picks the other-period code only when both periods are known and differ", () => {
    const commands = read("src/features/home-plan/commands.ts");
    expect(commands).toMatch(/refusedPeriod !== null && period !== null && refusedPeriod !== period \? "proposal_superseded_other" : "proposal_superseded"/);
  });
  it("the replaced view names the newer period in its text and its link", () => {
    const page = read("src/app/(protected)/heim/page.tsx");
    expect(page).toMatch(/Der neuere Vorschlag gilt für \$\{periodTitle\(newerPeriod, newer\.from, zurichToday\(\)\)\}/);
    expect(page).toMatch(/Neuesten Vorschlag öffnen \(\{periodTitle\(newerPeriod, newer\.from, zurichToday\(\)\)\}\)/);
  });
});

describe("cra nit on #2017: «outside_proposal» is true for a week and a month", () => {
  it("no «Woche» in the text", () => {
    const t = messageText("outside_proposal")?.text ?? "";
    expect(t).toBe("Eine Änderung lag ausserhalb des Zeitraums des Vorschlags. Es wurde nichts übernommen.");
    expect(t).not.toMatch(/Woche/);
  });
});
