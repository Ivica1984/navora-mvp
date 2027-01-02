"use server";

// HD-1 / HD-2: the home's plan commands. Every one is a database function that checks the role in this home again,
// locks the person and refuses an absent, double-booked or overlapping assignment. The form returns to the same view
// with a message code (no client script needed; works on a phone).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { errorFields, logEvent } from "@/lib/log";
import { applyOutcome, draftInputFromPlan, draftPeriodRange, periodOf } from "./draft-screen";
import { appliedRows, computeProposal, diffCounts, editedRows, gradeDelta, parseStoredProposal, proposedCode, recordArgs } from "./proposal";
import { getDraftPlan, newApplyId } from "./queries";
import { replacementOutcome } from "./replace";
import {
  expectedLimits, expectedMonthTarget, expectedShiftClass, expectedStaffPlanning, expectedThreshold, parseWhole, readLimitsForm,
  readMonthTargetForm, readShiftClassForm, readStaffPlanningForm, readThresholdForm,
} from "./planning-inputs";
import { parseShownRule, withLowerRequest, withRuleLowerRequest } from "./rule-notes";
import { validateSplitShift } from "./split";
import { ABSENCE_KINDS, HOME_PLAN_PATH, STATION_ROLES, isPlanningRule, parseRules, safeReturnPath, sameOrderChoice, carriesApplyRun, withAffected, withApplyRun, withDraftCounts, withGradeDelta, withGradeUnchecked, withHandChanges, withMessage, withProposal, withWarning, withoutProposal } from "./rules";

const uuid = z.uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^\d{2}:\d{2}$/);
const grade = z.enum(["ags_eba", "fage_efz", "nurse_hf_fh"]);

type Result = { result?: string; problems?: string[]; lowered?: boolean };

// HD-PEN-HAND-F1-F1 (CGR-293 (b), AUT-251): the three forms the warning box links to (Pensum, Monatssoll, Wochensoll)
// keep a pending hand assignment (`warnung`) after every result, so a refused value never drops it silently.
const KEEP = { keepWarning: true } as const;

async function run(op: string, args: Record<string, unknown>, done: string, back: string, opts?: { keepWarning?: boolean }): Promise<never> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc(op as never, args as never);
  let code = done;
  if (error) {
    logEvent("warn", "command.failed", { op, ...errorFields(error) });
    code = "failed";
  } else {
    const r = (data ?? {}) as Result;
    if (r.result === "rejected") code = "rejected";
    else if (r.result !== "ok") code = r.problems?.[0] ?? "failed";
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(withMessage(back, code, opts));
}

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};

const raw = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : null;
};

function parse<T>(schema: z.ZodType<T>, value: unknown, back: string, opts?: { keepWarning?: boolean }): T {
  const p = schema.safeParse(value);
  if (!p.success) redirect(withMessage(back, "input_not_valid", opts));
  return p.data;
}

export async function assignStaff(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, station: uuid, shift: uuid, date, staff: uuid }), {
    institution: str(form, "institution"), station: str(form, "station"), shift: str(form, "shift"),
    date: str(form, "date"), staff: str(form, "staff"),
  }, back);
  // HD-3a Q3 (FE-123): the confirmed planning rules, only from the confirmation form (known words only). The database
  // reads the rules again under its locks and saves only when every current rule is confirmed.
  const confirm = parseRules(str(form, "confirm"));
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("institution_assign_staff", {
    p_institution_id: v.institution, p_station_id: v.station, p_shift_type_id: v.shift, p_work_date: v.date, p_staff_id: v.staff,
    ...(confirm.length > 0 ? { p_confirm_rules: confirm } : {}),
  });
  let code = confirm.length > 0 ? "assigned_with_warning" : "assigned";
  let target = back;
  if (error) {
    logEvent("warn", "command.failed", { op: "institution_assign_staff", ...errorFields(error) });
    code = "failed";
  } else {
    const r = (data ?? {}) as Result & { rules?: unknown };
    if (r.result === "warning") {
      const rules = Array.isArray(r.rules) ? r.rules.filter(isPlanningRule) : [];
      code = "rule_warning";
      target = withWarning(back, { staff: v.staff, station: v.station, shift: v.shift, date: v.date, rules });
    } else if (r.result === "rejected") code = "rejected";
    else if (r.result !== "ok") code = r.problems?.[0] ?? "failed";
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(withMessage(target, code));
}

export async function unassignStaff(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const id = parse(uuid, str(form, "assignment"), back);
  await run("institution_unassign_staff", { p_assignment_id: id }, "unassigned", back);
}

