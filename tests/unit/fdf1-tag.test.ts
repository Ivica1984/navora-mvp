import { describe, expect, it } from "vitest";
import { looksLikeCode } from "@/features/door/rules";
import { accessNoteText, caseName, runTag } from "../e2e/support/fdf1-tag";

// FDF1-193 (issue #2896): the access-alert note of field-degrade-1-f1.spec.ts:193 embeds the case name and with it the
// run tag. A tag with four digits in a row makes the DOOR1-4 code guard refuse the note, so the case's final
// `expect.poll(stored).toBe("1")` reads "0" (red e2e job 156768924643, run 50799270228, on 9f606786).

const PREFIXES = ["E", "N", "A", "F", "S", "D", "H"];

describe("FDF1-193: the run tag never makes the access note look like a code", () => {
  it("a clock value whose base-36 form has four digits in a row (1766301029901 is «mjfe1159»)", () => {
    const note = accessNoteText(caseName(runTag("A", 1766301029901)));
    expect(looksLikeCode(note), note).toBe(false);
  });

  it("over a sweep of clock values and every prefix of the spec", () => {
    const start = 1766300000000;
    for (let t = start; t < start + 5_000_000; t += 997) {
      for (const p of PREFIXES) {
        const note = accessNoteText(caseName(runTag(p, t)));
        if (looksLikeCode(note)) expect.fail(`${note} looks like a code`);
      }
    }
  });

  it("stays unique per millisecond and holds letters only", () => {
    const tags = new Set<string>();
    for (let t = 1766300000000; t < 1766300000000 + 10_000; t += 1) tags.add(runTag("A", t));
    expect(tags.size).toBe(10_000);
    expect(runTag("A", 1766301029901)).toMatch(/^A[a-z]+$/);
  });
});
