import { describe, expect, it } from "vitest";
import { farSlotCandidates, nearSlotCandidates, ops1DayMonth, TEAM2_VISIT_MINUTES } from "../e2e/support/team2-slots";

// TEAM-2 (brief docs/agents/briefs/TEAM-2.md, A1–A2): the e2e chain's candidate slots. Instants are UTC; Zurich is
// UTC+1 in winter and UTC+2 in summer.
const at = (iso: string) => Date.parse(iso);
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

describe("TEAM-2 slots", () => {
  it("far candidates: 8 to 12 Zurich days ahead, 09:00–09:30", () => {
    const c = farSlotCandidates(at("2026-12-05T08:10:00Z")); // 09:10 Zurich
    expect(c.map((s) => s.day)).toEqual(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]);
    for (const s of c) expect([s.from, s.to]).toEqual(["09:00", "09:30"]);
  });

  it("near candidates start on a quarter hour at least 2 h ahead, hourly, each within 24 h, 30 minutes long", () => {
    const now = at("2026-12-05T08:10:00Z"); // 09:10 Zurich
    const c = nearSlotCandidates(now);
    expect(c[0]).toEqual({ day: "2026-12-05", from: "11:15", to: "11:45" });
    expect(c).toHaveLength(10);
    for (const s of c) {
      expect(minutes(s.to) - minutes(s.from)).toBe(TEAM2_VISIT_MINUTES);
      expect(minutes(s.from) % 15).toBe(0);
      const startMs = Date.parse(`${s.day}T${s.from}:00+01:00`);
      expect(startMs - now).toBeGreaterThanOrEqual(2 * 3_600_000);
      expect(startMs - now).toBeLessThan(24 * 3_600_000);
    }
  });

  it("near candidates roll over Zurich midnight and never cross it", () => {
    const c = nearSlotCandidates(at("2026-12-05T21:05:00Z")); // 22:05 Zurich → first start 00:15 next day
    expect(c[0]).toEqual({ day: "2026-12-06", from: "00:15", to: "00:45" });
    const late = nearSlotCandidates(at("2026-12-05T20:35:00Z")); // 21:35 Zurich → 23:45 would cross midnight
    expect(late.some((s) => s.from === "23:45")).toBe(false);
    expect(late[0]).toEqual({ day: "2026-12-06", from: "00:45", to: "01:15" });
    for (const s of late) expect(minutes(s.to)).toBeGreaterThan(minutes(s.from));
  });

  it("uses the Zurich day in summer time too", () => {
    const c = nearSlotCandidates(at("2026-07-01T21:50:00Z")); // 23:50 Zurich (UTC+2)
    expect(c[0]).toEqual({ day: "2026-07-02", from: "02:00", to: "02:30" });
  });

  it("writes the day as OPS1 does (DD.MM.)", () => {
    expect(ops1DayMonth("2026-12-05")).toBe("05.12.");
  });
});