export async function recordAbsence(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, staff: uuid, from: date, to: date, kind: z.enum(ABSENCE_KINDS) }), {
    institution: str(form, "institution"), staff: str(form, "staff"), from: str(form, "from"), to: str(form, "to") ?? str(form, "from"),
    kind: str(form, "kind") ?? "absent",
  }, back);
  await run("institution_record_absence", {
    p_institution_id: v.institution, p_staff_id: v.staff, p_starts_on: v.from, p_ends_on: v.to, p_kind: v.kind,
  }, "absence", back);
}

export async function removeAbsence(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const id = parse(uuid, str(form, "absence"), back);
  await run("institution_remove_absence", { p_absence_id: id }, "absence_removed", back);
}

// HD-3d-0: «Ersatz einteilen». The database checks everything again under its locks (person, shift type, home, plan
// cell, absence) and writes the replacement and the release of the absent person's shift in one transaction; a rule
// that appeared since the options were shown, a removed absence or a second click answer with a message, never with a
// second row. The answer returns to the week of the shift.
export async function applyReplacement(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const list = (k: string) => (str(form, k) ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const v = parse(z.object({
    assignment: uuid, staff: uuid, absences: z.array(uuid).min(1).max(10),
    confirm: z.array(z.enum(["consecutive", "pensum_full", "month_target_full"])).max(3),
    from: uuid.nullable(), refill: uuid.nullable(),
    position: z.number().int().min(1).max(3).nullable(), shown: z.number().int().min(1).max(3).nullable(),
  }), {
    assignment: str(form, "assignment"), staff: str(form, "staff"), absences: list("absences"), confirm: list("confirm"),
    from: str(form, "from"), refill: str(form, "refill"),
    position: str(form, "position") ? Number(str(form, "position")) : null, shown: str(form, "shown") ? Number(str(form, "shown")) : null,
  }, back);
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("institution_apply_replacement", {
    p_assignment_id: v.assignment, p_staff_id: v.staff, p_absence_ids: v.absences,
    ...(v.confirm.length > 0 ? { p_confirm_rules: v.confirm } : {}),
    ...(v.from ? { p_move_from: v.from } : {}), ...(v.refill ? { p_refill_staff_id: v.refill } : {}),
    ...(v.position ? { p_option_position: v.position } : {}), ...(v.shown ? { p_options_shown: v.shown } : {}),
  });
  let code: string;
  if (error) {
    logEvent("warn", "command.failed", { op: "institution_apply_replacement", ...errorFields(error) });
    code = "failed";
  } else code = replacementOutcome(data);
  revalidatePath(HOME_PLAN_PATH);
  redirect(withMessage(back, code));
}

export async function addStaff(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, name: z.string().min(2).max(80), grade, station: uuid.nullable() }), {
    institution: str(form, "institution"), name: str(form, "name"), grade: str(form, "grade"), station: str(form, "station"),
  }, back);
  await run("institution_add_staff", {
    p_institution_id: v.institution, p_display_name: v.name, p_grade: v.grade, p_home_station_id: v.station,
  }, "staff_added", back);
}

export async function setStaffActive(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ staff: uuid, active: z.enum(["true", "false"]) }), {
    staff: str(form, "staff"), active: str(form, "active"),
  }, back);
  await run("institution_set_staff_active", { p_staff_id: v.staff, p_active: v.active === "true" }, "staff_changed", back);
}

export async function addStation(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, name: z.string().min(1).max(60) }), {
    institution: str(form, "institution"), name: str(form, "name"),
  }, back);
  await run("institution_add_station", { p_institution_id: v.institution, p_name: v.name }, "station_added", back);
}

export async function setShiftType(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, code: z.string().min(1).max(12), label: z.string().min(1).max(40), starts: time, ends: time }), {
    institution: str(form, "institution"), code: str(form, "code"), label: str(form, "label"), starts: str(form, "starts"), ends: str(form, "ends"),
  }, back);
  await run("institution_set_shift_type", {
    p_institution_id: v.institution, p_code: v.code, p_label: v.label, p_starts_at: v.starts, p_ends_at: v.ends,
  }, "shift_saved", back);
}

/**
 * HD-3s: a shift type with two blocks. The screen checks V1-V5 first (the same codes as the database, which checks
 * again under the row lock); a time that is not HH:MM is `time_format`, never coerced.
 */
export async function setSplitShiftType(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, code: z.string().min(1).max(12), label: z.string().min(1).max(40) }), {
    institution: str(form, "institution"), code: str(form, "code"), label: str(form, "label"),
  }, back);
  const times = {
    block1: { starts_at: raw(form, "b1_starts")?.trim() ?? "", ends_at: raw(form, "b1_ends")?.trim() ?? "" },
    block2: { starts_at: raw(form, "b2_starts")?.trim() ?? "", ends_at: raw(form, "b2_ends")?.trim() ?? "" },
  };
  const shape = validateSplitShift(times);
  if (!shape.ok) redirect(withMessage(back, shape.reason));
  await run("institution_set_split_shift_type", {
    p_institution_id: v.institution, p_code: v.code, p_label: v.label,
    p_block1_starts_at: times.block1.starts_at, p_block1_ends_at: times.block1.ends_at,
    p_block2_starts_at: times.block2.starts_at, p_block2_ends_at: times.block2.ends_at,
  }, "split_saved", back);
}

