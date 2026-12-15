import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TIME_WINDOWS } from "../../scripts/staging-smoke-preconditions.mjs";
import { durchgangSlots, zurichDay } from "../e2e/support/durchgang-time";
import { formatAbsencePeriod } from "@/features/absence/rules";
import { isPath24AbsenceText, PATH24_MINUTES, PATH24_SLOT, PATH24_WINDOW_REFUSAL, path23Names, path24Days, path24Names } from "../staging-smoke/target";

// TEAM-2 A4/A5 (brief docs/agents/briefs/TEAM-2.md, option C): the pure parts of staging-smoke path 24 (absence →
// release → take-over inside Testteam Basel). The path itself runs only against navora-staging after a merge.

const spec = readFileSync(join(__dirname, "..", "staging-smoke", "founder-click-paths.spec.ts"), "utf8");
const body = spec.slice(spec.indexOf('test("path 24:'));
const winter = (hhmm: string) => Date.parse(`2026-12-05T${hhmm}:00+01:00`);
const summer = (hhmm: string) => Date.parse(`2026-07-01T${hhmm}:00+02:00`);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

describe("path 24 names", () => {
  it("are its own (never path 23's), letters only in the name fields, and say «Test»", () => {
    const now = winter("10:07");
    const p23 = path23Names(4711, 2, now);
    const p24 = path24Names(4711, 2, now);
    expect(p24.title).toBe("Testlauf Teamabwesenheit 471120607");
    expect(p24.first).toBe("Test");
    expect(p24.last).toMatch(/^Teamabwesenheit[a-j]+$/);
    expect(p24.last.slice("Teamabwesenheit".length)).toBe(p23.last.slice("Teamablauf".length));
    expect(p24.title).not.toBe(p23.title);
    expect(p24.last).not.toBe(p23.last);
    // Each name is no prefix of the other, so a «hasText» of one never matches the other's row.
    expect(p23.last.startsWith(p24.last) || p24.last.startsWith(p23.last)).toBe(false);
  });
});

describe("the released visit's day and slot", () => {
  it("is 30 minutes of category C at midday, filled exactly by its minutes", () => {
    expect(PATH24_SLOT).toEqual({ from: "12:00", to: "12:30" });
    expect(minutes(PATH24_SLOT.to) - minutes(PATH24_SLOT.from)).toBe(PATH24_MINUTES);
  });
  it("days are 2–12 ahead, consecutive, inside the 14 days «Offen im Team» lists from the shown day", () => {
    for (const now of [winter("02:20"), winter("20:50"), summer("12:00")]) {
      const days = path24Days(now);
      expect(days).toHaveLength(11);
      expect(days[0]).toBe(zurichDay(now, 2));
      expect(days.at(-1)).toBe(zurichDay(now, 12));
      expect(new Set(days).size).toBe(11);
    }
  });
});

describe("isPath24AbsenceText (only this path's own absences are withdrawn)", () => {
  const at = (day: string, t: string) => new Date(Date.parse(`${day}T${t}:00+01:00`)).toISOString();
  it("matches the product's own period text of a 12:00–12:30 absence, as the list shows it", () => {
    const text = `Du · ${formatAbsencePeriod(at("2026-12-09", "12:00"), at("2026-12-09", "12:30"))}Verkürzen Zurückziehen`;
    expect(text).toContain("09.12. 12:00 – ");
    expect(isPath24AbsenceText(text)).toBe(true);
  });
  it("does not match a whole day, another time, or a period over two days", () => {
    const whole = formatAbsencePeriod(at("2026-12-09", "00:00"), at("2026-12-10", "00:00"));
    expect(isPath24AbsenceText(`Du · ${whole}`)).toBe(false);
    expect(isPath24AbsenceText(`Du · ${formatAbsencePeriod(at("2026-12-09", "12:00"), at("2026-12-09", "13:00"))}`)).toBe(false);
    expect(isPath24AbsenceText(`Du · ${formatAbsencePeriod(at("2026-12-09", "11:30"), at("2026-12-09", "12:30"))}`)).toBe(false);
    expect(isPath24AbsenceText(`Du · ${formatAbsencePeriod(at("2026-12-09", "12:00"), at("2026-12-10", "12:30"))}`)).toBe(false);
  });
});

describe("path 24 day window (TEAM-1-F1 class)", () => {
  it("has its own window, ending 20 minutes before path 23's", () => {
    const w23 = TIME_WINDOWS.find((w) => w.paths.includes("path 23"))!;
    const w24 = TIME_WINDOWS.find((w) => w.paths.includes("path 24"))!;
    expect(w24.fromMinute).toBe(w23.fromMinute);
    expect(w23.toMinute - w24.toMinute).toBe(20);
  });
  it("leaves path 24 at least 60 minutes after the click paths start for paths 1–23 before durchgangSlots refuses", () => {
    const w = TIME_WINDOWS.find((x) => x.paths.includes("path 24"))!;
    const end = winter(`${String(Math.floor(w.toMinute / 60)).padStart(2, "0")}:${String(w.toMinute % 60).padStart(2, "0")}`);
    expect(durchgangSlots(end + 60 * 60_000)).not.toBeNull();
  });
});

describe("path 24 in the spec file", () => {
  const titles = [...spec.matchAll(/^test\("([^"]+)"/gm)].map((m) => m[1]);
  it("is among the last tests of the serial file, right after path 23 (TEAM-AUTOPLAN-1: path 25, TEAM-AUTOPLAN-3: path 26 follow it)", () => {
    expect(titles.at(-3)).toMatch(/^path 24: /);
    expect(titles.at(-4)).toMatch(/^path 23: /);
    expect(titles.at(-2)).toMatch(/^path 25: /);
    expect(titles.at(-1)).toMatch(/^path 26: /);
  });
  it("refuses outside its day window with the named precondition, never a skip", () => {
    // SMK-P24-BUSY: before her /field day is read, and again on the slot chosen from it.
    expect(body).toContain("if (durchgangSlots() === null) throw new Error(PATH24_WINDOW_REFUSAL);");
    expect(body).toContain("if (assessment === null) throw new Error(PATH24_WINDOW_REFUSAL);");
    expect(PATH24_WINDOW_REFUSAL).toContain("Vorbedingung fehlt: zu nahe an Mitternacht");
    expect(body).not.toMatch(/test\.skip|test\.fixme/);
  });
  it("records the absence as the care assistant herself, for exactly the visit's time, and asks no reason", () => {
    expect(body).toContain('selectOption({ label: "Ich · Testteam Basel" })');
    expect(body).toContain('getByLabel("ab Uhrzeit (optional)").fill(slot.from)');
    expect(body).toContain('getByLabel("bis Uhrzeit (optional)").fill(slot.to)');
    expect(body).toContain("no reason is asked");
  });
  it("asserts release, exactly one open entry, the one-tap take and the clean-up", () => {
    for (const s of [
      "the absent care assistant is no longer responsible",
      "she is not offered her own released visit",
      "the released visit appears exactly once in «Offen im Team»",
      "the visit is now hers",
      "this run's absence is withdrawn",
      "the case left her active list",
      "no planned visit of the run is left",
    ]) expect(body, s).toContain(s);
  });
});
