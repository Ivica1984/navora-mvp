// HD-3c-0 (brief docs/agents/briefs/HD-3c-0.md; migration 0196; ADR-239): the home's rules in its own words beside the
// existing form. The text never acts: only «bestätigen» writes the form rule, through the database's existing checks.
// The form starts empty (no AI, no parser); only a station and shift type the Heimleitung chose for the note herself are
// preselected. «wirksam» is shown only when the database says the current rule equals what was confirmed.
import {
  confirmRuleNoteStaffing, confirmRuleNoteWish, addRuleNote, deleteRuleNote, markRuleNoteNotMappable, setStaffingRule,
} from "@/features/home-plan/commands";
import {
  NOTE_MAX, NOTE_TEXT, WEEKDAYS, confirmedNotes, confirmedText, drafts, lowerText, notMappable, noteScope, shownRuleValue,
  type LowerRequest, type RuleLowerRequest, type RuleNote,
} from "@/features/home-plan/rule-notes";
import { GRADE_CHOICES, type Plan } from "@/features/home-plan/rules";

const btn = "min-h-11 rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold";
const btnPrimary = "min-h-11 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white";
const input = "min-h-11 rounded-lg border border-stone-300 bg-white px-2 text-sm";

function Hidden({ values }: { values: Record<string, string> }) {
  return <>{Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</>;
}

/** Always on the week and month views for lead and planner: what the plan does NOT consider. */
export function NotConsideredList({ plan, notes, nested = false }: {
  plan: Plan; notes: RuleNote[] | null;
  /** HEIM-VIEWS-F2 (UXR-382): inside «Zu erledigen» of the overview (an `h3` section), so its own heading is an `h4`. */
  nested?: boolean;
}) {
  const Heading = nested ? "h4" : "h2";
  if (notes === null) {
    return (
      <p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-not-considered-failed">
        Die Notizen «{NOTE_TEXT.notMappable}» konnten nicht geladen werden. Was der Plan nicht beachtet, ist deshalb hier nicht sichtbar.
      </p>
    );
  }
  const items = notMappable(notes);
  if (items.length === 0) return null;
  return (
    <section aria-label="Vom Plan nicht beachtet" className="grid gap-1 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950"
      data-testid="heim-not-considered">
      <Heading className="font-bold">{NOTE_TEXT.notConsidered}</Heading>
      <p className="text-xs">Notizen des Heims, «{NOTE_TEXT.notMappable}». Bitte bei der Planung selbst beachten.</p>
      <ul className="grid gap-1">
        {items.map((n) => (
          <li key={n.id} className="break-words" data-testid="heim-not-considered-item">
            «{n.body}»{noteScope(plan, n) ? <span className="text-xs"> · {noteScope(plan, n)}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Settings (lead): write a note, confirm it in the existing form, mark it not mappable, or delete it. */
export function RuleNotesPanel({ plan, notes, back, newKey, lower = null }: {
  plan: Plan; notes: RuleNote[] | null; back: string; newKey: string; lower?: LowerRequest | null;
}) {
  const inst = plan.institution.id;
  return (
    <div id="heim-rule-notes" className="grid content-start gap-3 rounded-lg border border-stone-300 bg-white p-3 lg:col-span-2" data-testid="heim-rule-notes">
      <h2 className="text-lg font-bold">Regeln in eigenen Worten</h2>
      <p className="text-xs text-secondary">{NOTE_TEXT.onlyForm} {NOTE_TEXT.noAi}</p>
      <form action={addRuleNote} className="grid gap-2" data-testid="heim-note-add">
        <Hidden values={{ institution: inst, key: newKey, back }} />
        <label className="grid gap-1 text-sm">Regel in Ihren Worten
          <textarea name="text" required maxLength={NOTE_MAX} rows={3} className={`${input} py-2`} data-testid="heim-note-text"
            aria-describedby="heim-note-privacy" />
        </label>
        <p id="heim-note-privacy" className="text-xs text-secondary">{NOTE_TEXT.privacy} Höchstens {NOTE_MAX} Zeichen.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid gap-1 text-sm">Station (optional)
            <select name="station" defaultValue="" className={input}>
              <option value="">–</option>
              {plan.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Dienstart (optional)
            <select name="shift" defaultValue="" className={input}>
              <option value="">–</option>
              {plan.shift_types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <button type="submit" className={btnPrimary} data-testid="heim-note-save">Notiz speichern</button>
        </div>
      </form>

      {notes === null ? (
        <p role="alert" className="text-sm text-rose-800" data-testid="heim-notes-failed">Die Notizen konnten nicht geladen werden.</p>
      ) : (
        <>
          <NoteGroup plan={plan} title="Entwurf: noch nicht wirksam" items={drafts(notes)} empty="Keine Entwürfe.">
            {(n) => <DraftNote plan={plan} n={n} back={back} lower={lower?.note === n.id ? lower : null} />}
          </NoteGroup>
          <NoteGroup plan={plan} title="Bestätigt" items={confirmedNotes(notes)} empty="Keine bestätigten Notizen.">
            {(n) => {
              const s = confirmedText(plan, n);
              return (
                <>
                  <p className={`text-sm ${s.effective ? "text-emerald-900" : "font-semibold text-rose-800"}`} data-testid="heim-note-state"
                    data-effective={s.effective ? "yes" : "no"}>{s.text}</p>
                  <DeleteNote inst={inst} n={n} back={back} />
                </>
              );
            }}
          </NoteGroup>
          <NoteGroup plan={plan} title={`${NOTE_TEXT.notMappable[0].toUpperCase()}${NOTE_TEXT.notMappable.slice(1)}: ${NOTE_TEXT.notConsidered}`}
            items={notMappable(notes)} empty="Keine.">
            {(n) => <DeleteNote inst={inst} n={n} back={back} />}
          </NoteGroup>
          <p className="text-xs text-secondary">{NOTE_TEXT.deleteKeepsRule}</p>
        </>
      )}
    </div>
  );

}

function NoteGroup({ plan, title, items, empty, children }: {
  plan: Plan; title: string; items: RuleNote[]; empty: string; children: (n: RuleNote) => React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">{title}</h3>
      {items.length === 0 ? <p className="text-sm text-secondary">{empty}</p> : (
        <ul className="grid gap-2">
          {items.map((n) => (
            <li key={n.id} className="grid min-w-0 gap-2 rounded-md border border-stone-200 p-2" data-testid="heim-note" data-status={n.status}>
              <p className="break-words text-sm">«{n.body}»{noteScope(plan, n) ? <span className="text-xs text-secondary"> · {noteScope(plan, n)}</span> : null}</p>
              {children(n)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * CGR-305 (b): the answer `would_lower` comes back here, beside its note: «bisher → neu» with the rule the plan holds now,
 * and one button that sends the same values with `confirmLower`. «Nicht senken» only leaves; nothing was written.
 */
function LowerBox({ plan, n, back, r }: { plan: Plan; n: RuleNote; back: string; r: LowerRequest }) {
  const cell = plan.cells.find((c) => c.station_id === r.station && c.shift_type_id === r.shift) ?? null;
  return (
    <div role="alert" className="grid gap-2 rounded-md border border-amber-500 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-note-lower">
      <p className="font-bold">{NOTE_TEXT.lowerTitle}</p>
      <p className="break-words" data-testid="heim-note-lower-values">{lowerText(plan, r, cell)}</p>
      <p className="text-xs">{NOTE_TEXT.lowerStays}</p>
      <div className="flex flex-wrap gap-2">
        <form action={confirmRuleNoteStaffing}>
          <Hidden values={{
            institution: plan.institution.id, note: n.id, back, station: r.station, shift: r.shift, total: String(r.total),
            gradeCount: String(r.count), grade: r.grade ?? "", confirmLower: "1",
            // HD-3c-0-S1 (CGR-308 (b)): the «bisher» this box shows; the database lowers only that rule.
            prev: shownRuleValue(cell),
          }} />
          <button type="submit" className={btnPrimary} data-testid="heim-note-confirm-lower">Senken bestätigen</button>
        </form>
        <a href={`${back}#heim-rule-notes`} className={`${btn} inline-flex items-center`} data-testid="heim-note-lower-cancel">Nicht senken</a>
      </div>
    </div>
  );
}

/**
 * HD-3c-0-S1 (CGR-309, CGR-308 (b)): the plain staffing-rule form asks before it lowers. Same «bisher → neu» box as for a
 * note; the button sends the same values with `confirmLower` and the «bisher» it shows (`prev`), so a rule changed in
 * between is refused (stale) and the box is shown again with the current value.
 */
export function RuleLowerBox({ plan, back, r }: { plan: Plan; back: string; r: RuleLowerRequest }) {
  const cell = plan.cells.find((c) => c.station_id === r.station && c.shift_type_id === r.shift) ?? null;
  return (
    <div role="alert" id="heim-rule-lower" className="grid gap-2 rounded-md border border-amber-500 bg-amber-50 p-2 text-sm text-amber-950" data-testid="heim-rule-lower">
      <p className="font-bold">{NOTE_TEXT.lowerTitle}</p>
      <p className="break-words" data-testid="heim-rule-lower-values">{lowerText(plan, r, cell)}</p>
      <p className="text-xs">{NOTE_TEXT.ruleLowerStays}</p>
      <div className="flex flex-wrap gap-2">
        <form action={setStaffingRule}>
          <Hidden values={{
            institution: plan.institution.id, back, station: r.station, shift: r.shift, total: String(r.total),
            gradeCount: String(r.count), grade: r.grade ?? "", confirmLower: "1", prev: shownRuleValue(cell),
          }} />
          <button type="submit" className={btnPrimary} data-testid="heim-rule-confirm-lower">Senken bestätigen</button>
        </form>
        <a href={back} className={`${btn} inline-flex items-center`} data-testid="heim-rule-lower-cancel">Nicht senken</a>
      </div>
    </div>
  );
}

function DraftNote({ plan, n, back, lower }: { plan: Plan; n: RuleNote; back: string; lower: LowerRequest | null }) {
  const inst = plan.institution.id;
  const ids = { institution: inst, note: n.id, back };
  return (
    <>
      <p className="text-xs font-semibold">{NOTE_TEXT.noAi}</p>
      {lower ? <LowerBox plan={plan} n={n} back={back} r={lower} /> : null}
      <p className="text-xs text-secondary" data-testid="heim-note-every-day">{NOTE_TEXT.everyDay}</p>
      <form action={confirmRuleNoteStaffing} className="flex flex-wrap items-end gap-2" data-testid="heim-note-staffing-form">
        <Hidden values={ids} />
        <label className="grid gap-1 text-sm">Station
          <select name="station" required defaultValue={n.station_id ?? ""} className={input} data-testid="heim-note-station">
            <option value="" disabled>wählen</option>
            {plan.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Dienstart
          <select name="shift" required defaultValue={n.shift_type_id ?? ""} className={input} data-testid="heim-note-shift">
            <option value="" disabled>wählen</option>
            {plan.shift_types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Personen
          <input type="number" name="total" min={0} max={50} required className={`${input} w-20`} data-testid="heim-note-total" />
        </label>
        <label className="grid gap-1 text-sm">davon mindestens
          <input type="number" name="gradeCount" min={0} max={50} className={`${input} w-20`} data-testid="heim-note-grade-count" />
        </label>
        <label className="grid gap-1 text-sm">Stufe
          <select name="grade" defaultValue="" className={input} data-testid="heim-note-grade">
            <option value="">–</option>
            {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </label>
        <button type="submit" className={btnPrimary} data-testid="heim-note-confirm-staffing">Als Mindestbesetzung bestätigen</button>
      </form>
      <form action={confirmRuleNoteWish} className="flex flex-wrap items-end gap-2" data-testid="heim-note-wish-form">
        <Hidden values={ids} />
        <label className="grid gap-1 text-sm">Person
          <select name="staff" required defaultValue="" className={input}>
            <option value="" disabled>wählen</option>
            {plan.staff.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.display_name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Wochentag
          <select name="weekday" required defaultValue="" className={input}>
            <option value="" disabled>wählen</option>
            {WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Wunsch
          <select name="kind" required defaultValue="" className={input}>
            <option value="" disabled>wählen</option>
            <option value="off">frei</option>
            <option value="work">arbeiten im Dienst</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">Dienstart (bei «arbeiten»)
          <select name="shift" defaultValue="" className={input}>
            <option value="">–</option>
            {plan.shift_types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <button type="submit" className={btn} data-testid="heim-note-confirm-wish">Als Wunsch bestätigen</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={markRuleNoteNotMappable}>
          <Hidden values={ids} />
          <button type="submit" className={btn} data-testid="heim-note-mark">Nicht als Regel abbildbar</button>
        </form>
        <DeleteNote inst={inst} n={n} back={back} />
      </div>
    </>
  );
}

function DeleteNote({ inst, n, back }: { inst: string; n: RuleNote; back: string }) {
  return (
    <form action={deleteRuleNote}>
      <Hidden values={{ institution: inst, note: n.id, back }} />
      <button type="submit" className={btn} data-testid="heim-note-delete">Notiz löschen</button>
    </form>
  );
}
