// FDF1-193 (issue #2896): the run tag of tests/e2e/field-degrade-1-f1.spec.ts and the access-alert note it goes into.
// The note is recorded on the access arrangement, whose DOOR1-4 code guard (src/features/door/rules.ts `looksLikeCode`,
// private.looks_like_code in 0073) refuses four or more digits in a row. The tag must therefore never give the note four
// digits in a row, whatever the clock says; otherwise the client refuses the note and nothing is sent (a test fault, not
// a product fault).

/**
 * The tag of one seeded case: its prefix and the run's milliseconds written in base 26 with the letters a to z, so the
 * tag is unique per millisecond and holds no digit at all (base 36 gives e.g. 1766301029901 → «mjfe1159»).
 */
export function runTag(prefix: string, now: number = Date.now()): string {
  let n = Math.floor(now);
  let letters = "";
  do {
    letters = String.fromCharCode(97 + (n % 26)) + letters;
    n = Math.floor(n / 26);
  } while (n > 0);
  return `${prefix}${letters}`;
}

/** The note typed on the access alert of case `name` (case l. 193 of the spec). */
export function accessNoteText(name: string): string {
  return `Synthetisch: Schlüssel im Kasten links (FDF1 ${name}).`;
}

/** The case name `seedCase` gives a tag. */
export function caseName(tag: string): string {
  return `Testfall FDF1 ${tag}`;
}
