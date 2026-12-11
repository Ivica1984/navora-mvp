import { describe, expect, it } from "vitest";
import { durchgangSlots } from "../e2e/support/durchgang-time";
import { path23DelegatedSlot } from "../staging-smoke/target";

// SMK-P23 probe (b), red reproduction (PO decision 2026-12-11 06:39 on #2468; unmerged probe branch, no fix here).
// Staging smoke 48692082748 on 3f6d5c3b, path 23 «plan assessment»: no `care_visits` row, no audit row, no
// `command.failed` app log line, guard message «weder gespeicherter Zustand noch Hinweiszeile». The logged «HTTP 200 nach
// 361 ms» is not shown to be `plan_visit` (eng 08:31: clickAndSettle takes any same-origin POST), so it is not used here.
// Facts read on navora-staging (read only, 2026-12-11 ~09:15 Zurich): at 03:36:41 Zurich the Basel demo nurse held a
// live take (`order_takes.released_at` null, order `client_confirmed`) of a 10-minute shift 03:41–03:51 Zurich, ordered
// 03:11:28 and taken 03:11:49 — path 3 of the same run (`smokePath3SlotSearch`: today, ≥ 20 min ahead, the take stays
// live after the signed shift). Path 23 started at about 03:35 (its first write 03:36:07) and plans the assessment with
// «Verantwortlich» = herself; `public.plan_visit` refuses a visit inside the window of her live take
// (`member_take_window`, HD-3s-F2-F1, CGR-289 (c)) — correct product behaviour. `private.member_take_window` run read only
// on staging returns that take for 03:45–04:30 and 03:40–04:25. So even a tap that reached the server was refused: the
// smoke collides with itself, whatever the instrument logged.
// This test is red while path 23 picks its slots without reading her live takes.

const zurich = (hhmm: string) => Date.parse(`2026-12-11T${hhmm}:00+01:00`); // CET on 2026-12-11
const minute = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const overlaps = (a: { from: string; to: string }, b: { from: string; to: string }) =>
  minute(a.from) < minute(b.to) && minute(b.from) < minute(a.to);

// The live take of the Basel nurse at the moment of the refusal (staging, recorded above).
const PATH3_TAKE = { from: "03:41", to: "03:51" };

describe("SMK-P23 (b): path 23 plans into the window of the nurse's live path-3 take (red)", () => {
  for (const start of ["03:30", "03:34", "03:35", "03:36"]) {
    it(`a path-23 start at ${start} Zurich: assessment, delegated visit and care visit are free of her live take`, () => {
      const slots = durchgangSlots(zurich(start));
      expect(slots, "inside the path-23 window").not.toBeNull();
      const delegated = path23DelegatedSlot(slots!);
      expect(overlaps(slots!.assessment, PATH3_TAKE), `assessment ${slots!.assessment.from}–${slots!.assessment.to}`).toBe(false);
      if (delegated) expect(overlaps(delegated, PATH3_TAKE)).toBe(false);
      expect(overlaps(slots!.care, PATH3_TAKE), `care ${slots!.care.from}–${slots!.care.to}`).toBe(false);
    });
  }
});