/** HD-3s S5: «Arbeitstage pro Woche» (1-7, checked by the database); the daily target hint only. */
export async function setWorkDaysPerWeek(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const institution = parse(uuid, str(form, "institution"), back);
  const days = parseWhole(raw(form, "work_days"));
  if (days === null) redirect(withMessage(back, "work_days_not_whole"));
  await run("institution_set_work_days_per_week", { p_institution_id: institution, p_work_days_per_week: days }, "work_days_saved", back);
}

export async function setStaffingRule(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({
    institution: uuid, station: uuid, shift: uuid,
    total: z.coerce.number().int().min(0).max(50),
    grade: grade.nullable(),
    gradeCount: z.coerce.number().int().min(0).max(50),
  }), {
    institution: str(form, "institution"), station: str(form, "station"), shift: str(form, "shift"),
    total: str(form, "total"), grade: str(form, "grade"), gradeCount: str(form, "gradeCount") ?? "0",
  }, back);
  // HD-3c-0-S1 (CGR-309, CGR-308 (b)): the form sends the value it showed and, only from the «bisher → neu» box, the
  // confirmation. The database answers would_lower or stale for a lowering and writes nothing; it stays the judge.
  const shown = parseShownRule(str(form, "prev"));
  if (!shown.ok) redirect(withMessage(back, "input_not_valid"));
  const confirmLower = str(form, "confirmLower") === "1";
  const required = { total: v.total, grade: v.gradeCount > 0 ? v.grade : null, count: v.grade ? v.gradeCount : 0 };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("institution_set_staffing_rule", {
    p_institution_id: v.institution, p_station_id: v.station, p_shift_type_id: v.shift, p_required_total: required.total,
    p_required_grade: required.grade, p_required_grade_count: required.count,
    p_confirm_lower: confirmLower, p_expected_previous: shown.value,
  } as never);
  let target: string;
  if (error) {
    logEvent("warn", "command.failed", { op: "institution_set_staffing_rule", ...errorFields(error) });
    target = withMessage(back, "failed");
  } else {
    const r = (data ?? {}) as Result;
    if (r.result === "would_lower" || r.result === "stale") {
      target = `${withRuleLowerRequest(back, { station: v.station, shift: v.shift, ...required }, r.result === "stale" ? "rule_lower_stale" : "rule_would_lower")}#heim-rule-lower`;
    } else if (r.result === "ok") {
      target = withMessage(back, r.lowered === true ? "rule_lowered" : "rule_saved");
    } else {
      target = withMessage(back, r.result === "rejected" ? "rejected" : (r.problems?.[0] ?? "failed"));
    }
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(target);
}

export async function loadExample(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, week: date }), { institution: str(form, "institution"), week: str(form, "week") }, back);
  await run("institution_load_example", { p_institution_id: v.institution, p_week_start: v.week }, "example", back);
}

// --- HD-2: gap → external order (migration 0162). The order itself is made by confirm_client_order in the database
// (no second order path); these actions only pass the home's choices and return to the plan with a message code.
type GapResult = Result & { gap_order_id?: string; order_id?: string; prefill?: { activity_tags?: string[] } };

async function rpc(op: string, args: Record<string, unknown>): Promise<GapResult | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc(op as never, args as never);
  if (error) {
    logEvent("warn", "command.failed", { op, ...errorFields(error) });
    return null;
  }
  return (data ?? {}) as GapResult;
}

function codeOf(r: GapResult | null, done: string): string {
  if (!r) return "failed";
  if (r.result === "ok") return done;
  if (r.result === "rejected") return "rejected";
  if (r.result === "already_sent" || r.result === "duplicate") return "duplicate";
  return r.problems?.[0] ?? "failed";
}

function reviewPath(back: string, gapOrderId: string, date: string, extra: Record<string, string> = {}): string {
  const url = new URL(back, "http://x");
  url.searchParams.set("ansicht", "auftrag");
  url.searchParams.set("datum", date);
  url.searchParams.set("entwurf", gapOrderId);
  for (const [k, v] of Object.entries(extra)) if (v) url.searchParams.set(k, v);
  return safeReturnPath(`${url.pathname}${url.search}`);
}

