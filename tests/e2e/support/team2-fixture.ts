import { psql } from "./sig-run-health";
import type { DaySlot } from "./team2-slots";

// TEAM-2 (brief docs/agents/briefs/TEAM-2.md): the one database fixture of the e2e chain. Local Supabase only (port
// 54322, the guard of ./sig-run-health). Synthetic only: one running case of Testteam Basel (Testorganisation S, the
// seed's simulation organisation, so QUAL1 decides with the PROPOSED matrix), its needs assessment marked done as the
// seed does for running cases (J3). No visit, absence or take is written here: the spec plans the visits through
// `plan_visit` as the registered nurse and records every absence on /field, so each step runs through the commands.
// No client name is real; every name says «Test».

export const ORG_S = "00000000-0000-4000-b000-000000000019";
export const TEAM_S = "00000000-0000-4000-a000-0000000001b9"; // Testteam Basel
export const PFLEGE_BS = "00000000-0000-4000-a000-0000000009e6"; // registered nurse, nurse_hf_fh
export const ASSIST_BS = "00000000-0000-4000-a000-0000000009e7"; // care assistant, pflegehelfer_srk
export const KOLLEGIN_BS = "00000000-0000-4000-a000-0000000009ec"; // registered nurse, nurse_hf_fh

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NAME = /^[A-Za-z]+$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

/** One running case of Testteam Basel, needs assessment done; returns its id. */
export function createCase(last: string): string {
  if (!NAME.test(last)) throw new Error("TEAM-2 fixture: letters only in the synthetic name");
  const id = psql(`insert into public.cases (organization_id, name, first_name, last_name, region, status, urgency,
                                             assigned_team_id, needs_assessment_done_at)
                   values ('${ORG_S}', 'Test ${last}', 'Test', '${last}', 'Basel-Stadt', 'laufend', 'mittel',
                           '${TEAM_S}', private.now() - interval '1 day')
                   returning id;`);
  if (!UUID.test(id)) throw new Error(`TEAM-2 fixture: no case id (${id})`);
  return id;
}

/**
 * The first candidate in which none of `people` is absent, inside a live take window, or responsible for another
 * visit that overlaps it (any team). Other specs of the run write takes, absences and visits for the same seed people;
 * this keeps the chain from meeting them. Throws when no candidate is free (named, never a silent skip).
 */
export function firstFreeSlot(candidates: DaySlot[], people: string[]): DaySlot {
  for (const c of candidates) {
    if (!DAY.test(c.day) || !TIME.test(c.from) || !TIME.test(c.to)) throw new Error("TEAM-2 fixture: bad slot");
    for (const p of people) if (!UUID.test(p)) throw new Error("TEAM-2 fixture: bad person id");
    const free = psql(`with s as (select ((date '${c.day}' + time '${c.from}') at time zone 'Europe/Zurich') as a,
                                         ((date '${c.day}' + time '${c.to}') at time zone 'Europe/Zurich') as b)
                       select coalesce(bool_and(
                                not private.member_absent_during('${TEAM_S}', u, s.a, s.b)
                                and private.member_take_window(u, tstzrange(s.a, s.b), null) is null
                                and not exists (select 1 from public.care_visits x
                                                where x.responsible_user_id = u
                                                  and x.status in ('planned', 'on_the_way', 'started', 'paused')
                                                  and private.visit_interval(x) && tstzrange(s.a, s.b))), false)
                       from s, unnest(array[${people.map((p) => `'${p}'::uuid`).join(", ")}]) u;`);
    if (free === "t") return c;
  }
  throw new Error(`TEAM-2 fixture: no free slot among ${candidates.map((c) => `${c.day} ${c.from}`).join(", ")}`);
}
