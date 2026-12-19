// HEIM-DP-R R3 (UXR-369, brief docs/agents/briefs/HEIM-DP-R.md R3): the texts after saving or confirming a minimum
// staffing say what the code does: the rule counts at once on every day shown (also on days already planned), and
// shifts already taken over stay as they are. The behaviour itself is proven on the database by pgTAP 202
// (institution_plan reads the changed rule at once; no assignment is touched). A confirmed wish acts only in the
// proposal and is shown in the replacement search, so its text keeps «ab dem nächsten Vorschlag».
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { messageText } from "@/features/home-plan/rules";

const RULE_CODES = ["rule_lowered", "note_confirmed", "note_lowered"] as const;

describe("R3: rule texts match the behaviour", () => {
  it("the three staffing texts are fixed (wording proposed by eng, confirmed by cra and uxa)", () => {
    expect(messageText("rule_lowered")).toEqual({ kind: "ok", text:
      "Vorgabe gespeichert. Die Mindestbesetzung ist gesenkt und gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind." });
    expect(messageText("note_lowered")).toEqual({ kind: "ok", text:
      "Bestätigt. Die Mindestbesetzung ist gesenkt und gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind." });
    expect(messageText("note_confirmed")).toEqual({ kind: "ok", text:
      "Bestätigt. Die Mindestbesetzung gilt ab sofort an jedem Tag, auch an schon geplanten Tagen. Bereits eingeteilte Dienste bleiben, wie sie sind; bitte offene Plätze im Plan prüfen." });
  });

  it("no staffing text promises an effect only from the next proposal (the plan reads the rule live)", () => {
    for (const c of RULE_CODES) {
      const t = messageText(c)!.text;
      expect(t, c).not.toMatch(/nächsten Vorschlag/);
      expect(t, c).toMatch(/ab sofort an jedem Tag/);
      expect(t, c).toMatch(/Bereits eingeteilte Dienste bleiben/);
    }
  });

  it("the plan reads the rule without a date (the source of «ab sofort an jedem Tag»)", () => {
    const plan = readFileSync("supabase/schema/functions/public.institution_plan.sql", "utf8");
    expect(plan).toMatch(/left join public\.institution_staffing_rules r/);
    expect(plan).not.toMatch(/institution_staffing_rules r[^;]*work_date/);
  });

  it("a confirmed wish has its own text: it acts in the proposal and the replacement search, not in the plan cells", () => {
    expect(messageText("note_wish_confirmed")).toEqual({ kind: "ok", text:
      "Bestätigt. Der Wunsch wird ab dem nächsten Vorschlag beachtet und bei der Ersatzsuche angezeigt. Bereits eingeteilte Dienste bleiben, wie sie sind." });
    const commands = readFileSync("src/features/home-plan/commands.ts", "utf8");
    const wish = commands.slice(commands.indexOf("export async function confirmRuleNoteWish"));
    expect(wish.slice(0, wish.indexOf("\n}\n"))).toContain('"note_wish_confirmed"');
    const plan = readFileSync("supabase/schema/functions/public.institution_plan.sql", "utf8");
    // The plan hands the wishes to the draft only (it never changes a cell's status with them).
    expect(plan).toMatch(/the draft uses them as an order only/);
  });
});