export async function prepareGapOrder(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, station: uuid, shift: uuid, date }), {
    institution: str(form, "institution"), station: str(form, "station"), shift: str(form, "shift"), date: str(form, "date"),
  }, back);
  const r = await rpc("institution_prepare_gap_order", {
    p_institution_id: v.institution, p_station_id: v.station, p_shift_type_id: v.shift, p_work_date: v.date,
  });
  revalidatePath(HOME_PLAN_PATH);
  if (r?.result === "ok" && r.gap_order_id) {
    redirect(withMessage(reviewPath(back, r.gap_order_id, v.date, { tags: (r.prefill?.activity_tags ?? []).join(",") }), "order_prepared"));
  }
  redirect(withMessage(back, codeOf(r, "order_prepared")));
}

const tagSchema = z.array(z.string().regex(/^[A-Z][A-Z0-9]{0,5}$/)).max(30);

const tagsOf = (form: FormData, k: string) => form.getAll(k).filter((t): t is string => typeof t === "string");

// UXR-269: «Prüfen» and «Senden» are two buttons of one form, so both read the boxes exactly as they are shown.
// «Prüfen» only returns to the review screen with the shown values (the page runs the preview, writes nothing).
export async function checkGapOrder(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({
    gap: uuid, date, postcode: z.string().regex(/^\d{4}$/).nullable(), grade: grade.nullable(), tags: tagSchema, req: tagSchema,
  }), {
    gap: str(form, "gap"), date: str(form, "date"), postcode: str(form, "postcode"), grade: str(form, "grade"),
    tags: tagsOf(form, "tag"), req: tagsOf(form, "req"),
  }, back);
  redirect(reviewPath(back, v.gap, v.date, {
    tags: v.tags.join(","), req: v.req.join(","), postcode: v.postcode ?? "", grade: v.grade ?? "", geprueft: "1",
  }));
}

export async function sendGapOrder(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({
    gap: uuid, date, postcode: z.string().regex(/^\d{4}$/).nullable(), grade: grade.nullable(), tags: tagSchema, req: tagSchema,
    key: uuid,
    checkedPostcode: z.string().regex(/^\d{4}$/).nullable(), checkedGrade: grade.nullable(), checkedTags: tagSchema,
  }), {
    gap: str(form, "gap"), date: str(form, "date"), postcode: str(form, "postcode"), grade: str(form, "grade"),
    tags: tagsOf(form, "tag"), req: tagsOf(form, "req"), key: str(form, "key"),
    checkedPostcode: str(form, "checked_postcode"), checkedGrade: str(form, "checked_grade"), checkedTags: tagsOf(form, "checked_tag"),
  }, back);
  const kept = { tags: v.tags.join(","), req: v.req.join(","), postcode: v.postcode ?? "", grade: v.grade ?? "", geprueft: "1" };
  // UXR-269: send only what the screen showed when it was checked. A change after «Prüfen» (or a missing snapshot)
  // sends nothing and checks the shown values again (fail closed; the database re-checks every rule on send anyway).
  if (!sameOrderChoice(
    { postcode: v.postcode, grade: v.grade, tags: v.tags },
    { postcode: v.checkedPostcode, grade: v.checkedGrade, tags: v.checkedTags },
  )) {
    redirect(withMessage(reviewPath(back, v.gap, v.date, kept), "order_changed_recheck"));
  }
  const r = await rpc("institution_send_gap_order", {
    p_gap_order_id: v.gap, p_postcode: v.postcode, p_grade: v.grade, p_activity_tags: v.tags, p_required_tags: v.req,
    p_radius_km: null, p_idempotency_key: v.key,
  });
  revalidatePath(HOME_PLAN_PATH);
  revalidatePath("/order");
  const code = codeOf(r, "order_sent");
  if (code === "order_sent" || code === "duplicate") {
    const week = new URL(back, "http://x");
    week.searchParams.set("ansicht", "woche");
    week.searchParams.delete("entwurf");
    week.searchParams.delete("tags");
    redirect(withMessage(safeReturnPath(`${week.pathname}${week.search}`), code));
  }
  // Refused: back to the review screen with the home's (checked) choices kept.
  redirect(withMessage(reviewPath(back, v.gap, v.date, kept), code));
}

export async function discardGapOrder(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const gap = parse(uuid, str(form, "gap"), back);
  const r = await rpc("institution_discard_gap_order", { p_gap_order_id: gap });
  revalidatePath(HOME_PLAN_PATH);
  const week = new URL(back, "http://x");
  week.searchParams.set("ansicht", "woche");
  week.searchParams.delete("entwurf");
  week.searchParams.delete("tags");
  redirect(withMessage(safeReturnPath(`${week.pathname}${week.search}`), codeOf(r, "order_discarded")));
}

