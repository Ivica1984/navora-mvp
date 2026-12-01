import Link from "next/link";
import { zurichToday } from "@/features/orders/queries";
import { getDraftPlan, getDraftProposal, getDraftRunRefusals, getMyInstitutions, newApplyId, getOrderChoices, getPlan, getRuleNotes, previewGapOrder } from "@/features/home-plan/queries";
import { parseLowerRequest, parseRuleLowerRequest, shownRuleValue, type LowerRequest, type RuleLowerRequest, type RuleNote } from "@/features/home-plan/rule-notes";
import { CLASS_HELD_TEXT, WITHOUT_GRADE_MARK, describeStored, gradeDeltaText, handChangeParts, handChoices, openPlaces, placeGradeNeeds, proposedAtText, rowGradeNeeds, withoutGrade } from "@/features/home-plan/proposal";
import { DRAFT_MARK, WORKING_TIME_LAW_MARK, buildDraft, gapReasonText, unmetWishReasonText, type DraftResult } from "@/features/home-plan/draft";
import { absentPerson, blockedText, personReasonText, replacementOptions, warningText } from "@/features/home-plan/replace";
import { draftInputFromPlan, draftPeriodRange, rowsFormValue, sortGaps, sortRows, timedDraft, type DraftPeriod } from "@/features/home-plan/draft-screen";
import {
  addStaff, addStation, applyDraft, applyProposal, applyReplacement, assignStaff, proposePlan, checkGapOrder, discardGapOrder, loadExample, withdrawGapOrder, prepareGapOrder, recordAbsence, removeAbsence, sendGapOrder,
  setMonthlyTarget, setMonthlyTargetThreshold, setPlanningLimits, setShiftClass, setShiftType, setSplitShiftType, setStaffActive,
  setStaffPlanning, setStaffingRule, setWorkDaysPerWeek, unassignStaff,
} from "@/features/home-plan/commands";
import { dailyTargetHint, dailyTargetText, isSplit, shiftTimesText } from "@/features/home-plan/split";
import {
  LIMIT_MARK, NOT_ENTERED, NO_CLASS, NO_VALUE, SELECTABLE_SHIFT_CLASSES, SHIFT_CLASS_LABEL, SHIFT_MODEL_LABEL, minutesAsHours, shiftClassLabel,
  shiftModelLabel, shownValue,
} from "@/features/home-plan/planning-inputs";
import { SHIFT_MODELS, shiftMinutes } from "@/features/home-plan/draft";
import {
  ABSENCE_KINDS, APPLY_RUN_CODES, EXAMPLE_NOTE, GRADE_CHOICES, HOME_PLAN_PATH, PLAN_VIEWS, WORKING_TIME_NOTE, absenceKindLabel, addDays, assignableStaff, canPlan, canPrepareOrder,
  canSettle, canWithdrawOrder, cellOfDraft, cellStatusText, orderLine, orderSendSummary, ordersPerDay, tagList, dayLabel, daysBetween, gapsPerDay, gradeLabel, indexCells, isIsoDate, isWeekend, messageText, weekTitle, withProposal,
  hoursUnknownCount, hoursUnknownCountText, hoursUnknownFirstNote, hoursUnknownNext, hoursUnknownSteps, showsWorkingTimeNote, hoursStillMissingText, warningReturnState, weekGapsText, WARNING_RETURN_TEXT, type WarningReturnState, withoutPensumAndTarget, monthCode, monthLabel, monthPeople, monthTargetOf, parseApplyRun, parseCount, parseGradeDelta, parseHandChanges, parseProposalId, pensumMissingPersons, pensumMissingText, parseWarning, personPlan, plannedHours, rangeFor, requirementText, ruleText, ruleWarning, weekdayShort, type Plan, type PlanCell,
  type PendingWarning, type MonthTarget,
  type PlanView, type CellOrder,
} from "@/features/home-plan/rules";
import { PAGE_LABEL } from "@/lib/auth/nav";
import { MonthTargetChoice } from "./month-target-choice";
import { NotConsideredList, RuleLowerBox, RuleNotesPanel } from "./rule-notes-view";

