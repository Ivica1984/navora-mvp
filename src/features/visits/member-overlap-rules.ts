// PLAN3-16 (ADR-161; PO brief docs/agents/briefs/PLAN3.md PLAN3-16; `cra` CGR-137; `aia` 20:20 condition). Display
// rules only: whether the member a visit is given to already has a visit at that time, in any team, is decided by the
// database (`member_slot_overlap` before saving, `member_overlap` on the command result; migration 0118, pgTAP 119).
// yes/no only: the sentence names no other team, client or time. Information: it never refuses, delays or asks for a
// confirmation, and adds no reason field.

/** The server's answer: true or false; null when there is none (no member, not allowed, incomplete slot, read failed). */
export type MemberOverlapFact = boolean | null;

/** Parses the RPC result (or a command result's `member_overlap`) defensively; anything but a boolean is no answer. */
export function parseMemberOverlap(data: unknown): MemberOverlapFact {
  return typeof data === "boolean" ? data : null;
}

/** Wording `uxa` 2026-11-06 07:50 (PROPOSED; `cra` and `lca` to confirm), for herself. */
export const MEMBER_OVERLAP_SELF_TEXT = "Du hast zu dieser Zeit schon einen Einsatz, in diesem oder einem anderen Team.";

/**
 * The one `info` line under "Verantwortlich". `member.label` is `pickerMemberLabel` (PLAN3-17, without the
 * qualification suffix); `me` when she is the member. No overlap, no answer or no member: no sentence.
 */
export function memberOverlapNote(fact: MemberOverlapFact, member: { label: string; me: boolean } | null): string | null {
  if (fact !== true || !member) return null;
  if (member.me) return MEMBER_OVERLAP_SELF_TEXT;
  const label = member.label.trim();
  if (!label) return null;
  return `${label} hat zu dieser Zeit schon einen Einsatz, in diesem oder einem anderen Team.`;
}

/**
 * HD-3s-F2-F1-F1 (`uxa` UXR-302, ADR-230, migration 0192): the pre-save read can tell that the busy answer comes from the
 * window of the person's live take (pause included). The save is then always refused (member_take_window), so the
 * note states the refusal instead of the information sentence. yes/no only from the server; nothing about the take.
 */
export type MemberBusyFact = MemberOverlapFact | "take_window";

/**
 * Wording PROPOSED (`eng` after `uxa` UXR-302, `cra` CGR-292 and `uxa` UXR-319; `cra` and `uxa` confirm in the gate).
 * CGR-292: true for every take shape. The read (`member_slot_take_window`) says yes/no only, so the note cannot know
 * whether the take is split or where the slot lies; it claims no pause except as a rule for split takes. «Auftrag», not
 * «Heim-Auftrag»: a take can come from a shift or a household order (partner_requests.order_kind). UXR-319: the next step.
 * HD-TXT-F1 (`uxa` UXR-324): the order is refusal, «So wird nicht gespeichert.», the step, then the rule for split takes,
 * so at 390 px the step comes before the condition. Content of CGR-292 unchanged; wording PROPOSED (`cra` confirms).
 */
export const TAKE_WINDOW_REFUSED = "So wird nicht gespeichert.";
export const TAKE_WINDOW_NEXT_STEP = "Andere Zeit oder andere Person wählen.";
export const TAKE_WINDOW_RULE = "Bei einer geteilten Übernahme gilt auch die Pause als belegt.";
const TAKE_WINDOW_TAIL = `${TAKE_WINDOW_REFUSED} ${TAKE_WINDOW_NEXT_STEP} ${TAKE_WINDOW_RULE}`;

export const MEMBER_TAKE_WINDOW_SELF_TEXT = `Du hast zu dieser Zeit eine laufende Übernahme aus einem Auftrag. ${TAKE_WINDOW_TAIL}`;

export function memberTakeWindowText(label: string): string {
  return `${label} hat zu dieser Zeit eine laufende Übernahme aus einem Auftrag. ${TAKE_WINDOW_TAIL}`;
}

/** The pre-save line under "Verantwortlich": the refusal for a take window, else the PLAN3-16 information sentence. */
export function memberBusyNote(
  fact: MemberBusyFact,
  member: { label: string; me: boolean } | null,
): { text: string; kind: "take_window" | "overlap" } | null {
  if (fact === "take_window" && member) {
    if (member.me) return { text: MEMBER_TAKE_WINDOW_SELF_TEXT, kind: "take_window" };
    const label = member.label.trim();
    return label ? { text: memberTakeWindowText(label), kind: "take_window" } : null;
  }
  const text = memberOverlapNote(fact === "take_window" ? true : fact, member);
  return text ? { text, kind: "overlap" } : null;
}

/** Combines the two yes/no reads: a take window only counts when the overlap read said yes. */
export function combineMemberBusy(overlap: MemberOverlapFact, takeWindow: unknown): MemberBusyFact {
  if (overlap !== true) return overlap;
  return takeWindow === true ? "take_window" : true;
}

/** After the save: the server's fact is stated only when the form did not show it (VIS2-5 pattern). */
export function memberOverlapAfterSave(shown: boolean, server: MemberOverlapFact): boolean {
  return !shown && server === true;
}