// HD-2 slice 5: «Auftrag zurückziehen» (A, K, N). The database decides (state, start, cover, visit under way) and
// releases a live take; the page only words the answer.
export async function withdrawGapOrder(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const gap = parse(uuid, str(form, "gap"), back);
  const r = await rpc("institution_withdraw_gap_order", { p_gap_order_id: gap });
  revalidatePath(HOME_PLAN_PATH);
  revalidatePath("/order");
  const code = r?.result === "already_withdrawn" ? "already_withdrawn" : codeOf(r, "order_withdrawn");
  redirect(withMessage(back, code));
}

// HD-3b-F-MONAT: the HD-3a «Entwurf übernehmen» action (rows sent from the form) is removed: week and month proposals are
// stored and taken over with `applyProposal`, which reads the rows from the database, never from the form.

// HD-3b (brief docs/agents/briefs/HD-3b.md scope (1), (8)): «Plan vorschlagen» for a week is a POST. The proposal is
// computed once here (greedy, then the optimizer with the class guard against greedy), recorded by the database and
// then read back by the page, so a reload shows the same rows and the solver's clock decides at most once. One log
// event `draft.proposed` with solver, reason, ms and the number of rows; no name and no person id (AUT-270, AUT-271).
export async function proposePlan(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, date }), { institution: str(form, "institution"), date: str(form, "date") }, back);
  // HD-3b-F-MONAT: the month proposal is stored like the week proposal (one period field; anything else is a week).
  const period = str(form, "period") === "monat" ? "monat" : "woche";
  const { from, to } = draftPeriodRange(period, v.date);
  const plan = await getDraftPlan(v.institution, from, to);
  const input = plan ? draftInputFromPlan(plan, from, to) : null;
  const computed = input ? computeProposal(input) : null;
  // No proposal (limits or the weekly target missing): back to the proposal view, which names the missing value and
  // links to its field (FE-128); a plan that could not be read is a failure.
  if (!plan) redirect(withMessage(back, "failed"));
  if (!input || !computed || computed.result !== "ok") redirect(back);
  const id = newApplyId();
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("institution_record_draft_proposal", recordArgs(v.institution, id, input, computed.outcome, computed.ms));
  const r = (data ?? {}) as Result;
  if (error || r.result !== "ok") {
    // A database without migration 0195 (Render deployed first): fail closed with a visible message, nothing saved.
    const code = error ? (isMissingFunction(error) ? "proposal_unavailable" : "failed") : r.result === "rejected" ? "rejected" : (r.problems?.[0] ?? "failed");
    if (error) logEvent("warn", "command.failed", { op: "institution_record_draft_proposal", ...errorFields(error) });
    redirect(withMessage(back, code));
  }
  // The logger keeps only safe keys: solver, reason and the guard flag travel as one code («optimizer:improved:held»).
  logEvent("info", "draft.proposed", {
    op: "institution_record_draft_proposal", code: proposedCode(computed.outcome), durationMs: computed.ms, count: computed.outcome.rows.length,
  });
  redirect(withProposal(back, from, id, period));
}

// HD-3b scope (2), (4): «übernehmen» of a stored proposal with hand changes. The rows come from the STORED proposal (read
// again here), changed only by the form's per-row choices; the database checks every row as for any draft and writes
// the difference (kept / changed / removed / added; refusals apart) into its audit. No free text per change.
export async function applyProposal(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, proposal: uuid }), { institution: str(form, "institution"), proposal: str(form, "proposal") }, back);
  const { supabase } = await requireUser();
  const read = await supabase.rpc("institution_draft_proposal", { p_institution_id: v.institution, p_proposal_id: v.proposal });
  if (read.error) {
    logEvent("warn", "query.failed", { op: "institution_draft_proposal", ...errorFields(read.error) });
    redirect(withMessage(back, isMissingFunction(read.error) ? "proposal_unavailable" : "failed"));
  }
  const stored = parseStoredProposal(read.data);
  if (!stored) redirect(withMessage(back, "proposal_not_found"));
  const edited = editedRows(stored.rows, (k) => raw(form, k));
  if (!edited.ok) redirect(withMessage(back, edited.error));
  // HD-3b-F1 CGR-301 (a): the input of the week, read before the write, to count the places without the required grade in
  // the proposal and in the applied rows (a monitor line, no decision: the database stays the judge of every row). When
  // the input cannot be read, there is no count (never a guessed one); HD-TXT-F4 (CGR-314 (1)) a neutral line says so.
  const plan = await getDraftPlan(v.institution, stored.from, stored.to);
  const input = plan ? draftInputFromPlan(plan, stored.from, stored.to) : null;
  const { data, error } = await supabase.rpc("institution_apply_proposal", {
    p_institution_id: v.institution, p_proposal_id: stored.id, p_rows: edited.rows,
  });
  let target: string;
  if (error) {
    logEvent("warn", "command.failed", { op: "institution_apply_proposal", ...errorFields(error) });
    target = withMessage(back, isMissingFunction(error) ? "proposal_unavailable" : "failed");
  } else {
    const o = applyOutcome(data);
    const d = diffCounts((data as { diff?: unknown } | null)?.diff);
    logEvent("info", "draft.applied", { op: "institution_apply_proposal", code: o.code, count: o.applied });
    if (o.code === "proposal_superseded") {
      // UXR-341 option (a): land on the newest proposal of the week, the step the message names; read it again now,
      // because it may be newer than the one the read before the write knew.
      target = await supersededTarget(supabase, v.institution, stored.id, back);
    } else {
      target = withDraftCounts(withMessage(withoutProposal(back), o.code), o.applied, o.refused);
      if (d) target = withHandChanges(target, d);
      if (carriesApplyRun(o.code, o.refused)) target = withApplyRun(target, stored.id);
      if (o.code === "draft_applied" || o.code === "draft_applied_partly") {
        // HD-TXT-F4 (CGR-314 (1), AUT-291): without the input there is no count, but a neutral line says so (never silent).
        target = input
          ? withGradeDelta(target, gradeDelta(input, stored.rows, appliedRows(edited.rows, (data as { refused?: unknown } | null)?.refused)))
          : withGradeUnchecked(target);
      }
    }
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(target);
}