// HD-1 / HD-2 (founder 2026-11-20; Blueprint §5.4 P4): the home plans its own staff. Week, month, plan per staff member
// and the home's own settings. Every status comes from `institution_plan` (one source); every write is a database
// function that checks the role again. Synthetic data only (Phase A). Fixed rules, no AI.
export default async function HomePlanPage({ searchParams }: PageProps<"/heim">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const asked: PlanView = one(sp.ansicht) === "auftrag" ? "auftrag" : one(sp.ansicht) === "vorschlag" ? "vorschlag"
    : one(sp.ansicht) === "ersatz" ? "ersatz"
    : (PLAN_VIEWS.find((v) => v.key === one(sp.ansicht))?.key ?? "woche");
  const period: DraftPeriod = one(sp.bereich) === "monat" ? "monat" : "woche";
  const today = zurichToday();
  const date = isIsoDate(one(sp.datum)) ? (one(sp.datum) as string) : today;
  const person = one(sp.person);
  const message = messageText(one(sp.meldung), {
    applied: parseCount(one(sp.uebernommen)), refused: parseCount(one(sp.abgelehnt)), affected: parseCount(one(sp.betroffen)),
  });
  // HD-3b scope (4): after «übernehmen» of a stored proposal, the difference counts the database returned (no person).
  const hand = parseHandChanges(one(sp.hand));
  const handParts = hand ? handChangeParts(hand) : null;
  // HD-3b-F1 CGR-301 (a): shift classes with more places without the required grade than in the proposal (counts only).
  const gradeDelta = gradeDeltaText(parseGradeDelta(one(sp.stufe)) ?? {});
  const pending = parseWarning(one(sp.warnung));
  // HD-PEN-HAND-F1 UXR-318: back from a save reached through the warning box (Pensum, Monatssoll, Wochensoll).
  // HD-PEN-HAND-F1-F1 (CGR-293 (b), AUT-251): also back from «Monatssoll entfernen» or a refused value of those forms.
  const returned = pending !== null ? warningReturnState(one(sp.meldung)) : null;

  const institutions = await getMyInstitutions();
  if (institutions.length === 0) {
    return (
      <main className="mx-auto grid max-w-2xl gap-4 p-4">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.heim}</h1>
        <p data-testid="heim-no-institution">Ihr Zugang ist keinem Heim zugeordnet.</p>
      </main>
    );
  }
  const inst = institutions[0];
  // Settings are the lead's, a draft is the lead's and the planner's (the database refuses the others anyway); nobody
  // else is shown the forms.
  const view: PlanView = (asked === "einstellungen" && !canSettle(inst.role))
    || ((asked === "vorschlag" || asked === "ersatz") && !canPlan(inst.role)) ? "woche" : asked;
  const { from, to } = rangeFor(view, date);
  const plan = await getPlan(inst.id, from, to);
  // HD-3c-0: the home's notes (lead and planner). Read for the screen only; the planner never reads them.
  const notes: RuleNote[] | null = plan && canPlan(inst.role) ? await getRuleNotes(inst.id) : null;
  // HD-3a-F1 R-7-2: after a partial take-over (or its retry), the persons refused for a missing Pensum, read back from the run record.
  const run = APPLY_RUN_CODES.includes(one(sp.meldung) ?? "") ? parseApplyRun(one(sp.lauf)) : null;
  const refusals = run && canPlan(inst.role) ? await getDraftRunRefusals(inst.id, run) : null;
  const noPensumRefused = refusals && plan ? pensumMissingPersons(refusals, plan.staff) : [];
  const href = (q: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { ansicht: view, datum: date, person, ...(view === "vorschlag" ? { bereich: period } : {}), ...q };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `${HOME_PLAN_PATH}?${params.toString()}`;
  };
  const back = href({});
  // UXR-318: while a hand assignment waits in the warning box, the box's links and the forms of the person and settings
  // views keep it in the URL (`warnung`), so entering the missing value does not drop it silently. The box's own
  // confirm and cancel go back to the week of the pending shift without it.
  const keep = pending ? one(sp.warnung) : undefined;
  const viewBack = keep && (view === "personal" || view === "einstellungen") ? href({ warnung: keep }) : back;
  const boxBack = pending ? href({ ansicht: "woche", bereich: undefined, datum: pending.date }) : back;

  return (
    <main className="mx-auto grid w-full max-w-7xl min-w-0 gap-4 p-4">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold">{PAGE_LABEL.heim}</h1>
        <p className="text-sm text-secondary" data-testid="heim-name">
          {inst.display_name}
          {inst.simulation ? " · Simulation, synthetische Daten" : ""}
        </p>
      </header>

      <nav aria-label="Ansicht" className="flex flex-wrap gap-2">
        {PLAN_VIEWS.filter((v) => v.key !== "einstellungen" || canSettle(inst.role)).map((v) => (
          <Link
            key={v.key}
            href={href({ ansicht: v.key, bereich: undefined })}
            aria-current={v.key === view ? "page" : undefined}
            className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold ${
              v.key === view ? "border-emerald-800 bg-emerald-800 text-white" : "border-stone-300 bg-white"
            }`}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          data-testid="heim-message"
          className={`rounded-lg border p-2 text-sm ${
            message.kind === "error" ? "border-rose-300 bg-rose-50 text-rose-800" : "border-emerald-900/20 bg-white text-emerald-900"
          }`}
        >
          {message.text}
        </p>
      )}
      {handParts && (
        <p role="status" data-testid="heim-hand-changes" className="rounded-lg border border-stone-300 bg-white p-2 text-sm">
          {handParts.hand}
        </p>
      )}
      {/* UXR-337: a refused row is a place that is now open; its own line, with the day and shift of each refused row. */}
      {handParts?.refused && (
        <div role="alert" data-testid="heim-hand-refused" className="grid gap-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950">
          <p>{handParts.refused}</p>
          {refusals && plan && refusals.length > 0 && (
            <ul className="grid gap-1" data-testid="heim-hand-refused-list">
              {refusals.map((r) => {
                const t = plan.shift_types.find((x) => x.id === r.shift_type_id);
                return (
                  <li key={`${r.staff_id}-${r.date}-${r.shift_type_id}`} data-testid="heim-hand-refused-row" data-date={r.date}>
                    {dayLabel(r.date)} · {t ? t.label : "Dienst"}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      {gradeDelta && (
        <p role="alert" data-testid="heim-grade-delta" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950">
          {gradeDelta}
        </p>
      )}
      {noPensumRefused.length > 0 && (
        <ul role="alert" className="grid gap-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-apply-no-pensum">
          {noPensumRefused.map((p) => (
            <li key={p.id} data-testid="heim-apply-no-pensum-line">
              {pensumMissingText(p)}{" "}
              {p.name !== "Eine Person" && (
                <Link href={`${href({ ansicht: "personal", bereich: undefined, person: p.id })}#heim-staff-planning`}
                  className="inline-grid min-h-11 place-items-center font-semibold underline">
                  Pensum von {p.name} eintragen
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}

      {plan && pending && canPlan(plan.institution.role) && (
        <RuleWarning plan={plan} pending={pending} back={boxBack} returned={returned}
          personHref={(id, d, anchor) => `${href({ ansicht: "personal", bereich: undefined, person: id, datum: d, warnung: keep })}#${anchor}`}
          limitsHref={`${href({ ansicht: "einstellungen", bereich: undefined, warnung: keep })}#heim-limits`} />
      )}
      {plan && (view === "woche" || view === "monat") && (
        <HoursUnknownLine plan={plan} view={view} from={from} today={today}
          personHref={(id, d) => `${href({ ansicht: "personal", bereich: undefined, person: id, datum: d })}#heim-staff-planning`}
          limitsHref={`${href({ ansicht: "einstellungen", bereich: undefined })}#heim-limits`} />
      )}
      {plan && canPlan(inst.role) && (view === "woche" || view === "monat" || view === "vorschlag") && (
        <NotConsideredList plan={plan} notes={notes} />
      )}

      {!plan ? (
        <p role="alert">Der Plan konnte nicht geladen werden.</p>
      ) : view !== "einstellungen" && (plan.stations.length === 0 || plan.shift_types.length === 0) ? (
        <EmptyHome plan={plan} back={back} weekStartDate={rangeFor("woche", today).from} settingsHref={href({ ansicht: "einstellungen" })} />
      ) : view === "woche" ? (
        <WeekView plan={plan} back={back} prev={href({ datum: addDays(from, -7) })} next={href({ datum: addDays(from, 7) })}
          today={today} todayHref={href({ datum: today })} proposeBack={href({ ansicht: "vorschlag", bereich: "woche" })}
          replaceHref={(d, id) => href({ ansicht: "ersatz", datum: d, zuweisung: id })} />
      ) : view === "monat" ? (
        <MonthView plan={plan} prev={href({ datum: addDays(from, -1) })} next={href({ datum: addDays(to, 1) })}
          personHref={(id) => href({ ansicht: "personal", person: id })} draftHref={href({ ansicht: "vorschlag", bereich: "monat" })} />
      ) : view === "vorschlag" && period === "woche" ? (
        <StoredProposalView institutionId={inst.id} date={date} today={today} proposalId={parseProposalId(one(sp.vorschlag))}
          self={href({ vorschlag: undefined })}
          back={href({ ansicht: "woche", bereich: undefined, vorschlag: undefined })}
          limitsHref={canSettle(inst.role) ? `${href({ ansicht: "einstellungen", bereich: undefined, vorschlag: undefined })}#heim-limits` : null}
          personHref={(id) => `${href({ ansicht: "personal", bereich: undefined, vorschlag: undefined, person: id })}#heim-staff-planning`} />
      ) : view === "vorschlag" ? (
        <DraftProposal institutionId={inst.id} period={period} date={date} today={today}
          back={href({ ansicht: period, bereich: undefined })}
          limitsHref={canSettle(inst.role) ? `${href({ ansicht: "einstellungen", bereich: undefined })}#heim-limits` : null}
          personHref={(id) => `${href({ ansicht: "personal", bereich: undefined, person: id })}#heim-staff-planning`} />
      ) : view === "ersatz" ? (
        <ReplacementView plan={plan} date={date} assignmentId={one(sp.zuweisung)}
          weekBack={href({ ansicht: "woche", zuweisung: undefined })} />
      ) : view === "auftrag" ? (
        <OrderReview plan={plan} back={back} draft={one(sp.entwurf)} weekHref={href({ ansicht: "woche", entwurf: undefined })}
          values={{
            postcode: one(sp.postcode) || null, grade: one(sp.grade) || null,
            // «Prüfen» returns the shown boxes as `tags` / `req` with the marker `geprueft` (UXR-269); without the marker the
            // tags are the prefill of the last order of this station.
            tags: tagList(one(sp.tags)), req: tagList(one(sp.req)), checked: one(sp.geprueft) === "1",
          }} />
      ) : view === "personal" ? (
        <StaffView plan={plan} back={viewBack} person={person} personHref={(id) => href({ person: id })}
          prev={href({ datum: addDays(from, -1) })} next={href({ datum: addDays(to, 1) })} />
      ) : (
        <SettingsView plan={plan} back={viewBack} notes={notes} noteKey={newApplyId()} lower={parseLowerRequest((k) => one(sp[k]))}
          ruleLower={parseRuleLowerRequest((k) => one(sp[k]))} />
      )}
    </main>
  );
}

const btn = "min-h-11 rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold";

// HD-PEN-HAND (PO decision, AUT-247): one line above the week and month: stored shifts of the shown range whose hours
// cannot be checked. No line when there are none. HD-PEN-HAND-F1: the line names its range (UXR-315) and offers the
// step for the cause of the first affected shift, from the same function as the warning box (UXR-316).
function HoursUnknownLine({ plan, view, from, today, personHref, limitsHref }: {
  plan: Plan; view: "woche" | "monat"; from: string; today: string; personHref: (id: string, date: string) => string; limitsHref: string;
}) {
  const n = hoursUnknownCount(plan);
  if (n.shifts === 0 || !n.first) return null;
  const steps = hoursUnknownSteps(plan, n.first, canSettle(plan.institution.role));
  const note = steps.some((x) => x.kind === "person") ? hoursUnknownFirstNote(n.shifts) : null;
  return (
    <div role="status" data-testid="heim-hours-unknown-count"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950">
      <span className="font-semibold" data-testid="heim-hours-unknown-text">{hoursUnknownCountText(n, view, from, today)}</span>
      {steps.map((x) => x.kind === "ask_lead" ? (
        <span key={x.kind} data-testid="heim-hours-unknown-ask-lead">{x.text}</span>
      ) : (
        <Link key={x.kind} href={x.kind === "weekly_target" ? limitsHref : personHref(x.staff_id, x.date)}
          className="inline-grid min-h-11 place-items-center font-semibold underline"
          data-testid={x.kind === "weekly_target" ? "heim-hours-unknown-weekly" : "heim-hours-unknown-first"}>
          {x.label}
        </Link>
      ))}
      {note && <span className="text-sm" data-testid="heim-hours-unknown-note">{note}</span>}
    </div>
  );
}

// HD-3a Q3 (FE-123): the hand assignment broke a planning rule. Nothing is saved yet; the person confirms or cancels.
// HD-PEN-HAND: for «Stunden nicht prüfbar» the reason and the next action (links for what this role can enter, the
// role that can enter the rest). HD-PEN-HAND-F1 UXR-318: the first line says the shift is not yet assigned; the links
// keep the pending assignment, and after the value is saved (`returned`) the box offers «Jetzt einteilen» without any
// confirmation, so the database checks every rule again. The working-time sentence shows only for rest and days in a row.
// HD-PEN-HAND-F1-F1: `returned` is the return state (`warningReturnState`): after a save or «Monatssoll entfernen» the
// box offers «Jetzt einteilen» (still no confirmation) and names what is still missing (PO amendment (b)) or says that
// the warning can come again (UXR-321); after a refused value it shows the warning as before and says the assignment
// is still open (CGR-293 (b)).
function RuleWarning({ plan, pending, back, returned, personHref, limitsHref }: {
  plan: Plan; pending: PendingWarning; back: string; returned: WarningReturnState | null;
  personHref: (id: string, date: string, anchor: string) => string; limitsHref: string;
}) {
  const person = plan.staff.find((p) => p.id === pending.staff)?.display_name ?? "Diese Person";
  const gap = pending.rules.includes("hours_unknown") ? hoursUnknownNext(plan, pending.staff, pending.date) : null;
  const lead = canSettle(plan.institution.role);
  const t = plan.shift_types.find((x) => x.id === pending.shift);
  const station = plan.stations.find((x) => x.id === pending.station)?.name ?? "";
  const missing = returned === "saved" || returned === "removed" ? hoursStillMissingText(plan, pending) : null;
  return (
    <section role="alert" aria-label="Regelwarnung" data-testid="heim-rule-warning"
      className="grid gap-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="font-bold" data-testid="heim-rule-warning-state">Noch nicht eingeteilt.</p>
      <p className="font-semibold">
        {person} · {t ? `${t.label} ${shiftTimesText(t)}` : "Dienst"}{station ? ` · ${station}` : ""} · {dayLabel(pending.date)}
      </p>
      {returned === "saved" || returned === "removed" ? (
        <>
          <p data-testid="heim-rule-returned" data-state={returned}>{WARNING_RETURN_TEXT[returned]}</p>
          {missing && <p data-testid="heim-rule-still-missing">{missing}</p>}
          <p data-testid="heim-rule-again">{WARNING_RETURN_TEXT.again}</p>
          <div className="flex flex-wrap gap-2">
            <form action={assignStaff}>
              <Hidden values={{ institution: plan.institution.id, station: pending.station, shift: pending.shift, date: pending.date,
                staff: pending.staff, back }} />
              <button type="submit" className={btnPrimary} data-testid="heim-rule-assign-again">Jetzt einteilen</button>
            </form>
            <Link href={back} className={`${btn} grid place-items-center`} data-testid="heim-rule-cancel">Abbrechen</Link>
          </div>
        </>
      ) : (<>
      {returned === "not_saved" && <p className="font-semibold" data-testid="heim-rule-not-saved">{WARNING_RETURN_TEXT.not_saved}</p>}
      <ul className="list-disc pl-5" data-testid="heim-rule-warning-rules">
        {pending.rules.map((r) => <li key={r}>{ruleText(r)}</li>)}
      </ul>
      {gap && (
        <div className="grid gap-1" data-testid="heim-rule-hours-unknown">
          <p>{gap.reason} Ohne diese Werte prüft NAVORA die Stunden dieses Diensts nicht.</p>
          <ul className="flex flex-wrap gap-2">
            {gap.actions.filter((a) => lead || !a.lead_only).map((a) => (
              <li key={a.kind}>
                <Link data-testid={`heim-rule-next-${a.kind}`} className="inline-grid min-h-11 place-items-center font-semibold underline"
                  href={a.kind === "weekly_target" ? limitsHref
                    : personHref(pending.staff, pending.date, a.kind === "pensum" ? "heim-staff-planning" : "heim-month-target")}>
                  {a.label}
                </Link>
              </li>
            ))}
          </ul>
          {!lead && gap.actions.some((a) => a.lead_only) && (
            <p className="text-sm" data-testid="heim-rule-next-lead">
              {gap.actions.filter((a) => a.lead_only).map((a) => a.label.replace(" eintragen", "")).join(" und ")} trägt die Heimleitung ein.
            </p>
          )}
          <p className="text-sm" data-testid="heim-rule-next-return">Nach dem Speichern bleibt dieser Dienst hier offen und kann eingeteilt werden.</p>
        </div>
      )}
      {showsWorkingTimeNote(pending.rules) && (
        <p data-testid="heim-rule-worktime">Werte des Heims; Ruhezeit und Arbeitstage in Folge: Arbeitszeitgesetz nicht abschliessend geprüft.</p>
      )}
      <p>Bei «Trotzdem einteilen» bleibt die Warnung auf dem Dienst sichtbar.</p>
      <div className="flex flex-wrap gap-2">
        <form action={assignStaff}>
          <Hidden values={{ institution: plan.institution.id, station: pending.station, shift: pending.shift, date: pending.date,
            staff: pending.staff, confirm: pending.rules.join(","), back }} />
          <button type="submit" className={btnPrimary} data-testid="heim-rule-confirm">Trotzdem einteilen</button>
        </form>
        <Link href={back} className={`${btn} grid place-items-center`} data-testid="heim-rule-cancel">Abbrechen</Link>
      </div>
      </>)}
    </section>
  );
}
const btnPrimary = "min-h-11 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white";
const input = "min-h-11 rounded-lg border border-stone-300 bg-white px-2 text-sm";

function Hidden({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
    </>
  );
}

function EmptyHome({ plan, back, weekStartDate, settingsHref }: { plan: Plan; back: string; weekStartDate: string; settingsHref: string }) {
  const lead = canSettle(plan.institution.role);
  return (
    <section className="grid gap-3 rounded-lg border border-stone-300 bg-white p-4" data-testid="heim-empty">
      <p className="font-semibold">Noch keine Stationen und Dienstarten erfasst.</p>
      {lead ? (
        <>
          <p className="text-sm">Legen Sie Stationen, Dienstarten und Ihre Mindestbesetzung unter «Einstellungen» an.</p>
          <Link href={settingsHref} className={`${btn} inline-grid w-fit place-items-center`}>Zu den Einstellungen</Link>
          {plan.institution.simulation && (
            <form action={loadExample} className="grid gap-2">
              <Hidden values={{ institution: plan.institution.id, week: weekStartDate, back }} />
              <p className="text-sm text-secondary">
                Oder für die Simulation: zwei Stationen, drei Dienstarten, acht synthetische Mitarbeitende und ein Wochenplan.
              </p>
              <button type="submit" className={`${btnPrimary} w-fit`} data-testid="heim-load-example">Beispieldaten laden</button>
            </form>
          )}
        </>
      ) : (
        <p className="text-sm">Die Heimleitung richtet den Plan ein.</p>
      )}
    </section>
  );
}

function PeriodNav({ title, prev, next, extra }: { title: string; prev: string; next: string; extra?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={prev} className={`${btn} grid place-items-center`} aria-label="Zurück">◀</Link>
      <p className="min-w-0 font-semibold" data-testid="heim-period">{title}</p>
      <Link href={next} className={`${btn} grid place-items-center`} aria-label="Weiter">▶</Link>
      {extra}
    </div>
  );
}

function statusClass(c: PlanCell): string {
  if (c.status === "gap") return "border-rose-300 bg-rose-50";
  if (c.status === "ok") return "border-emerald-900/20 bg-white";
  return "border-stone-200 bg-stone-50";
}

function WeekView({ plan, back, prev, next, today, todayHref, proposeBack, replaceHref }: {
  plan: Plan; back: string; prev: string; next: string; today: string; todayHref: string;
  /** HD-3d-0: the replacement view of one shift of an absent person. */
  replaceHref: (date: string, assignmentId: string) => string;
  /** HD-3b: where «Plan vorschlagen» (a POST) returns when no proposal can be computed (the week's proposal view). */
  proposeBack: string;
}) {
  const cells = indexCells(plan.cells);
  const days = daysBetween(plan.from, plan.to);
  const planner = canPlan(plan.institution.role);
  const gaps = plan.cells.filter((c) => c.status === "gap").length;
  return (
    <section aria-label="Wochenplan" className="grid gap-3">
      <PeriodNav
        title={weekTitle(plan.from, plan.to, today)}
        prev={prev}
        next={next}
        extra={<>
          <Link href={todayHref} className={`${btn} grid place-items-center`}>Heute</Link>
          {planner && <ProposeButton institutionId={plan.institution.id} date={plan.from} back={proposeBack} />}
        </>}
      />
      <p className="text-sm" data-testid="heim-week-gaps">
        {weekGapsText(gaps, plan.from, today)}
      </p>
      {planner && <p className="text-xs text-secondary">{WORKING_TIME_NOTE}</p>}
      {/* HD-PEN-HAND (CI 46127290060): `min-w-0` on day, station, cell and assign form, so a long staff name in the
          assign select never widens the nested grid tracks past the page (1 px at 1440 px with a 33-character name,
          126 px with a 53-character one in a browser repro); the select shrinks instead. */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {days.map((d) => (
          <article key={d} className={`grid min-w-0 content-start gap-2 rounded-lg border p-2 ${isWeekend(d) ? "border-stone-300 bg-stone-50" : "border-stone-200 bg-white"}`}
            data-testid="heim-day" data-date={d}>
            <h2 className="font-bold">{dayLabel(d)}</h2>
            {plan.stations.map((s) => (
              <div key={s.id} className="grid min-w-0 gap-1">
                <h3 className="text-sm font-semibold">{s.name}</h3>
                {plan.shift_types.map((t) => {
                  const c = cells.get(`${d}|${s.id}|${t.id}`);
                  if (!c) return null;
                  const free = planner ? assignableStaff(plan, d) : [];
                  return (
                    <div key={t.id} className={`grid min-w-0 gap-1 rounded-md border p-2 text-sm ${statusClass(c)}`}
                      data-testid="heim-cell" data-status={c.status} data-station={s.name} data-shift={t.code}>
                      <p className="flex flex-wrap justify-between gap-1">
                        <span className="font-semibold" data-testid="heim-cell-times">{t.label} {shiftTimesText(t)}</span>
                        <span data-testid="heim-cell-status" className={c.status === "gap" ? "font-semibold text-rose-800" : "text-secondary"}>
                          {cellStatusText(c)}
                        </span>
                      </p>
                      <p className="text-xs text-secondary">{requirementText(c)}{c.example ? ` · ${EXAMPLE_NOTE}` : ""}</p>
                      <ul className="grid gap-1">
                        {c.assigned.map((a) => (
                          <li key={a.assignment_id} className="flex flex-wrap items-center justify-between gap-1" data-testid="heim-assigned">
                            <span className={a.absent || a.inactive ? "line-through" : ""}>
                              {a.display_name} <span className="text-xs text-secondary">{gradeLabel(a.grade)}</span>
                              {a.absent && <span className="ml-1 text-xs font-semibold text-rose-800 no-underline">abwesend</span>}
                              {a.inactive && (
                                <span className="ml-1 text-xs font-semibold text-rose-800 no-underline" data-testid="heim-assigned-inactive">
                                  nicht mehr aktiv
                                </span>
                              )}
                              {ruleWarning(a) && (
                                <span className="block text-xs font-semibold text-amber-900 no-underline" data-testid="heim-assigned-warning">
                                  {ruleWarning(a)}
                                </span>
                              )}
                            </span>
                            {planner && a.absent && (
                              <Link href={replaceHref(d, a.assignment_id)}
                                className="inline-grid min-h-11 place-items-center px-2 text-xs font-semibold underline"
                                data-testid="heim-find-replacement" aria-label={`Ersatz für ${a.display_name} suchen`}>
                                Ersatz suchen
                              </Link>
                            )}
                            {planner && (
                              <form action={unassignStaff}>
                                <Hidden values={{ assignment: a.assignment_id, back }} />
                                <button type="submit" className="min-h-11 px-2 text-xs underline" aria-label={`${a.display_name} entfernen`}>
                                  entfernen
                                </button>
                              </form>
                            )}
                          </li>
                        ))}
                      </ul>
                      {c.order && (
                        <OrderBlock order={c.order} reviewHref={`${HOME_PLAN_PATH}?ansicht=auftrag&datum=${d}&entwurf=${c.order.gap_order_id}`}
                          planner={planner} withdraw={canWithdrawOrder(plan, c.order)} back={back} />
                      )}
                      {/* HD-3s-F2: a split gap is one order with both blocks (FE-133 (1)); the same button as every gap. */}
                      {canPrepareOrder(plan, c) && (
                        <form action={prepareGapOrder}>
                          <Hidden values={{ institution: plan.institution.id, station: s.id, shift: t.id, date: d, back }} />
                          <button type="submit" className={`${btn} w-full`} data-testid="heim-prepare-order">Externen Auftrag vorbereiten</button>
                        </form>
                      )}
                      {planner && free.length > 0 && (
                        <form action={assignStaff} className="flex min-w-0 flex-wrap gap-1">
                          <Hidden values={{ institution: plan.institution.id, station: s.id, shift: t.id, date: d, back }} />
                          <label className="sr-only" htmlFor={`a-${d}-${s.id}-${t.id}`}>Person für {t.label} {s.name} {dayLabel(d)}</label>
                          <select id={`a-${d}-${s.id}-${t.id}`} name="staff" className={`${input} min-w-0 flex-1`} data-testid="heim-assign-select">
                            {free.map((p) => (
                              <option key={p.id} value={p.id}>{p.display_name} ({gradeLabel(p.grade)})</option>
                            ))}
                          </select>
                          <button type="submit" className={btn} data-testid="heim-assign">Einteilen</button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}

function MonthView({ plan, prev, next, personHref, draftHref }: {
  plan: Plan; prev: string; next: string; personHref: (id: string) => string; draftHref: string;
}) {
  const days = daysBetween(plan.from, plan.to);
  const gaps = gapsPerDay(plan);
  const orders = ordersPerDay(plan);
  const people = monthPeople(plan);
  return (
    <section aria-label="Monatsplan" className="grid gap-3">
      <PeriodNav title={monthLabel(plan.from)} prev={prev} next={next}
        extra={canPlan(plan.institution.role) ? <DraftButton href={draftHref} /> : undefined} />
      <p className="text-xs text-secondary">
        Kürzel je Tag: {plan.shift_types.map((t) => `${t.code} = ${t.label} ${shiftTimesText(t)}`).join(" · ")} · A = abwesend
        {" "}· (N) = eingeteilt, zählt aber nicht (abwesend oder nicht mehr aktiv) · eine Nacht steht am Tag ihres Beginns
        {" "}· Extern: E = vorbereitet, A = Angebot versandt, T = Team hat übernommen, G = gedeckt, K = nicht gedeckt, N = nicht mehr gedeckt
      </p>
      <div className="max-w-full overflow-x-auto rounded-lg border border-stone-200 bg-white">
        <table className="border-collapse text-xs" data-testid="heim-month">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-white p-1 text-left">Person</th>
              {days.map((d) => (
                <th key={d} scope="col" className={`min-w-8 p-1 text-center font-semibold ${isWeekend(d) ? "bg-stone-100" : ""}`}>
                  {weekdayShort(d)}<br />{Number(d.slice(8))}
                </th>
              ))}
              <th scope="col" className="p-1 text-right">Std.</th>
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const pp = personPlan(plan, p.id);
              return (
                <tr key={p.id} className="border-t border-stone-200" data-testid="heim-month-row">
                  <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white p-1 text-left font-normal">
                    <Link href={personHref(p.id)} className="underline">{p.display_name}</Link>{" "}
                    <span className="text-secondary">{gradeLabel(p.grade)}{p.active ? "" : " · nicht mehr aktiv"}</span>
                  </th>
                  {pp.map((day) => (
                    <td key={day.date} className={`p-1 text-center ${day.absent ? "bg-amber-50 font-semibold text-amber-900" : isWeekend(day.date) ? "bg-stone-50" : ""}`}>
                      {monthCode(day)}
                    </td>
                  ))}
                  <td className="p-1 text-right">{plannedHours(plan, p.id)}</td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-stone-300">
              <th scope="row" className="sticky left-0 z-10 bg-white p-1 text-left">Lücken</th>
              {days.map((d) => (
                <td key={d} className={`p-1 text-center font-semibold ${(gaps.get(d) ?? 0) > 0 ? "bg-rose-50 text-rose-800" : "text-secondary"}`}
                  data-testid="heim-month-gaps" data-date={d}>
                  {gaps.get(d) ?? 0}
                </td>
              ))}
              <td />
            </tr>
            <tr className="border-t border-stone-200">
              <th scope="row" className="sticky left-0 z-10 bg-white p-1 text-left">Extern</th>
              {days.map((d) => (
                <td key={d} className="p-1 text-center" data-testid="heim-month-orders" data-date={d}>
                  {(orders.get(d) ?? []).join(" ")}
                </td>
              ))}
              <td />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-secondary">Stunden = Dienstlänge laut Ihren Dienstarten, ohne Pausenabzug; Abwesenheiten zählen nicht.</p>
      <MonthTargets plan={plan} people={people} personHref={personHref} />
    </section>
  );
}

// HD-3a-F3 (founder FE-135 option A): Monatssoll, geplante Stunden and Reststunden per person for the shown month, all
// read from the database (T-1). Planned = working minutes of the whole month (split shift without its pause), the
// count the rule R-m uses; the column «Std.» above stays the shown range's shift length. The warning stays in the
// person's row (AUT-240: no banner per person); one home line says when every deviation is shown.
function MonthTargets({ plan, people, personHref }: {
  plan: Plan; people: ReadonlyArray<Plan["staff"][number]>; personHref: (id: string) => string;
}) {
  if (!plan.month_targets) return null;
  const rows = people.filter((p) => p.active).map((p) => ({ p, m: monthTargetOf(plan, p.id, plan.from) }));
  const withTarget = rows.filter((r) => r.m?.target_minutes != null).length;
  const threshold = plan.institution.monthly_target_deviation_hours ?? null;
  return (
    <div className="grid gap-2 rounded-lg border border-stone-200 bg-white p-3" data-testid="heim-month-targets">
      <h3 className="font-semibold">Monatssoll {monthLabel(plan.from)}</h3>
      <p className="text-xs text-secondary">
        Monatssoll eingetragen für {withTarget} von {rows.length} aktiven Personen. Mit Monatssoll gilt es für diesen Monat
        {" "}statt des Wochenbudgets; ohne gilt das Wochenbudget (Pensum × Wochensoll). Ruhezeit, Arbeitstage in Folge,
        {" "}Schichtmodell, Abwesenheit und Doppelbelegung gelten immer. {LIMIT_MARK}.
      </p>
      {withTarget > 0 && threshold === null && (
        <p className="text-xs text-amber-950" data-testid="heim-month-targets-no-threshold">
          Abweichungsschwelle nicht gesetzt: jede Abweichung vom Vergleichswert wird angezeigt.
        </p>
      )}
      <ul className="grid gap-1 text-sm">
        {rows.map(({ p, m }) => (
          <li key={p.id} className="grid gap-0.5 border-t border-stone-100 pt-1" data-testid="heim-month-target-row" data-staff={p.display_name}>
            <span>
              <Link href={personHref(p.id)} className="underline">{p.display_name}</Link>{" "}
              <MonthTargetNumbers m={m} />
            </span>
            <MonthTargetWarning m={m} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MonthTargetNumbers({ m }: { m: MonthTarget | null }) {
  if (!m) return null;
  if (m.target_minutes == null) {
    return (
      <span className="text-secondary" data-testid="heim-month-target-none">
        kein Monatssoll: Wochenbudget gilt · {minutesAsHours(m.planned_minutes)} geplant
      </span>
    );
  }
  return (
    <span data-testid="heim-month-target-numbers">
      Soll {minutesAsHours(m.target_minutes)} · geplant {minutesAsHours(m.planned_minutes)} ·{" "}
      <span className={(m.remaining_minutes ?? 0) < 0 ? "font-semibold text-rose-800" : "font-semibold"} data-testid="heim-month-target-remaining">
        Rest {minutesAsHours(m.remaining_minutes ?? 0)}
      </span>
    </span>
  );
}

/** Founder requirement 2: a visible warning when the target deviates from the comparison value; never a changed value. */
function MonthTargetWarning({ m }: { m: MonthTarget | null }) {
  if (!m || m.target_minutes == null) return null;
  if (m.comparison_minutes == null) {
    return (
      <span className="text-xs text-secondary" data-testid="heim-month-target-no-comparison">
        Kein Vergleich möglich: Pensum oder Wochensoll nicht eingetragen.
      </span>
    );
  }
  if (!m.deviates) return null;
  return (
    <span className="text-xs font-semibold text-amber-900" data-testid="heim-month-target-deviates">
      Weicht ab: Vergleichswert aus Pensum × Wochensoll {minutesAsHours(m.comparison_minutes)} (Unterschied{" "}
      {minutesAsHours(Math.abs(m.target_minutes - m.comparison_minutes))}). Das eingetragene Monatssoll gilt; nichts wurde geändert.
    </span>
  );
}

function StaffView({ plan, back, person, personHref, prev, next }: {
  plan: Plan; back: string; person: string | undefined; personHref: (id: string) => string; prev: string; next: string;
}) {
  const planner = canPlan(plan.institution.role);
  const selected = plan.staff.find((s) => s.id === person) ?? null;
  const station = new Map(plan.stations.map((s) => [s.id, s.name]));
  return (
    <section aria-label="Mitarbeitende" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="grid content-start gap-3">
        <h2 className="text-lg font-bold">Mitarbeitende ({plan.staff.length})</h2>
        <ul className="grid gap-1" data-testid="heim-staff-list">
          {plan.staff.map((s) => (
            <li key={s.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2 text-sm ${s.id === person ? "border-emerald-800 bg-white" : "border-stone-200 bg-white"}`}>
              <Link href={personHref(s.id)} className={`underline ${s.active ? "" : "text-secondary"}`} data-testid="heim-staff-link">
                {s.display_name}
              </Link>
              <span className="text-xs text-secondary">
                {gradeLabel(s.grade)}{s.home_station_id ? ` · ${station.get(s.home_station_id) ?? ""}` : ""}{s.active ? "" : " · nicht aktiv"}
                {withoutPensumAndTarget(plan, s.id) ? <span className="font-semibold text-amber-900" data-testid="heim-staff-no-pensum"> · ohne Pensum</span> : ""}
              </span>
            </li>
          ))}
        </ul>
        {planner && (
          <form action={addStaff} className="grid gap-2 rounded-lg border border-stone-300 bg-white p-3" data-testid="heim-add-staff">
            <h3 className="font-semibold">Person hinzufügen</h3>
            <Hidden values={{ institution: plan.institution.id, back }} />
            <label className="grid gap-1 text-sm">Name (synthetisch)
              <input name="name" required minLength={2} maxLength={80} className={input} />
            </label>
            <label className="grid gap-1 text-sm">Stufe
              <select name="grade" className={input}>
                {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Stammstation
              <select name="station" className={input}>
                <option value="">keine</option>
                {plan.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <button type="submit" className={`${btnPrimary} w-fit`}>Hinzufügen</button>
          </form>
        )}
      </div>

      <div className="grid content-start gap-3">
        {!selected ? (
          <p className="text-sm">Wählen Sie eine Person, um ihren Monatsplan zu sehen.</p>
        ) : (
          <PersonPanel plan={plan} staff={selected} back={back} planner={planner} prev={prev} next={next} />
        )}
      </div>
    </section>
  );
}

function PersonPanel({ plan, staff, back, planner, prev, next }: {
  plan: Plan; staff: Plan["staff"][number]; back: string; planner: boolean; prev: string; next: string;
}) {
  const days = personPlan(plan, staff.id);
  const absences = plan.absences.filter((a) => a.staff_id === staff.id);
  const worked = days.filter((d) => !d.absent && d.shifts.some((s) => s.counts)).length;
  return (
    <div className="grid gap-3" data-testid="heim-person">
      <h2 className="text-lg font-bold">{staff.display_name} <span className="text-sm font-normal text-secondary">{gradeLabel(staff.grade)}</span></h2>
      <PeriodNav title={monthLabel(plan.from)} prev={prev} next={next} />
      <p className="text-sm" data-testid="heim-person-summary">
        {worked} Diensttage · {plannedHours(plan, staff.id)} Std. geplant · {days.filter((d) => d.absent).length} Tage abwesend
      </p>
      {planner && (
        <div className="flex flex-wrap gap-2">
          <form action={recordAbsence} className="flex flex-wrap items-end gap-2 rounded-lg border border-stone-300 bg-white p-2" data-testid="heim-absence-form">
            <Hidden values={{ institution: plan.institution.id, staff: staff.id, back }} />
            <label className="grid gap-1 text-sm">Abwesend von
              <input type="date" name="from" required className={input} />
            </label>
            <label className="grid gap-1 text-sm">bis
              <input type="date" name="to" className={input} />
            </label>
            <label className="grid gap-1 text-sm">Art
              <select name="kind" defaultValue="absent" className={input} data-testid="heim-absence-kind">
                {ABSENCE_KINDS.map((k) => <option key={k} value={k}>{absenceKindLabel(k)}</option>)}
              </select>
            </label>
            <button type="submit" className={btn}>Abwesenheit erfassen</button>
            <p className="w-full text-xs text-secondary">Ohne Grund: NAVORA fragt und speichert keinen Abwesenheitsgrund, nur die Art.</p>
          </form>
          <form action={setStaffActive}>
            <Hidden values={{ staff: staff.id, active: staff.active ? "false" : "true", back }} />
            <button type="submit" className={btn}>{staff.active ? "Nicht mehr aktiv" : "Wieder aktiv"}</button>
          </form>
        </div>
      )}
      <StaffPlanning plan={plan} staff={staff} back={back} planner={planner} />
      <PersonMonthTarget plan={plan} staff={staff} back={back} />
      {absences.length > 0 && (
        <ul className="grid gap-1 text-sm" data-testid="heim-absences">
          {absences.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400 bg-amber-50 p-2">
              <span>Abwesend {dayLabel(a.starts_on)}{a.ends_on !== a.starts_on ? ` bis ${dayLabel(a.ends_on)}` : ""}</span>
              {planner && (
                <form action={removeAbsence}>
                  <Hidden values={{ absence: a.id, back }} />
                  <button type="submit" className="min-h-11 px-2 text-xs underline">entfernen</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <ol className="grid gap-1 text-sm" data-testid="heim-person-days">
        {days.map((d) => (
          <li key={d.date} className={`flex flex-wrap gap-2 rounded-md border p-2 ${d.absent ? "border-amber-400 bg-amber-50" : d.shifts.length ? "border-stone-200 bg-white" : "border-stone-100 bg-stone-50 text-secondary"}`}
            data-testid="heim-person-day" data-date={d.date}>
            <span className="w-20 font-semibold">{dayLabel(d.date)}</span>
            {d.absent && <span className="font-semibold text-amber-900">abwesend</span>}
            {d.shifts.map((s) => (
              <span key={s.assignment_id} className={s.counts ? "" : "line-through"}>
                {s.label} {s.time} · {s.station}
                {!s.counts && !d.absent && <span className="ml-1 font-semibold text-rose-800 no-underline">zählt nicht</span>}
                {s.warning && <span className="ml-1 font-semibold text-amber-900 no-underline" data-testid="heim-person-warning">{s.warning}</span>}
              </span>
            ))}
            {!d.absent && d.shifts.length === 0 && <span>frei</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function SettingsView({ plan, back, notes, noteKey, lower, ruleLower }: {
  plan: Plan; back: string; notes: RuleNote[] | null; noteKey: string; lower: LowerRequest | null;
  /** HD-3c-0-S1 (CGR-309): the «bisher → neu» box of the plain form after would_lower or stale. */
  ruleLower: RuleLowerRequest | null;
}) {
  const cells = indexCells(plan.cells);
  return (
    <section aria-label="Einstellungen" className="grid gap-4 lg:grid-cols-2">
      <PlanningLimits plan={plan} back={back} />
      <ThresholdForm plan={plan} back={back} />
      <div className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3 lg:col-span-2">
        <WorkDaysForm plan={plan} back={back} />
      </div>
      <div className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3">
        <h2 className="text-lg font-bold">Stationen</h2>
        <ul className="grid gap-1 text-sm">{plan.stations.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
        <form action={addStation} className="flex flex-wrap gap-2">
          <Hidden values={{ institution: plan.institution.id, back }} />
          <label className="sr-only" htmlFor="station-name">Neue Station</label>
          <input id="station-name" name="name" required maxLength={60} placeholder="Neue Station" className={`${input} min-w-0 flex-1`} />
          <button type="submit" className={btn}>Hinzufügen</button>
        </form>
      </div>
      <div className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3">
        <h2 className="text-lg font-bold">Dienstarten</h2>
        <ul className="grid gap-2 text-sm" data-testid="heim-shift-types">
          {plan.shift_types.map((t) => (
            <li key={t.id} className="grid gap-1" data-testid="heim-shift-type" data-code={t.code}>
              <span>{t.code} · {t.label} <span data-testid="heim-shift-times">{shiftTimesText(t)}</span> · <span data-testid="heim-shift-class-now">Klasse: {shiftClassLabel(t.shift_class)}</span></span>
              {isSplit(t) ? <SplitHint plan={plan} t={t} /> : (
              <form action={setShiftClass} className="flex flex-wrap items-end gap-2" data-testid="heim-shift-class-form">
                <Hidden values={{ institution: plan.institution.id, shift: t.id, was_class: shownValue(t.shift_class), back }} />
                <label className="grid gap-1 text-sm">Schichtklasse {t.code}
                  <select name="class" defaultValue={t.shift_class ?? NO_CLASS} className={input} data-testid="heim-shift-class">
                    {SELECTABLE_SHIFT_CLASSES.map((c) => <option key={c} value={c}>{SHIFT_CLASS_LABEL[c]}</option>)}
                    <option value={NO_CLASS}>keine Klasse</option>
                  </select>
                </label>
                <button type="submit" className={btn} data-testid="heim-shift-class-save">Klasse speichern</button>
              </form>
              )}
            </li>
          ))}
        </ul>
        <p className="text-xs text-secondary">
          Die Klasse sagt, welche Personen eine Dienstart übernehmen dürfen (Schichtmodell). Ohne Klasse nur Personen mit
          «alle Dienste». Eine Änderung entfernt keine Einteilung; NAVORA zeigt, wie viele nicht mehr passen.
        </p>
        <form action={setShiftType} className="flex flex-wrap items-end gap-2">
          <Hidden values={{ institution: plan.institution.id, back }} />
          <label className="grid gap-1 text-sm">Kürzel<input name="code" required maxLength={12} className={`${input} w-16`} /></label>
          <label className="grid gap-1 text-sm">Name<input name="label" required maxLength={40} className={`${input} w-28`} /></label>
          <label className="grid gap-1 text-sm">von<input type="time" name="starts" required className={input} /></label>
          <label className="grid gap-1 text-sm">bis<input type="time" name="ends" required className={input} /></label>
          <button type="submit" className={btn}>Speichern</button>
        </form>
        <p className="text-xs text-secondary">Gleiches Kürzel überschreibt die Dienstart. Endet ein Dienst vor seinem Beginn, endet er am Folgetag.</p>
        <SplitShiftForm plan={plan} back={back} />
      </div>
      <RuleNotesPanel plan={plan} notes={notes} back={back} newKey={noteKey} lower={lower} />
      <div className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3 lg:col-span-2">
        <h2 className="text-lg font-bold">Mindestbesetzung (Ihre Vorgabe)</h2>
        <p className="text-xs text-secondary">
          Die Mindestbesetzung legt das Heim fest. NAVORA gibt keinen Personalschlüssel vor und prüft nur, ob Ihre Vorgabe
          im Plan erfüllt ist.
        </p>
        <div className="grid gap-2 md:grid-cols-2">
          {plan.stations.flatMap((s) =>
            plan.shift_types.map((t) => {
              const c = cells.get(`${plan.from}|${s.id}|${t.id}`);
              const asking = ruleLower && ruleLower.station === s.id && ruleLower.shift === t.id ? ruleLower : null;
              return [
                asking ? <div key={`lower-${s.id}-${t.id}`} className="md:col-span-2"><RuleLowerBox plan={plan} back={back} r={asking} /></div> : null,
                <form key={`${s.id}-${t.id}`} action={setStaffingRule} className="flex flex-wrap items-end gap-2 rounded-md border border-stone-200 p-2"
                  data-testid="heim-rule-form" data-station={s.name} data-shift={t.code} data-station-id={s.id} data-shift-id={t.id}
                  data-rule={c && c.required_total !== null ? "yes" : "no"} data-example={c?.example ? "yes" : "no"}>
                  {/* HD-3c-0-S1 (CGR-308 (b), CGR-309): the value this form shows; a lowering then asks first. */}
                  <Hidden values={{ institution: plan.institution.id, station: s.id, shift: t.id, back,
                    prev: shownRuleValue(c && c.required_total !== null ? { required_total: c.required_total, required_grade: c.required_grade, required_grade_count: c.required_grade_count } : null) }} />
                  <p className="w-full text-sm font-semibold">{s.name} · {t.label} <span className="font-normal text-secondary">({c ? requirementText(c) : "keine Vorgabe"}{c?.example ? `, ${EXAMPLE_NOTE}` : ""})</span></p>
                  <label className="grid gap-1 text-sm">Personen
                    <input type="number" name="total" min={0} max={50} required defaultValue={c?.required_total ?? ""} className={`${input} w-20`} />
                  </label>
                  <label className="grid gap-1 text-sm">davon mindestens
                    <input type="number" name="gradeCount" min={0} max={50} defaultValue={c?.required_grade_count ?? 0} className={`${input} w-20`} />
                  </label>
                  <label className="grid gap-1 text-sm">Stufe
                    <select name="grade" defaultValue={c?.required_grade ?? ""} className={input}>
                      <option value="">–</option>
                      {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                    </select>
                  </label>
                  <button type="submit" className={btn}>Speichern</button>
                </form>,
              ];
            }),
          )}
        </div>
      </div>
    </section>
  );
}

const toneClass: Record<string, string> = {
  draft: "border-stone-300 bg-stone-50",
  wait: "border-amber-300 bg-amber-50 text-amber-900",
  ok: "border-emerald-900/20 bg-emerald-50 text-emerald-900",
  alert: "border-rose-400 bg-rose-50 text-rose-800",
};

// HD-2: the external order of a cell in the words of brief HD.md §3; the database decides the state (one source).
// HD-3d-0 (founder decision 2026-11-30; ADR-240): the replacement of one shift of an absent person. Fixed rules, no AI:
// only persons who may take the shift without a warning are offered, at most three options with the external order.
// The database checks everything again on «einteilen» (institution_apply_replacement).
async function ReplacementView({ plan, date, assignmentId, weekBack }: {
  plan: Plan; date: string; assignmentId: string | undefined; weekBack: string;
}) {
  const cell = assignmentId ? plan.cells.find((c) => c.date === date && c.assigned.some((a) => a.assignment_id === assignmentId)) : undefined;
  const station = cell ? plan.stations.find((s) => s.id === cell.station_id) : undefined;
  const type = cell ? plan.shift_types.find((t) => t.id === cell.shift_type_id) : undefined;
  const person = cell && assignmentId ? absentPerson(cell, assignmentId) : null;
  const backLink = <Link href={weekBack} className={`${btn} grid w-fit place-items-center`} data-testid="heim-replacement-back">Zurück zur Woche</Link>;
  if (!cell || !station || !type || !person || !assignmentId) {
    return (
      <section aria-label="Ersatz" className="grid gap-3" data-testid="heim-replacement">
        <h2 className="text-lg font-bold">Ersatz suchen</h2>
        <p role="status" data-testid="heim-replacement-none">
          Dieser Dienst hat keine abwesende Person (mehr). Vielleicht wurde er schon ersetzt oder die Abwesenheit entfernt.
        </p>
        {backLink}
      </section>
    );
  }
  const draftPlan = await getDraftPlan(plan.institution.id, date, date);
  const input = draftPlan ? draftInputFromPlan(draftPlan, date, date) : null;
  const fresh = input?.cells.find((c) => c.date === cell.date && c.station_id === cell.station_id && c.shift_type_id === cell.shift_type_id) ?? cell;
  const options = replacementOptions(input, fresh, assignmentId, canPrepareOrder(plan, fresh));
  return (
    <section aria-label="Ersatz" className="grid max-w-2xl gap-3" data-testid="heim-replacement">
      <h2 className="text-lg font-bold" data-testid="heim-replacement-head">
        Ersatz für {person.display_name} · {type.label} {shiftTimesText(type)} · {station.name} · {dayLabel(date)}
      </h2>
      <p className="text-sm text-secondary">{REPLACEMENT_NOTE}</p>
      {fresh.order ? (
        <p role="status" data-testid="heim-replacement-has-order">
          Für diesen Dienst läuft ein externer Auftrag. Intern ersetzen geht erst, wenn Sie den Auftrag zurückziehen.
        </p>
      ) : options.result === "not_absent" ? (
        <p role="status" data-testid="heim-replacement-none">Die Person ist in diesem Dienst nicht mehr abwesend. Es gibt nichts zu ersetzen.</p>
      ) : options.result === "no_input" ? (
        <p role="alert" data-testid="heim-replacement-no-input">
          Optionen können nicht berechnet werden: Planungsgrenzen oder Sollstunden pro Woche des Heims fehlen, oder der Plan
          konnte nicht vollständig gelesen werden. Nichts wurde geändert.
        </p>
      ) : (
        <>
          <ol className="grid gap-2" data-testid="heim-replacement-options">
            {options.options.map((o, i) => {
              const shown = String(options.options.length + (options.external ? 1 : 0));
              const base = { assignment: assignmentId, absences: options.absence_ids.join(","), position: String(i + 1), shown, back: weekBack };
              if (o.kind === "move") {
                const fromStation = plan.stations.find((s) => s.id === o.from_station_id)?.name ?? "";
                const fromType = plan.shift_types.find((t) => t.id === o.from_shift_type_id);
                return (
                  <li key={`${o.from_assignment_id}|${o.refill.staff_id}`} className="grid gap-1 rounded-lg border border-stone-300 bg-white p-2"
                    data-testid="heim-replacement-option" data-kind="move">
                    <p className="font-semibold">Option {i + 1}: {o.mover.display_name} wechselt hierher, {o.refill.display_name} übernimmt ihren Dienst</p>
                    <p className="text-sm text-secondary" data-testid="heim-replacement-reason">
                      {o.mover.display_name} verlässt {fromType?.label ?? ""} {fromStation}: {personReasonText(o.mover)}. {o.refill.display_name}: {personReasonText(o.refill)}.
                    </p>
                    <form action={applyReplacement}>
                      <Hidden values={{ ...base, staff: o.mover.staff_id, from: o.from_assignment_id, refill: o.refill.staff_id }} />
                      <button type="submit" className={`${btn} w-full sm:w-fit`} data-testid="heim-replacement-apply">
                        Wechsel einteilen
                      </button>
                    </form>
                  </li>
                );
              }
              const warn = warningText(o.warnings);
              return (
                <li key={o.staff_id} className={`grid gap-1 rounded-lg border p-2 ${warn ? "border-amber-400 bg-amber-50" : "border-stone-300 bg-white"}`}
                  data-testid="heim-replacement-option" data-kind="person" data-warning={warn ? "yes" : "no"}>
                  <p className="font-semibold">Option {i + 1}: {o.display_name}</p>
                  <p className="text-sm text-secondary" data-testid="heim-replacement-reason">{personReasonText(o)}</p>
                  {warn && <p className="text-sm font-semibold text-amber-950" data-testid="heim-replacement-warning">{warn}</p>}
                  <form action={applyReplacement}>
                    <Hidden values={{ ...base, staff: o.staff_id, ...(warn ? { confirm: o.warnings.join(",") } : {}) }} />
                    <button type="submit" className={`${btn} w-full sm:w-fit`} data-testid="heim-replacement-apply">
                      {warn ? `Trotzdem einteilen: ${o.display_name}` : `${o.display_name} einteilen`}
                    </button>
                  </form>
                </li>
              );
            })}
            {options.external && (
              <li className="grid gap-1 rounded-lg border border-stone-300 bg-white p-2" data-testid="heim-replacement-external">
                <p className="font-semibold">Option {options.options.length + 1}: externer Auftrag</p>
                <p className="text-sm text-secondary">
                  Ein Team ausserhalb des Heims übernimmt den Dienst. Der Dienst von {person.display_name} bleibt im Plan, bis Sie ihn entfernen.
                </p>
                <form action={prepareGapOrder}>
                  <Hidden values={{ institution: plan.institution.id, station: cell.station_id, shift: cell.shift_type_id, date, back: weekBack }} />
                  <button type="submit" className={`${btn} w-full sm:w-fit`} data-testid="heim-replacement-order">Externen Auftrag vorbereiten</button>
                </form>
              </li>
            )}
          </ol>
          {options.options.length === 0 && (
            <p role="status" data-testid="heim-replacement-nobody">
              Keine Option im Haus: niemand kann diesen Dienst nach den Regeln des Heims übernehmen.
            </p>
          )}
          {options.missing_grade && (
            <p className="text-sm" data-testid="heim-replacement-grade">Es fehlt {gradeLabel(options.missing_grade)} in diesem Dienst.</p>
          )}
          {blockedText(options.blocked) && <p className="text-sm text-secondary" data-testid="heim-replacement-blocked">{blockedText(options.blocked)}</p>}
        </>
      )}
      {backLink}
    </section>
  );
}

const REPLACEMENT_NOTE =
  "Feste Regeln, keine KI. Angeboten wird, wer den Dienst nach den Regeln des Heims übernehmen kann (Schichtmodell, Ruhezeit, " +
  "Tage in Folge, Pensum oder Monatssoll; Arbeitszeitgesetz nicht abschliessend geprüft); Optionen mit Warnung stehen zuletzt, " +
  "eine zu kurze Ruhezeit wird nie angeboten. " +
  "Beim Einteilen prüft NAVORA alles noch einmal und gibt den Dienst der abwesenden Person frei. Eine Warnung bestätigen " +
  "Sie mit «Trotzdem einteilen». NAVORA benachrichtigt die eingeteilte Person nicht.";

function OrderBlock({ order, reviewHref, planner, withdraw, back }: {
  order: CellOrder; reviewHref: string; planner: boolean; withdraw: boolean; back: string;
}) {
  const line = orderLine(order);
  return (
    <div role="status" className={`grid gap-0.5 rounded-md border p-2 text-xs ${toneClass[line.tone]}`}
      data-testid="heim-cell-order" data-code={line.code} data-order-id={order.order_id ?? undefined}>
      <p className="font-semibold" data-testid="heim-cell-order-headline">Externer Auftrag: {line.headline}</p>
      {line.detail && <p>{line.detail}</p>}
      {line.next && <p className="font-semibold" data-testid="heim-cell-order-next">{line.next}</p>}
      {planner && order.state === "prepared" && (
        <Link href={reviewHref} className="underline" data-testid="heim-order-review-link">Prüfen und senden</Link>
      )}
      {withdraw && (
        // HD-2 slice 5: no team is offered it afterwards; a live take is released and its planned visit removed.
        <form action={withdrawGapOrder}>
          <Hidden values={{ gap: order.gap_order_id, back }} />
          <button type="submit" className="min-h-11 text-left font-semibold underline" data-testid="heim-order-withdraw">
            Auftrag zurückziehen
          </button>
        </form>
      )}
    </div>
  );
}

// HD-2: review screen of a draft. Date, shift and (for a missing grade) the grade come from the cell; the home adds its
// postcode and the activities. «Prüfen» runs preview_client_order; «Senden» runs confirm_client_order (one order path).
async function OrderReview({ plan, back, draft, weekHref, values }: {
  plan: Plan; back: string; draft: string | undefined; weekHref: string;
  values: { postcode: string | null; grade: string | null; tags: string[]; req: string[]; checked: boolean };
}) {
  const cell = cellOfDraft(plan, draft);
  if (!cell || !cell.order || cell.order.state !== "prepared") {
    return (
      <section className="grid gap-2 rounded-lg border border-stone-300 bg-white p-4" data-testid="heim-order-review-missing">
        <p>Dieser Entwurf ist nicht mehr offen.</p>
        <Link href={weekHref} className="underline">Zur Woche</Link>
      </section>
    );
  }
  const order = cell.order;
  const station = plan.stations.find((x) => x.id === cell.station_id);
  const shift = plan.shift_types.find((x) => x.id === cell.shift_type_id);
  const postcode = values.postcode ?? plan.institution.order_postcode ?? null;
  const grade = order.grade_fixed ? order.grade : values.grade;
  const choices = await getOrderChoices();
  const preview = postcode && grade && values.tags.length > 0
    ? await previewGapOrder({ gap: order.gap_order_id, postcode, grade, tags: values.tags, req: values.req })
    : null;
  const problems = preview?.result === "ok" ? (preview.preview?.problems ?? []) : (preview?.problems ?? []);
  const key = crypto.randomUUID();
  const canSend = Boolean(preview && problems.length === 0 && postcode && grade);
  // UXR-269: the line next to «Senden» comes from the same values the preview checked and the snapshot carries.
  const summary = canSend
    ? orderSendSummary({
      grade: grade!, day: dayLabel(cell.date), time: shift ? shiftTimesText(shift) : "", postcode: postcode!,
      place: choices.postcodes.find((p) => p.postcode === postcode)?.place_name ?? null, tags: values.tags, activities: choices.activities,
    })
    : null;
  // A new key per checked state remounts the form, so the boxes always start from the values that were checked.
  const formKey = `${postcode ?? ""}|${grade ?? ""}|${[...values.tags].sort().join(",")}|${values.checked ? 1 : 0}`;
  return (
    <section aria-label="Externen Auftrag prüfen" className="grid max-w-2xl gap-3 rounded-lg border border-stone-300 bg-white p-4" data-testid="heim-order-review">
      <h2 className="text-lg font-bold">Externen Auftrag prüfen</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-secondary">Dienst</dt>
        <dd data-testid="heim-order-review-shift">{dayLabel(cell.date)} · {station?.name} · {shift?.label} {shift ? shiftTimesText(shift) : ""}</dd>
        <dt className="text-secondary">Lücke</dt>
        <dd>{cellStatusText(cell)}</dd>
        {order.grade_fixed && (<><dt className="text-secondary">Stufe</dt><dd data-testid="heim-order-review-grade">{gradeLabel(order.grade)} (fehlt in diesem Dienst)</dd></>)}
      </dl>
      {/* UXR-269: one form for «Prüfen» and «Senden», so «Senden» submits the boxes exactly as shown; the server sends
          only when they equal the checked snapshot below, otherwise it asks to check again. Works without a script. */}
      <form key={formKey} className="grid gap-3" action={checkGapOrder}>
        <Hidden values={{ gap: order.gap_order_id, date: cell.date, back }} />
        {order.grade_fixed && grade && <input type="hidden" name="grade" value={grade} />}
        {values.req.map((t) => <input key={t} type="hidden" name="req" value={t} />)}
        <label className="grid gap-1 text-sm">
          <span className="font-semibold">Postleitzahl des Heims</span>
          <select name="postcode" defaultValue={postcode ?? ""} className={input} data-testid="heim-order-postcode">
            <option value="">Bitte wählen</option>
            {choices.postcodes.map((p) => <option key={p.postcode} value={p.postcode}>{p.postcode} {p.place_name}</option>)}
          </select>
        </label>
        {!order.grade_fixed && (
          <label className="grid gap-1 text-sm">
            <span className="font-semibold">Stufe</span>
            <select name="grade" defaultValue={grade ?? ""} className={input} data-testid="heim-order-grade">
              <option value="">Bitte wählen</option>
              {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </label>
        )}
        <fieldset className="grid gap-1 text-sm">
          <legend className="font-semibold">Tätigkeiten</legend>
          {values.tags.length > 0 && !values.checked && (
            <p className="text-xs text-secondary" data-testid="heim-order-prefill-hint">Vorbelegt wie beim letzten Auftrag dieser Station; bitte prüfen.</p>
          )}
          <div className="grid gap-1 sm:grid-cols-2">
            {choices.activities.map((a) => (
              <label key={a.code} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name="tag" value={a.code} defaultChecked={values.tags.includes(a.code)} data-testid="heim-order-tag" />
                <span>{a.code} · {a.label_de}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className={btn} data-testid="heim-order-check">Prüfen</button>
        {preview && (
          problems.length === 0 ? (
            <p role="status" className="rounded-md border border-emerald-900/20 bg-emerald-50 p-2 text-sm" data-testid="heim-order-sentence">
              {preview.preview?.sentence}
            </p>
          ) : (
            <ul role="alert" className="grid gap-1 rounded-md border border-rose-300 bg-rose-50 p-2 text-sm text-rose-800" data-testid="heim-order-problems">
              {problems.map((p) => <li key={p}>{messageText(p)?.text ?? p}</li>)}
            </ul>
          )
        )}
        {canSend && (
          <div className="grid gap-2">
            <Hidden values={{ key, checked_postcode: postcode!, checked_grade: grade! }} />
            {values.tags.map((t) => <input key={t} type="hidden" name="checked_tag" value={t} />)}
            <p className="break-words text-sm" data-testid="heim-order-send-summary">{summary}</p>
            <button type="submit" formAction={sendGapOrder} className={`${btnPrimary} justify-self-start`} data-testid="heim-order-send">
              Senden: Angebot an alle passenden Teams
            </button>
          </div>
        )}
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={discardGapOrder}>
          <Hidden values={{ gap: order.gap_order_id, back }} />
          <button type="submit" className={btn} data-testid="heim-order-discard">Verwerfen</button>
        </form>
        <Link href={weekHref} className={`${btn} grid place-items-center`}>Zur Woche</Link>
      </div>
    </section>
  );
}

function DraftButton({ href }: { href: string }) {
  return (
    <Link href={href} data-testid="heim-draft-start"
      className="grid min-h-11 place-items-center rounded-lg border border-emerald-800 bg-emerald-800 px-3 text-sm font-semibold text-white">
      Plan vorschlagen
    </Link>
  );
}

// HD-3a slice 4 (brief HD.md §5b; ADR-224 rev. 2): «Plan vorschlagen» for the shown week or month. The solver runs here
// on the server on this home's plan (`institution_plan`, also the weeks around the period it needs for the rules) and
// saves nothing. «Übernehmen» sends exactly the rows shown here (T-1) with one apply id; the database checks each row
// again and refuses what no longer fits. Fixed, checkable rules, no AI.
async function DraftProposal({ institutionId, period, date, today, back, limitsHref, personHref }: {
  institutionId: string; period: DraftPeriod; date: string; today: string; back: string;
  /** FE-128: «Kein Vorschlag» points at the limit fields; null for a planner (only the lead sets them). */
  limitsHref: string | null; personHref: (id: string) => string;
}) {
  const { from, to } = draftPeriodRange(period, date);
  const title = period === "woche" ? weekTitle(from, to, today) : monthLabel(from);
  const plan = await getDraftPlan(institutionId, from, to);
  const head = (
    <>
      <h2 className="text-lg font-bold">Planvorschlag · {title}</h2>
      <p className="text-xs text-secondary" data-testid="heim-draft-mark">
        {DRAFT_MARK} · {WORKING_TIME_LAW_MARK} · Noch nicht gespeichert: erst «Übernehmen» teilt ein.
      </p>
    </>
  );
  const cancel = <Link href={back} className={`${btn} grid place-items-center`} data-testid="heim-draft-cancel">Zurück zum Plan</Link>;
  if (!plan) {
    return <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">{head}<p role="alert">Der Plan konnte nicht geladen werden.</p>{cancel}</section>;
  }
  const input = draftInputFromPlan(plan, from, to);
  const timed = input ? timedDraft(input) : null;
  const result = timed?.result ?? null;
  const ms = timed?.ms ?? 0;
  if (!result || result.result !== "ok") {
    const why = !result
      ? "Ruhezeit oder Arbeitstage in Folge des Heims fehlen, oder eine Angabe passt nicht zu dieser App-Version."
      : "Das Wochensoll des Heims (Stunden pro Woche bei 100 %) ist nicht eingetragen.";
    return (
      <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
        {head}
        <p role="alert" data-testid="heim-draft-none">Kein Vorschlag: {why}</p>
        {limitsHref ? (
          <Link href={limitsHref} className={`${btnPrimary} grid w-fit place-items-center`} data-testid="heim-draft-limits-link">
            Planungsgrenzen eintragen
          </Link>
        ) : (
          <p className="text-sm" data-testid="heim-draft-limits-lead">Diese Werte trägt die Heimleitung ein (Einstellungen · Planungsgrenzen).</p>
        )}
        {cancel}
      </section>
    );
  }
  const rows = sortRows(result.rows, plan);
  const gaps = sortGaps(result.gaps, plan);
  const station = new Map(plan.stations.map((s) => [s.id, s]));
  const shift = new Map(plan.shift_types.map((t) => [t.id, t]));
  const person = new Map(plan.staff.map((s) => [s.id, s]));
  const shiftText = (id: string) => {
    const t = shift.get(id);
    return t ? `${t.label} ${shiftTimesText(t)}` : "";
  };
  const days = daysBetween(from, to).filter((d) => rows.some((r) => r.date === d) || gaps.some((g) => g.date === d));
  const unmet = result.wishes.unmet;
  // FE-128: persons without Pensum are never planned automatically (R-b); the lead and the planner see who and go to
  // exactly that field.
  // HD-3a-F3: a person with a monthly target in a month of the period is planned by that target (R-m).
  const hasTarget = (id: string) => (plan.month_targets ?? []).some((m) => m.staff_id === id && m.target_minutes != null
    && m.month <= to && m.month >= `${from.slice(0, 7)}-01`);
  const noPensum = plan.staff.filter((s) => s.active && s.pensum_pct == null && !hasTarget(s.id));
  return (
    <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
      {head}
      <p className="font-semibold" data-testid="heim-draft-summary">
        {rows.length} {rows.length === 1 ? "Dienst" : "Dienste"} vorgeschlagen · {gaps.length} {gaps.length === 1 ? "Lücke bleibt" : "Lücken bleiben"}
        {" "}· berechnet in {ms} ms
      </p>
      {noPensum.length > 0 && (
        <div className="grid gap-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-draft-no-pensum">
          <p>
            {noPensum.length} {noPensum.length === 1 ? "Person wird" : "Personen werden"} nicht automatisch eingeteilt, weil weder
            Pensum noch Monatssoll eingetragen ist:
          </p>
          <ul className="flex flex-wrap gap-2">
            {noPensum.map((s) => (
              <li key={s.id}>
                <Link href={personHref(s.id)} className="inline-grid min-h-11 place-items-center underline" data-testid="heim-draft-no-pensum-link">
                  {s.display_name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.wishes.total > 0 && (
        <p className="text-sm" data-testid="heim-draft-wishes">
          Wünsche: {result.wishes.met} von {result.wishes.total} erfüllt.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {rows.length > 0 && (
          <form action={applyDraft}>
            <Hidden values={{ institution: plan.institution.id, apply: newApplyId(), rows: rowsFormValue(rows), back }} />
            <button type="submit" data-testid="heim-draft-apply"
              className="min-h-11 rounded-lg border border-emerald-800 bg-emerald-800 px-3 text-sm font-semibold text-white">
              Vorschlag übernehmen ({rows.length} {rows.length === 1 ? "Dienst" : "Dienste"})
            </button>
          </form>
        )}
        {cancel}
      </div>
      {rows.length === 0 && gaps.length === 0 && <p data-testid="heim-draft-empty">Nichts vorzuschlagen: Jeder Dienst mit Vorgabe ist besetzt.</p>}
      {days.map((d) => (
        <details key={d} open={period === "woche"} className="rounded-lg border border-stone-200 bg-white p-2" data-testid="heim-draft-day" data-date={d}>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{dayLabel(d)}</summary>
          <ul className="grid gap-1 text-sm">
            {rows.filter((r) => r.date === d).map((r) => {
              const p = person.get(r.staff_id);
              return (
                <li key={`${r.staff_id}-${r.station_id}-${r.shift_type_id}`} data-testid="heim-draft-row"
                  data-station={station.get(r.station_id)?.name} data-shift={shift.get(r.shift_type_id)?.code}>
                  <span className="font-semibold">Neu:</span> {station.get(r.station_id)?.name} · {shiftText(r.shift_type_id)} · {p?.display_name} ({gradeLabel(p?.grade ?? null)})
                </li>
              );
            })}
            {gaps.filter((g) => g.date === d).map((g) => (
              <li key={`gap-${g.station_id}-${g.shift_type_id}`} className="text-rose-800" data-testid="heim-draft-gap"
                data-station={station.get(g.station_id)?.name} data-shift={shift.get(g.shift_type_id)?.code}>
                <span className="font-semibold">Lücke:</span> {station.get(g.station_id)?.name} · {shiftText(g.shift_type_id)} · {gapReasonText(g, gradeLabel)}
              </li>
            ))}
          </ul>
        </details>
      ))}
      {unmet.length > 0 && (
        <details className="rounded-lg border border-stone-200 bg-white p-2" data-testid="heim-draft-unmet">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{unmet.length} {unmet.length === 1 ? "Wunsch" : "Wünsche"} nicht erfüllt</summary>
          <ul className="grid gap-1 text-sm">
            {unmet.map((w) => (
              <li key={`${w.staff_id}-${w.date}-${w.kind}-${w.shift_type_id ?? ""}`}>
                {dayLabel(w.date)} · {person.get(w.staff_id)?.display_name} · {w.kind === "off" ? "frei" : shiftText(w.shift_type_id ?? "")}: {unmetWishReasonText(w)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

// HD-3b (brief docs/agents/briefs/HD-3b.md scope (1)): «Plan vorschlagen» for a week is a POST: the server computes the
// proposal once (optimizer with the class guard against greedy), the database records it, and the page reads it back.
function ProposeButton({ institutionId, date, back, secondary = false }: { institutionId: string; date: string; back: string; secondary?: boolean }) {
  return (
    <form action={proposePlan}>
      <Hidden values={{ institution: institutionId, date, back }} />
      <button type="submit" data-testid="heim-draft-start"
        className={secondary ? `${btn} grid place-items-center`
          : "grid min-h-11 place-items-center rounded-lg border border-emerald-800 bg-emerald-800 px-3 text-sm font-semibold text-white"}>
        Plan vorschlagen
      </button>
    </form>
  );
}

/**
 * FE-128 / HD-3a-F3: persons without Pensum and without a monthly target are never planned automatically; the lead and
 * the planner see who and go to exactly that field. Read from the plan only (no solver), so the week view shows it
 * before and after «Plan vorschlagen».
 */
function NoPensumBlock({ plan, from, to, personHref }: { plan: Plan; from: string; to: string; personHref: (id: string) => string }) {
  const hasTarget = (id: string) => (plan.month_targets ?? []).some((m) => m.staff_id === id && m.target_minutes != null
    && m.month <= to && m.month >= `${from.slice(0, 7)}-01`);
  const noPensum = plan.staff.filter((x) => x.active && x.pensum_pct == null && !hasTarget(x.id));
  if (noPensum.length === 0) return null;
  return (
    <div className="grid gap-1 rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-draft-no-pensum">
      <p>
        {noPensum.length} {noPensum.length === 1 ? "Person wird" : "Personen werden"} nicht automatisch eingeteilt, weil weder
        Pensum noch Monatssoll eingetragen ist:
      </p>
      <ul className="flex flex-wrap gap-2">
        {noPensum.map((x) => (
          <li key={x.id}>
            <Link href={personHref(x.id)} className="inline-grid min-h-11 place-items-center underline" data-testid="heim-draft-no-pensum-link">
              {x.display_name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** «Kein Vorschlag» with the next step (FE-128), shared by the week and the month view. */
function NoDraft({ head, result, limitsHref, cancel }: {
  head: React.ReactNode; result: DraftResult | null; limitsHref: string | null; cancel: React.ReactNode;
}) {
  const why = !result
    ? "Ruhezeit oder Arbeitstage in Folge des Heims fehlen, oder eine Angabe passt nicht zu dieser App-Version."
    : "Das Wochensoll des Heims (Stunden pro Woche bei 100 %) ist nicht eingetragen.";
  return (
    <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
      {head}
      <p role="alert" data-testid="heim-draft-none">Kein Vorschlag: {why}</p>
      {limitsHref ? (
        <Link href={limitsHref} className={`${btnPrimary} grid w-fit place-items-center`} data-testid="heim-draft-limits-link">
          Planungsgrenzen eintragen
        </Link>
      ) : (
        <p className="text-sm" data-testid="heim-draft-limits-lead">Diese Werte trägt die Heimleitung ein (Einstellungen · Planungsgrenzen).</p>
      )}
      {cancel}
    </section>
  );
}

// HD-3b scope (1), (2), (5), (6): the stored proposal of a week. The page reads it back (`institution_draft_proposal`)
// and never runs the solver while rendering, so a reload shows the same rows. Each row can be changed or removed and
// each open place filled by hand (one select each, 390 px); the select offers only persons the one rule source allows
// there, and the database stays the judge of every hard rule at «übernehmen». «Vorschlag laut App» (AUT-268).
async function StoredProposalView({ institutionId, date, today, proposalId, self, back, limitsHref, personHref }: {
  institutionId: string; date: string; today: string; proposalId: string | null;
  /** This view without a proposal id (the form returns here on a refusal). */
  self: string;
  /** The week plan. */
  back: string;
  limitsHref: string | null; personHref: (id: string) => string;
}) {
  const { from, to } = draftPeriodRange("woche", date);
  const title = weekTitle(from, to, today);
  // UXR-343: «Noch nicht eingeteilt …» only on the view that offers «übernehmen»; UXR-339: when the proposal was made.
  const headOf = (offers: boolean, made: string | null = null) => (
    <>
      <h2 className="text-lg font-bold">Planvorschlag · {title}</h2>
      <p className="text-xs text-secondary" data-testid="heim-draft-mark">
        {DRAFT_MARK} · {WORKING_TIME_LAW_MARK} · Vorschlag laut App, gespeichert.
        {offers ? " Noch nicht eingeteilt: erst «Übernehmen» teilt ein." : ""}
      </p>
      {made && <p className="text-xs text-secondary" data-testid="heim-draft-made">{made}. Spätere Änderungen im Plan prüft die Datenbank beim Übernehmen.</p>}
    </>
  );
  const head = headOf(false);
  const cancel = <Link href={back} className={`${btn} grid place-items-center`} data-testid="heim-draft-cancel">Zurück zum Plan</Link>;
  const plan = await getDraftPlan(institutionId, from, to);
  if (!plan) {
    return <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">{head}<p role="alert">Der Plan konnte nicht geladen werden.</p>{cancel}</section>;
  }
  const input = draftInputFromPlan(plan, from, to);
  // Only the fail-closed input checks here (no solver): limits and the weekly target.
  const check = input ? (input.limits.fullTimeMinutesPerWeek === null ? buildDraft(input) : null) : null;
  if (!input || check) return <NoDraft head={head} result={check} limitsHref={limitsHref} cancel={cancel} />;
  const stored = proposalId ? await getDraftProposal(institutionId, proposalId) : null;
  const again = <ProposeButton institutionId={institutionId} date={from} back={self} />;
  const made = stored ? proposedAtText(stored.created_at) : null;
  if (!stored || stored.from !== from) {
    return (
      <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
        {head}
        {proposalId && <p role="alert" data-testid="heim-draft-missing">Dieser Vorschlag ist nicht mehr vorhanden.</p>}
        <NoPensumBlock plan={plan} from={from} to={to} personHref={personHref} />
        <div className="flex flex-wrap gap-2">{again}{cancel}</div>
      </section>
    );
  }
  if (stored.applied) {
    return (
      <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
        {headOf(false, made)}
        <p data-testid="heim-draft-applied">Dieser Vorschlag wurde schon übernommen. Für Änderungen bitte neu vorschlagen.</p>
        <div className="flex flex-wrap gap-2">{again}{cancel}</div>
      </section>
    );
  }
  // Review 7267669143 (3): an older proposal of this week (another tab, the browser history) is shown as replaced; it
  // offers no «übernehmen» (the database refuses it too, proposal_superseded) and links to the newest one.
  if (stored.newer_proposal_id) {
    return (
      <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft">
        {headOf(false, made)}
        <p role="status" data-testid="heim-draft-superseded">
          Für diese Woche gibt es einen neueren Vorschlag. Dieser hier kann nicht mehr übernommen werden.
        </p>
        {/* UXR-340: the next step is the only primary action; a new proposal would replace the newer one too. */}
        <div className="flex flex-wrap gap-2">
          <Link href={withProposal(self, from, stored.newer_proposal_id)} className={`${btnPrimary} grid place-items-center`}
            data-testid="heim-draft-newest">Neuesten Vorschlag öffnen</Link>
          <ProposeButton institutionId={institutionId} date={from} back={self} secondary />
          {cancel}
        </div>
      </section>
    );
  }
  const described = describeStored(input, stored);
  if (described.result !== "ok") return <NoDraft head={head} result={described} limitsHref={limitsHref} cancel={cancel} />;
  const shownRows = sortRows(stored.rows, plan);
  const gaps = sortGaps(described.gaps, plan);
  const places = openPlaces(gaps);
  const choices = handChoices(input, stored.rows, places);
  // CGR-301 (b): the grade each row's cell and each open place still needs; an option without it is marked.
  const rowNeeds = rowGradeNeeds(input, stored.rows);
  const placeNeeds = placeGradeNeeds(gaps, places);
  const indexOf = new Map(stored.rows.map((r, i) => [`${r.date}|${r.station_id}|${r.shift_type_id}|${r.staff_id}`, i]));
  const station = new Map(plan.stations.map((x) => [x.id, x]));
  const shift = new Map(plan.shift_types.map((t) => [t.id, t]));
  const person = new Map(plan.staff.map((x) => [x.id, x]));
  const shiftText = (id: string) => {
    const t = shift.get(id);
    return t ? `${t.label} ${shiftTimesText(t)}` : "";
  };
  const personText = (id: string) => {
    const p = person.get(id);
    return p ? `${p.display_name} (${gradeLabel(p.grade ?? null)})` : "";
  };
  const optionText = (id: string, need: string | null) =>
    withoutGrade(need, person.get(id)?.grade ?? null) ? `${personText(id)} · ${WITHOUT_GRADE_MARK}` : personText(id);
  const days = daysBetween(from, to).filter((d) => shownRows.some((r) => r.date === d) || gaps.some((g) => g.date === d));
  const unmet = described.wishes.unmet;
  const n = stored.rows.length;
  // UXR-334: several places of one cell get «Platz k von n» (rows first, then open places), so every select has its own name.
  const cellOf = (c: { date: string; station_id: string; shift_type_id: string }) => `${c.date}|${c.station_id}|${c.shift_type_id}`;
  const slotOf = new Map<string, string>();
  for (const key of new Set([...shownRows.map(cellOf), ...places.map(cellOf)])) {
    const own = [...shownRows.filter((r) => cellOf(r) === key).map((r) => `r:${r.staff_id}`), ...places.filter((p) => cellOf(p) === key).map((p) => `p:${p.key}`)];
    own.forEach((id, k) => slotOf.set(`${key}|${id}`, own.length > 1 ? ` (Platz ${k + 1} von ${own.length})` : ""));
  }
  const canApply = n > 0 || places.some((p) => (choices.places.get(p.key) ?? []).length > 0);
  const select = "min-h-11 w-full min-w-0 rounded-lg border border-stone-400 bg-white px-2 text-sm";
  return (
    <section aria-label="Planvorschlag" className="grid gap-3" data-testid="heim-draft" data-proposal={stored.id}>
      {headOf(true, made)}
      {/* UXR-338 (a): the compute time stays in the log and the stored proposal, not in the lead's first line. */}
      <p className="font-semibold" data-testid="heim-draft-summary">
        {n} {n === 1 ? "Dienst" : "Dienste"} vorgeschlagen · {gaps.length} {gaps.length === 1 ? "Lücke bleibt" : "Lücken bleiben"}
      </p>
      {stored.class_held && (
        <p className="text-sm" data-testid="heim-draft-class-held">{CLASS_HELD_TEXT}</p>
      )}
      <NoPensumBlock plan={plan} from={from} to={to} personHref={personHref} />
      {described.wishes.total > 0 && (
        <p className="text-sm" data-testid="heim-draft-wishes">Wünsche: {described.wishes.met} von {described.wishes.total} erfüllt.</p>
      )}
      {n === 0 && gaps.length === 0 && <p data-testid="heim-draft-empty">Nichts vorzuschlagen: Jeder Dienst mit Vorgabe ist besetzt.</p>}
      <form action={applyProposal} className="grid gap-3">
        <Hidden values={{ institution: institutionId, proposal: stored.id, back: self }} />
        {/* UXR-335: the one primary action also before the day list (same form). UXR-336: no count the edits could falsify. */}
        {canApply && (
          <button type="submit" data-testid="heim-draft-apply-top" className={`${btnPrimary} w-fit`}>Vorschlag übernehmen</button>
        )}
        {/* CGR-301 (b): the note no longer implies that the grade fits. */}
        <p className="text-xs text-secondary" data-testid="heim-draft-edit-note">
          Sie können jede Zeile ändern oder entfernen und offene Plätze von Hand besetzen. Die Auswahl zeigt nur Personen, die
          dort nach den Planungsregeln des Heims eingeteilt werden dürfen. Die Stufe prüft die Auswahl nicht: Wer die Stufe
          nicht hat, die der Dienst noch braucht, ist mit «{WITHOUT_GRADE_MARK}» markiert. Beim Übernehmen prüft die Datenbank
          jede Zeile noch einmal.
        </p>
        {days.map((d) => (
          <details key={d} open className="rounded-lg border border-stone-200 bg-white p-2" data-testid="heim-draft-day" data-date={d}>
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">{dayLabel(d)}</summary>
            <ul className="grid gap-1 text-sm">
              {shownRows.filter((r) => r.date === d).map((r) => {
                const i = indexOf.get(`${r.date}|${r.station_id}|${r.shift_type_id}|${r.staff_id}`)!;
                const options = choices.rows[i] ?? [r.staff_id];
                const where = `${station.get(r.station_id)?.name ?? ""} · ${shiftText(r.shift_type_id)}${slotOf.get(`${cellOf(r)}|r:${r.staff_id}`) ?? ""}`;
                // UXR-335: one item per row (the select is the row); UXR-334: its name says day, station and shift.
                return (
                  <li key={`row-${i}`} data-testid="heim-draft-row" className="pb-1"
                    data-station={station.get(r.station_id)?.name} data-shift={shift.get(r.shift_type_id)?.code}
                    data-person={person.get(r.staff_id)?.display_name}>
                    <label className="grid gap-1">
                      <span className="text-sm"><span className="font-semibold">Neu:</span> {where}</span>
                      <select name={`r${i}`} defaultValue={r.staff_id} className={select} data-testid="heim-draft-row-select"
                        aria-label={`Person für ${dayLabel(d)} · ${where}`}>
                        {options.map((id) => <option key={id} value={id}>{optionText(id, rowNeeds[i] ?? null)}</option>)}
                        <option value="">— Dienst entfernen —</option>
                      </select>
                    </label>
                  </li>
                );
              })}
              {gaps.filter((g) => g.date === d).map((g) => {
                const mine = places.filter((p) => p.date === g.date && p.station_id === g.station_id && p.shift_type_id === g.shift_type_id);
                return [
                  <li key={`gap-${g.station_id}-${g.shift_type_id}`} className="text-rose-800" data-testid="heim-draft-gap"
                    data-station={station.get(g.station_id)?.name} data-shift={shift.get(g.shift_type_id)?.code}>
                    <span className="font-semibold">Lücke:</span> {station.get(g.station_id)?.name} · {shiftText(g.shift_type_id)} · {gapReasonText(g, gradeLabel)}
                  </li>,
                  ...mine.map((p) => {
                    const k = places.indexOf(p);
                    const options = choices.places.get(p.key) ?? [];
                    if (options.length === 0) return null;
                    return (
                      <li key={`place-${k}`} data-testid="heim-draft-place" className="pb-1">
                        <input type="hidden" name={`pc${k}`} value={`${p.date}|${p.station_id}|${p.shift_type_id}`} />
                        <label className="grid gap-1 text-xs text-secondary">
                          Person eintragen
                          <select name={`p${k}`} defaultValue="" className={select} data-testid="heim-draft-place-select"
                            aria-label={`Person eintragen für ${dayLabel(d)} · ${station.get(p.station_id)?.name ?? ""} · ${shiftText(p.shift_type_id)}${slotOf.get(`${cellOf(p)}|p:${p.key}`) ?? ""}`}>
                            <option value="">— offen lassen —</option>
                            {options.map((id) => <option key={id} value={id}>{optionText(id, placeNeeds.get(p.key) ?? null)}</option>)}
                          </select>
                        </label>
                      </li>
                    );
                  }),
                ];
              })}
            </ul>
          </details>
        ))}
        <div className="flex flex-wrap gap-2">
          {canApply && (
            <button type="submit" data-testid="heim-draft-apply"
              className="min-h-11 rounded-lg border border-emerald-800 bg-emerald-800 px-3 text-sm font-semibold text-white">
              Vorschlag übernehmen
            </button>
          )}
          {cancel}
        </div>
      </form>
      {unmet.length > 0 && (
        <details className="rounded-lg border border-stone-200 bg-white p-2" data-testid="heim-draft-unmet">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">{unmet.length} {unmet.length === 1 ? "Wunsch" : "Wünsche"} nicht erfüllt</summary>
          <ul className="grid gap-1 text-sm">
            {unmet.map((w) => (
              <li key={`${w.staff_id}-${w.date}-${w.kind}-${w.shift_type_id ?? ""}`}>
                {dayLabel(w.date)} · {person.get(w.staff_id)?.display_name} · {w.kind === "off" ? "frei" : shiftText(w.shift_type_id ?? "")}: {unmetWishReasonText(w)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

// HD-3a FE-128 (brief HD.md §5b, PO amendment 2026-11-25 10:39): the home's planning limits, lead only (this view is
// the lead's). Every field carries the mark that the value is the home's and not checked against the law. NAVORA fills
// in no value; the weekly target «nicht eingetragen» is an explicit choice (the draft then fails closed).
function PlanningLimits({ plan, back }: { plan: Plan; back: string }) {
  const i = plan.institution;
  const weekly = i.weekly_target_hours ?? null;
  return (
    <form action={setPlanningLimits} id="heim-limits" className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3 lg:col-span-2"
      data-testid="heim-limits-form">
      <h2 className="text-lg font-bold">Planungsgrenzen</h2>
      <p className="text-xs text-secondary" data-testid="heim-limits-mark">{LIMIT_MARK}. Der Planvorschlag braucht alle drei Werte.</p>
      <Hidden values={{
        institution: i.id, back,
        was_rest: shownValue(i.min_rest_hours), was_days: shownValue(i.max_consecutive_days), was_weekly: shownValue(weekly),
      }} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">Ruhezeit (Stunden)
          <input name="rest" inputMode="numeric" defaultValue={i.min_rest_hours ?? ""} required className={`${input} w-24`} data-testid="heim-limits-rest" />
        </label>
        <label className="grid gap-1 text-sm">Arbeitstage in Folge (höchstens)
          <input name="days" inputMode="numeric" defaultValue={i.max_consecutive_days ?? ""} required className={`${input} w-24`} data-testid="heim-limits-days" />
        </label>
        <fieldset className="grid gap-1 text-sm">
          <legend>Wochensoll bei 100 % (Stunden)</legend>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 items-center gap-1">
              <input type="radio" name="weekly_choice" value="wert" defaultChecked={weekly !== null} data-testid="heim-limits-weekly-value" /> Wert
            </label>
            <input name="weekly" inputMode="decimal" aria-label="Wochensoll in Stunden" defaultValue={weekly === null ? "" : String(weekly).replace(".", ",")}
              className={`${input} w-24`} data-testid="heim-limits-weekly" />
            <label className="flex min-h-11 items-center gap-1">
              <input type="radio" name="weekly_choice" value={NOT_ENTERED} data-testid="heim-limits-weekly-none" /> nicht eingetragen
            </label>
          </div>
        </fieldset>
        <button type="submit" className={btnPrimary} data-testid="heim-limits-save">Grenzen speichern</button>
      </div>
      <p className="text-sm" data-testid="heim-limits-now">
        Jetzt: Ruhezeit {i.min_rest_hours ?? "nicht eingetragen"}{i.min_rest_hours != null ? " h" : ""} · Arbeitstage in Folge {i.max_consecutive_days ?? "nicht eingetragen"} ·
        Wochensoll {weekly === null ? "nicht eingetragen" : `${String(weekly).replace(".", ",")} h`}
      </p>
    </form>
  );
}

// HD-3s (brief HD-3s.md scope 1): a shift type with two blocks on one day. The screen checks V1-V5 with the same codes
// as the database; the database checks again. No minimum or maximum pause (none given).
function SplitShiftForm({ plan, back }: { plan: Plan; back: string }) {
  return (
    <form action={setSplitShiftType} className="grid gap-2 rounded-md border border-stone-200 p-2" data-testid="heim-split-form">
      <h3 className="text-base font-semibold">Geteilter Dienst (zwei Blöcke)</h3>
      <Hidden values={{ institution: plan.institution.id, back }} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm">Kürzel<input name="code" required maxLength={12} className={`${input} w-16`} data-testid="heim-split-code" /></label>
        <label className="grid gap-1 text-sm">Name<input name="label" required maxLength={40} className={`${input} w-32`} data-testid="heim-split-label" /></label>
      </div>
      <fieldset className="flex flex-wrap items-end gap-2">
        <legend className="text-sm">Block 1</legend>
        <label className="grid gap-1 text-sm">von<input type="time" name="b1_starts" required className={input} data-testid="heim-split-b1-starts" /></label>
        <label className="grid gap-1 text-sm">bis<input type="time" name="b1_ends" required className={input} data-testid="heim-split-b1-ends" /></label>
      </fieldset>
      <fieldset className="flex flex-wrap items-end gap-2">
        <legend className="text-sm">Block 2</legend>
        <label className="grid gap-1 text-sm">von<input type="time" name="b2_starts" required className={input} data-testid="heim-split-b2-starts" /></label>
        <label className="grid gap-1 text-sm">bis<input type="time" name="b2_ends" required className={input} data-testid="heim-split-b2-ends" /></label>
      </fieldset>
      <button type="submit" className={`${btn} justify-self-start`} data-testid="heim-split-save">Geteilten Dienst speichern</button>
      <p className="text-xs text-secondary">
        Ein Arbeitstag mit zwei Blöcken am selben Tag. Die Pause zählt nicht als Arbeitszeit; die Ruhezeit beginnt nach
        Block 2. Nur für Personen mit «alle Dienste» oder «kein Nachtdienst». {WORKING_TIME_LAW_MARK}.
      </p>
    </form>
  );
}

// HD-3s S5: the daily target (weekly target ÷ working days per week) next to a split shift: a hint, never a block.
function SplitHint({ plan, t }: { plan: Plan; t: Plan["shift_types"][number] }) {
  const minutes = shiftMinutes(plan.from, { ...t, shift_class: "split" });
  const hint = dailyTargetHint(minutes, plan.institution.weekly_target_hours, plan.institution.work_days_per_week ?? 5);
  return (
    <p className="text-xs text-secondary" data-testid="heim-split-hint">
      {hint ? dailyTargetText(minutes, hint) : plan.institution.weekly_target_hours == null
        ? "Kein Wochensoll eingetragen: kein Hinweis zum Soll pro Tag."
        : "Arbeitszeit entspricht dem Soll pro Tag."}
    </p>
  );
}

// HD-3s S5: «Arbeitstage pro Woche» of the home (default 5); only for the daily target hint.
function WorkDaysForm({ plan, back }: { plan: Plan; back: string }) {
  const days = plan.institution.work_days_per_week ?? 5;
  return (
    <form action={setWorkDaysPerWeek} className="flex flex-wrap items-end gap-2" data-testid="heim-workdays-form">
      <Hidden values={{ institution: plan.institution.id, back }} />
      <label className="grid gap-1 text-sm">Arbeitstage pro Woche (für das Soll pro Tag)
        <input name="work_days" inputMode="numeric" defaultValue={String(days)} required className={`${input} w-20`} data-testid="heim-workdays" />
      </label>
      <button type="submit" className={btn} data-testid="heim-workdays-save">Speichern</button>
      <p className="w-full text-xs text-secondary" data-testid="heim-workdays-now">
        Jetzt: {days} Arbeitstage. Soll pro Tag = Wochensoll ÷ Arbeitstage; nur ein Hinweis, keine Sperre.
      </p>
    </form>
  );
}

// HD-3a FE-128: Pensum and shift model of one person; the lead and the planner change them, everyone with access reads
// them. «Pensum nicht eingetragen» is an explicit choice: the person is then not planned automatically (R-b).
function StaffPlanning({ plan, staff, back, planner }: { plan: Plan; staff: Plan["staff"][number]; back: string; planner: boolean }) {
  const pensum = staff.pensum_pct ?? null;
  const model = staff.shift_model ?? "any";
  const now = (
    <p className="text-sm" data-testid="heim-staff-planning-now">
      Pensum {pensum === null ? "nicht eingetragen" : `${pensum} %`} · Schichtmodell {shiftModelLabel(model)}
    </p>
  );
  if (!planner) return <div id="heim-staff-planning">{now}</div>;
  return (
    <form action={setStaffPlanning} id="heim-staff-planning" className="grid gap-2 rounded-lg border border-stone-300 bg-white p-2" data-testid="heim-staff-planning-form">
      <h3 className="font-semibold">Planung dieser Person</h3>
      {now}
      <Hidden values={{ institution: plan.institution.id, staff: staff.id, was_pensum: shownValue(pensum), was_model: shownValue(staff.shift_model), back }} />
      <div className="flex flex-wrap items-end gap-3">
        <fieldset className="grid gap-1 text-sm">
          <legend>Pensum (%)</legend>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-h-11 items-center gap-1">
              <input type="radio" name="pensum_choice" value="wert" defaultChecked={pensum !== null} data-testid="heim-staff-pensum-value" /> Wert
            </label>
            <input name="pensum" inputMode="numeric" aria-label="Pensum in Prozent" defaultValue={pensum ?? ""} className={`${input} w-20`} data-testid="heim-staff-pensum" />
            <label className="flex min-h-11 items-center gap-1">
              <input type="radio" name="pensum_choice" value={NOT_ENTERED} data-testid="heim-staff-pensum-none" /> nicht eingetragen
            </label>
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm">Schichtmodell
          <select name="model" defaultValue={model} className={input} data-testid="heim-staff-model">
            {SHIFT_MODELS.map((m) => <option key={m} value={m}>{SHIFT_MODEL_LABEL[m]}</option>)}
          </select>
        </label>
        <button type="submit" className={btn} data-testid="heim-staff-planning-save">Planung speichern</button>
      </div>
      <p className="text-xs text-secondary">Ohne Pensum teilt der Planvorschlag diese Person nicht ein. Von Hand einteilen bleibt möglich.</p>
    </form>
  );
}

// HD-3a-F3 (founder FE-135 option A, migration 0189): the monthly target of one person for the shown calendar month.
// Everyone with access reads it; only the lead enters, changes or deletes it (brief: «Heimleitung trägt ein»). «kein
// Monatssoll» is an explicit choice (the weekly budget then applies), never a cleared field. Numbers from the database.
function PersonMonthTarget({ plan, staff, back }: { plan: Plan; staff: Plan["staff"][number]; back: string }) {
  if (!plan.month_targets) return null;
  const m = monthTargetOf(plan, staff.id, plan.from);
  const target = m?.target_minutes ?? null;
  const now = (
    <p className="text-sm" data-testid="heim-person-month-target">
      Monatssoll {monthLabel(plan.from)}: <MonthTargetNumbers m={m} />
    </p>
  );
  const lead = plan.institution.role === "lead";
  return (
    <div id="heim-month-target" className="grid gap-2 rounded-lg border border-stone-300 bg-white p-2" data-testid="heim-person-month-target-box">
      <h3 className="font-semibold">Monatssoll</h3>
      {now}
      <MonthTargetWarning m={m} />
      {lead ? (
        <form action={setMonthlyTarget} className="flex flex-wrap items-end gap-3" data-testid="heim-month-target-form">
          <Hidden values={{ staff: staff.id, month: plan.from.slice(0, 8) + "01", was_target: shownValue(target), back }} />
          <fieldset className="grid gap-1 text-sm">
            <legend>Monatssoll (Stunden)</legend>
            <MonthTargetChoice noValue={NO_VALUE} inputClass={input}
              target={target === null ? "" : minutesAsHours(target).replace(" h", "")} />
          </fieldset>
          <button type="submit" className={btn} data-testid="heim-month-target-save">Monatssoll speichern</button>
        </form>
      ) : (
        <p className="text-xs text-secondary">Das Monatssoll trägt die Heimleitung ein.</p>
      )}
      <p className="text-xs text-secondary">
        Wert des Heims für diesen Kalendermonat; nicht aus dem Wochensoll umgerechnet. Der Planvorschlag hält es ein; Ruhezeit,
        {" "}Arbeitstage in Folge, Schichtmodell, Abwesenheit und Doppelbelegung gelten weiter.
      </p>
    </div>
  );
}

// HD-3a-F3: «Abweichungsschwelle (Stunden)», lead only (this view is the lead's). Empty by default: every deviation of a
// monthly target from its comparison value is shown. NAVORA fills in no number.
function ThresholdForm({ plan, back }: { plan: Plan; back: string }) {
  const i = plan.institution;
  if (i.role !== "lead") return null;
  const t = i.monthly_target_deviation_hours ?? null;
  return (
    <form action={setMonthlyTargetThreshold} className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3 lg:col-span-2"
      data-testid="heim-threshold-form">
      <h2 className="text-lg font-bold">Monatssoll: Abweichungsschwelle</h2>
      <p className="text-xs text-secondary">
        Ab welcher Abweichung vom Vergleichswert (Pensum × Wochensoll × Tage des Monats ÷ 7) eine Warnung erscheint. Ohne
        {" "}Schwelle erscheint sie bei jeder Abweichung. Nur eine Anzeige: kein Wert wird geändert.
      </p>
      <Hidden values={{ institution: i.id, was_threshold: shownValue(t), back }} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex min-h-11 items-center gap-1">
          <input type="radio" name="threshold_choice" value="wert" defaultChecked={t !== null} data-testid="heim-threshold-value" /> Wert
        </label>
        <input name="threshold" inputMode="decimal" aria-label="Abweichungsschwelle in Stunden"
          defaultValue={t === null ? "" : String(t).replace(".", ",")} className={`${input} w-24`} data-testid="heim-threshold-input" />
        <label className="flex min-h-11 items-center gap-1">
          <input type="radio" name="threshold_choice" value={NO_VALUE} defaultChecked={t === null} data-testid="heim-threshold-none" /> keine Schwelle
        </label>
        <button type="submit" className={btn} data-testid="heim-threshold-save">Schwelle speichern</button>
      </div>
      <p className="text-sm" data-testid="heim-threshold-now">Jetzt: {t === null ? "keine Schwelle (jede Abweichung wird angezeigt)" : `${String(t).replace(".", ",")} h`}</p>
    </form>
  );
}
