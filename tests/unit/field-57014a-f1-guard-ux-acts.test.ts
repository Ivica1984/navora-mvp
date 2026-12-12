import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FIELD_STEP_KINDS, runFieldStep } from "@/features/field/action-failure";
import { REPORT_ACT, STEP_ACT, WRITE_ACT } from "@/features/field/write-acts";
import { writeTextFor, WRITE_SECTION_HOLD_TEXT } from "@/features/field/write-guard";

// FIELD-57014a-F1-GUARD-UX run 3 (UXR-429 act names, UXR-426 variant 2 section-wide sentence). Act names are nouns per
// the founder instruction of 2026-12-10 21:15 (live session); PROPOSED, gate `uxa` (`cra` for the two safety forms).
// Written with the change (not red first): the change is a new screen text, no fault fix.

const REPORT_KINDS = ["create", "edit", "correct", "sign", "withdraw", "return", "countersign"] as const;
// The verb labels of the buttons at these sites: none of them is an act name.
const VERB_LABELS = [
  "Speichern", "Bestätigen", "Ablehnen", "Übernehmen", "Freigeben", "Zurückgeben", "Gegenzeichnen", "Beenden",
  "Zurückziehen", "Verkürzen", "Pausieren", "Fortsetzen", "Abschliessen", "Wiedereröffnen",
];
const ALL_ACTS = [...Object.values(STEP_ACT), ...Object.values(REPORT_ACT), ...Object.values(WRITE_ACT)];

describe("F1-GUARD-UX: the act table", () => {
  it("names every /field step and every report action", () => {
    for (const kind of FIELD_STEP_KINDS) expect(STEP_ACT[kind]?.trim(), kind).toBeTruthy();
    for (const kind of REPORT_KINDS) expect(REPORT_ACT[kind]?.trim(), kind).toBeTruthy();
  });

  it("every act is a capitalised noun phrase, never a verb label (no «Speichern gespeichert.»)", () => {
    for (const act of ALL_ACTS) {
      expect(act, act).toMatch(/^[A-ZÄÖÜ]/);
      expect(VERB_LABELS, act).not.toContain(act);
      expect(writeTextFor({ marker: 1, phase: "waiting" }, act)).toBe(`${act} gespeichert. Die Anzeige wird aktualisiert …`);
    }
  });
});

describe("F1-GUARD-UX: runFieldStep reports the step's act", () => {
  it("an ok step reports the tap with the act of its kind; a refusal reports nothing", async () => {
    const committed = vi.fn();
    const hooks = { setPending: () => {}, setError: () => {}, setInterrupted: () => {}, refresh: () => {}, guard: { tap: () => 7, committed } };
    await runFieldStep("observe", "k", async () => ({ ok: true }), hooks);
    expect(committed).toHaveBeenCalledWith(7, "Beobachtung");
    await runFieldStep("cancel", "k", async () => ({ ok: false, error: "nein" }), hooks);
    expect(committed).toHaveBeenCalledTimes(1);
  });
});

describe("F1-GUARD-UX: every write site names its act", () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
    });
  }

  it("no site reports an ok answer without an act any more", () => {
    const bare = files("src")
      .filter((f) => !f.endsWith(join("lib", "ui", "write-guard.tsx")))
      .filter((f) => /guard\??\.committed\(tap\)/.test(readFileSync(f, "utf8")));
    expect(bare).toEqual([]);
  });

  it("the safety alert names the category already on screen; the follow-up names «Entscheid» (gate `cra`)", () => {
    expect(readFileSync("src/components/door/SafetyAlertForm.tsx", "utf8")).toContain("guard.committed(tap, category.label)");
    expect(readFileSync("src/components/lifecycle/InterruptionFollowupForm.tsx", "utf8")).toContain(
      "guard.committed(tap, WRITE_ACT.interruptionFollowup)",
    );
    expect(WRITE_ACT.interruptionFollowup).toBe("Entscheid");
  });
});

describe("F1-GUARD-UX: section-wide lists say so (UXR-426 variant 2)", () => {
  it.each([
    "src/app/(protected)/field/cover-section.tsx",
    "src/app/(protected)/field/absence-section.tsx",
    "src/app/(protected)/team/team-client.tsx",
  ])("%s keeps one guard for its list and passes holdsSection", (file) => {
    expect(readFileSync(file, "utf8")).toContain("useWriteGuard({ holdsSection: true })");
  });

  it("the line carries the hold sentence after the act and the phase text", () => {
    expect(writeTextFor({ marker: 1, phase: "waiting" }, STEP_ACT.accept_cover, true)).toBe(
      `Übernahme gespeichert. Die Anzeige wird aktualisiert … ${WRITE_SECTION_HOLD_TEXT}`,
    );
  });
});