/** UXR-341: after `proposal_superseded`, the newest proposal of the week with the message; else the week with the plain fact. */
async function supersededTarget(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], institution: string, proposal: string, back: string,
): Promise<string> {
  const again = await supabase.rpc("institution_draft_proposal", { p_institution_id: institution, p_proposal_id: proposal });
  const read = again.error ? null : parseStoredProposal(again.data);
  if (again.error) logEvent("warn", "query.failed", { op: "institution_draft_proposal", ...errorFields(again.error) });
  const newer = read?.newer_proposal_id ?? null;
  // HD-3b-F-MONAT: the newer proposal may be of the other period (migration 0199 returns its first day); its own
  // read-back decides the period, so the link opens the right view. Unknown period: the facts-only fallback.
  const newerRead = newer ? await supabase.rpc("institution_draft_proposal", { p_institution_id: institution, p_proposal_id: newer }) : null;
  const n = newerRead && !newerRead.error ? parseStoredProposal(newerRead.data) : null;
  const period = n ? periodOf(n.from, n.to) : null;
  // HD-TXT-F4 (UXR-367): when the newest proposal is of another period than the refused one, the message names it.
  const refusedPeriod = read ? periodOf(read.from, read.to) : null;
  const code = refusedPeriod !== null && period !== null && refusedPeriod !== period ? "proposal_superseded_other" : "proposal_superseded";
  return n && period ? withMessage(withProposal(back, n.from, n.id, period), code)
    : withMessage(withoutProposal(back), "proposal_superseded_week");
}

/** PostgREST «function not found» (PGRST202) or Postgres «undefined function» (42883): the database lacks 0195. */
function isMissingFunction(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "PGRST202" || code === "42883";
}

// HD-3a FE-128 (brief HD.md §5b, PO amendment 2026-11-25 10:39): the planning inputs of the home, through the existing
// commands. Each form carries the values it showed (`was_*`); HD-3a-F1 R-6-2 (b) (migration 0188): they go to the
// database as `p_expected` and are compared under the row lock of the write, so a value somebody changed in between is
// never overwritten silently (`changed_meanwhile`). The commands check the role (limits and class: lead only; Pensum and
// model: lead and planner), LEAVE1-3 and the ranges, and audit old and new.
export async function setPlanningLimits(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const institution = parse(uuid, str(form, "institution"), back, KEEP);
  const read = readLimitsForm(form);
  if (!read.ok) redirect(withMessage(back, read.error, KEEP));
  const expected = expectedLimits(form);
  if (!expected) redirect(withMessage(back, "changed_meanwhile", KEEP));
  await run("institution_set_planning_limits", {
    p_institution_id: institution, p_min_rest_hours: read.value.minRestHours, p_max_consecutive_days: read.value.maxConsecutiveDays,
    p_weekly_target_hours: read.value.weeklyTargetHours, p_expected: expected,
  }, "limits_saved", back, KEEP);
}

export async function setStaffPlanning(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, staff: uuid }), { institution: str(form, "institution"), staff: str(form, "staff") }, back, KEEP);
  const read = readStaffPlanningForm(form);
  if (!read.ok) redirect(withMessage(back, read.error, KEEP));
  const expected = expectedStaffPlanning(form);
  if (!expected) redirect(withMessage(back, "changed_meanwhile", KEEP));
  await run("institution_set_staff_planning", {
    p_staff_id: v.staff, p_pensum_pct: read.value.pensumPct, p_shift_model: read.value.shiftModel, p_expected: expected,
  }, "staff_planning_saved", back, KEEP);
}

export async function setShiftClass(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, shift: uuid }), { institution: str(form, "institution"), shift: str(form, "shift") }, back);
  const read = readShiftClassForm(form);
  if (!read.ok) redirect(withMessage(back, read.error));
  const expected = expectedShiftClass(form);
  if (!expected) redirect(withMessage(back, "changed_meanwhile"));
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("institution_set_shift_class", {
    p_shift_type_id: v.shift, p_shift_class: read.value as string, p_expected: expected,
  });
  let code = "shift_class_saved";
  let target = back;
  if (error) {
    logEvent("warn", "command.failed", { op: "institution_set_shift_class", ...errorFields(error) });
    code = "failed";
  } else {
    const r = (data ?? {}) as Result & { affected_assignments?: unknown };
    if (r.result === "rejected") code = "rejected";
    else if (r.result !== "ok") code = r.problems?.[0] ?? "failed";
    else target = withAffected(back, typeof r.affected_assignments === "number" ? r.affected_assignments : 0);
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(withMessage(target, code));
}

/**
 * HD-3a-F3 (founder FE-135 option A, migration 0189): the monthly target of one person for one calendar month, entered
 * by the home lead. The database checks the role, the month, the range and the shown value under the person lock; the
 * app only reads the form (T-2: a value it cannot read is refused with a visible text, nothing is sent).
 */
export async function setMonthlyTarget(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ staff: uuid }), { staff: str(form, "staff") }, back, KEEP);
  const read = readMonthTargetForm(form);
  if (!read.ok) redirect(withMessage(back, read.error, KEEP));
  const expected = expectedMonthTarget(form);
  if (!expected) redirect(withMessage(back, "expected_not_valid", KEEP));
  await run("institution_set_monthly_target", {
    p_staff_id: v.staff, p_month: read.value.month, p_target_minutes: read.value.targetMinutes, p_expected: expected,
  }, read.value.targetMinutes === null ? "monthly_target_removed" : "monthly_target_saved", back, KEEP);
}

/** HD-3a-F3: «Abweichungsschwelle (Stunden)» of the home (lead only); «keine Schwelle» = every deviation is shown. */
export async function setMonthlyTargetThreshold(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid }), { institution: str(form, "institution") }, back);
  const read = readThresholdForm(form);
  if (!read.ok) redirect(withMessage(back, read.error));
  const expected = expectedThreshold(form);
  if (!expected) redirect(withMessage(back, "expected_not_valid"));
  await run("institution_set_monthly_target_threshold", {
    p_institution_id: v.institution, p_hours: read.value, p_expected: expected,
  }, "threshold_saved", back);
}

// --- HD-3c-0 (migration 0196, ADR-239): a rule in the home's own words beside the existing form. The note never acts;
// «bestätigen» goes through one database command that calls the unchanged staffing rule or wish command and marks the
// note confirmed only on its ok. No AI, no parser: the form beside the text starts empty.
const NOTE_PROBLEM: Record<string, string> = {
  key_missing: "note_key_missing", input_not_valid: "note_rule_not_valid", not_draft: "note_not_draft", not_found: "note_not_found",
};

async function runNote(
  op: string, args: Record<string, unknown>, done: string, again: string, back: string,
  answer?: (r: Result) => string | null,
): Promise<never> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc(op as never, args as never);
  let code = done;
  let target: string | null = null;
  if (error) {
    logEvent("warn", "command.failed", { op, ...errorFields(error) });
    code = "failed";
  } else {
    const r = (data ?? {}) as Result;
    target = answer?.(r) ?? null;
    if (r.result === "duplicate") code = again;
    else if (r.result === "rejected") code = "rejected";
    else if (r.result !== "ok") {
      const p = r.result === "invalid" ? (r.problems?.[0] ?? "failed") : (r.result ?? "failed");
      code = NOTE_PROBLEM[p] ?? p;
    }
  }
  revalidatePath(HOME_PLAN_PATH);
  redirect(target ?? `${withMessage(back, code)}#heim-rule-notes`);
}

export async function addRuleNote(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const text = raw(form, "text") ?? "";
  if (text.trim().length < 1 || text.trim().length > 500) redirect(`${withMessage(back, "note_text_not_valid")}#heim-rule-notes`);
  const v = parse(z.object({ institution: uuid, key: uuid, station: uuid.nullable(), shift: uuid.nullable() }), {
    institution: str(form, "institution"), key: str(form, "key"), station: str(form, "station"), shift: str(form, "shift"),
  }, back);
  await runNote("institution_add_rule_note", {
    p_institution_id: v.institution, p_body: text, p_station_id: v.station, p_shift_type_id: v.shift, p_idempotency_key: v.key,
  }, "note_added", "note_already_added", back);
}

export async function confirmRuleNoteStaffing(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  // The values are passed as entered; the database's existing checks decide (out of range is refused, never approximated).
  const whole = (k: string) => {
    const s = str(form, k);
    return s !== null && /^\d{1,3}$/.test(s) ? Number(s) : s === null ? null : Number.NaN;
  };
  const total = whole("total");
  const count = whole("gradeCount") ?? 0;
  if (total === null || Number.isNaN(total) || Number.isNaN(count)) redirect(`${withMessage(back, "note_rule_not_valid")}#heim-rule-notes`);
  const v = parse(z.object({ institution: uuid, note: uuid, station: uuid, shift: uuid, grade: grade.nullable() }), {
    institution: str(form, "institution"), note: str(form, "note"), station: str(form, "station"), shift: str(form, "shift"),
    grade: str(form, "grade"),
  }, back);
  // CGR-305: only the button of the «bisher → neu» box sends confirmLower; the database still decides whether it lowers.
  const confirmLower = str(form, "confirmLower") === "1";
  // HD-3c-0-S1 (CGR-308 (b)): the box sends the value it showed; the database lowers only that rule (else stale).
  const shown = confirmLower ? parseShownRule(str(form, "prev")) : { ok: true as const, value: null };
  if (!shown.ok) redirect(`${withMessage(back, "note_rule_not_valid")}#heim-rule-notes`);
  await runNote("institution_confirm_rule_note_staffing", {
    p_institution_id: v.institution, p_note_id: v.note, p_station_id: v.station, p_shift_type_id: v.shift,
    p_required_total: total, p_required_grade: v.grade, p_required_grade_count: count, p_confirm_lower: confirmLower,
    p_expected_previous: shown.value,
  }, "note_confirmed", "note_already_confirmed", back, (r) => {
    if (r.result === "would_lower" || r.result === "stale") {
      const req = { note: v.note, station: v.station, shift: v.shift, total, grade: v.grade, count };
      return `${withLowerRequest(back, req, r.result === "stale" ? "note_lower_stale" : "note_would_lower")}#heim-rule-notes`;
    }
    if (r.result === "ok" && r.lowered === true) return `${withMessage(back, "note_lowered")}#heim-rule-notes`;
    return null;
  });
}

export async function confirmRuleNoteWish(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({
    institution: uuid, note: uuid, staff: uuid, weekday: z.coerce.number().int(), kind: z.enum(["work", "off"]), shift: uuid.nullable(),
  }), {
    institution: str(form, "institution"), note: str(form, "note"), staff: str(form, "staff"), weekday: str(form, "weekday"),
    kind: str(form, "kind"), shift: str(form, "shift"),
  }, back);
  await runNote("institution_confirm_rule_note_wish", {
    p_institution_id: v.institution, p_note_id: v.note, p_staff_id: v.staff, p_weekday: v.weekday, p_kind: v.kind,
    p_shift_type_id: v.kind === "work" ? v.shift : null,
  }, "note_wish_confirmed", "note_already_confirmed", back);  // R3: a wish acts in the proposal, not in the plan cells
}

export async function markRuleNoteNotMappable(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, note: uuid }), { institution: str(form, "institution"), note: str(form, "note") }, back);
  await runNote("institution_mark_rule_note_not_mappable", { p_institution_id: v.institution, p_note_id: v.note },
    "note_marked", "note_already_marked", back);
}

export async function deleteRuleNote(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, note: uuid }), { institution: str(form, "institution"), note: str(form, "note") }, back);
  await runNote("institution_delete_rule_note", { p_institution_id: v.institution, p_note_id: v.note }, "note_deleted", "note_deleted", back);
}

// HEIM-ACL (founder 2026-12-02): the home lead gives a station lead or a staff member access to one station, by the
// e-mail of an account made by hand (FE-067), and withdraws it. The database checks the lead, the station and the
// account again; the screen only words its answer.
export async function grantAccess(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({
    institution: uuid, email: z.string().trim().min(3).max(254), role: z.enum(STATION_ROLES), station: uuid,
  }), {
    institution: str(form, "institution"), email: str(form, "email"), role: str(form, "role"), station: str(form, "station"),
  }, back);
  await run("institution_grant_access", {
    p_institution_id: v.institution, p_email: v.email, p_role: v.role, p_station_id: v.station,
  }, "access_granted", back);
}

export async function revokeAccess(form: FormData) {
  const back = safeReturnPath(form.get("back"));
  const v = parse(z.object({ institution: uuid, user: uuid }), { institution: str(form, "institution"), user: str(form, "user") }, back);
  await run("institution_revoke_access", { p_institution_id: v.institution, p_user_id: v.user }, "access_revoked", back);
}
