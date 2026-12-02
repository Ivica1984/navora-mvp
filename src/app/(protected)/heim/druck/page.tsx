import Link from "next/link";
import { zurichToday } from "@/features/orders/queries";
import { getMyInstitutions, getPlan } from "@/features/home-plan/queries";
import { HOME_PLAN_PATH, gradeLabel, isIsoDate, monthEnd, monthLabel, monthStart } from "@/features/home-plan/rules";
import { personMonth, personMonthSummary, printRows } from "@/features/home-plan/views";
import { PrintButton } from "./print-button";

// HEIM-VIEWS (founder order 2026-12-02, design canvas P2, ADR-245): the personal month plan as one A4 page. It reads the
// same `institution_plan` as /heim (HEIM-ACL limits a station role in the database) and shows only what P1 shows: day,
// shift, time, station, «frei» and «abwesend» without its kind. The app navigation is hidden when printing.
export default async function HomePlanPrintPage({ searchParams }: PageProps<"/heim/druck">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const today = zurichToday();
  const date = isIsoDate(one(sp.datum)) ? (one(sp.datum) as string) : today;
  const person = one(sp.person);
  const institutions = await getMyInstitutions();
  const inst = institutions[0];
  const plan = inst ? await getPlan(inst.id, monthStart(date), monthEnd(date)) : null;
  const staff = plan?.staff.find((s) => s.id === person) ?? null;
  const back = `${HOME_PLAN_PATH}?${new URLSearchParams({ ansicht: "personal", datum: date, ...(person ? { person } : {}) }).toString()}`;
  if (!plan || !staff) {
    return (
      <main className="mx-auto grid max-w-2xl gap-3 p-4">
        <p role="alert" data-testid="heim-print-none">Dieser Plan kann nicht gedruckt werden: Person nicht gefunden oder kein Zugriff.</p>
        <Link href={back} className="underline">Zurück</Link>
      </main>
    );
  }
  const rows = printRows(plan, staff.id);
  const sum = personMonthSummary(personMonth(plan, staff.id));
  const stamp = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", dateStyle: "short", timeStyle: "short" }).format(new Date());
  return (
    <main className="mx-auto grid w-full min-w-0 max-w-[794px] gap-3 p-4 print:max-w-none print:p-0" data-testid="heim-print">
      <style>{`@media print {
        @page { size: A4; margin: 12mm; }
        [data-testid="app-shell"] { display: block !important; }
        [data-testid="app-shell"] > aside, [data-testid="app-shell"] nav[aria-label="Hauptmenü"], [data-testid="app-shell"] > nav { display: none !important; }
        [data-testid="shell-content"] { padding: 0 !important; }
        .no-print { display: none !important; }
      }`}</style>
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link href={back} className="grid min-h-11 place-items-center rounded-lg border border-stone-400 bg-white px-3 text-sm font-semibold">Zurück zum Plan</Link>
        <PrintButton />
      </div>
      <article className="grid min-w-0 gap-3 bg-white p-4 text-stone-950 md:p-6 print:p-0" aria-label="Ausdruck persönlicher Dienstplan">
        <header className="flex flex-wrap items-end justify-between gap-2 border-b-2 border-stone-950 pb-2">
          <div className="grid gap-0.5">
            <span className="text-base" data-testid="heim-print-home">{plan.institution.display_name}{plan.institution.simulation ? " (synthetisch)" : ""}</span>
            <strong className="text-2xl" data-testid="heim-print-title">Dienstplan {monthLabel(plan.from)}</strong>
          </div>
          <div className="grid justify-items-end gap-0.5">
            <strong className="text-xl" data-testid="heim-print-person">{staff.display_name} <span className="text-base font-normal">{gradeLabel(staff.grade)}</span></strong>
            <span className="text-base" data-testid="heim-print-summary">{sum}</span>
          </div>
        </header>
        <div className="max-w-full overflow-x-auto print:overflow-visible">
        <table className="w-full border-collapse text-base leading-tight" data-testid="heim-print-table">
          <thead>
            <tr>
              {["Datum", "Tag", "Dienst", "Zeit", "Station"].map((h) => (
                <th key={h} scope="col" className="border-b border-stone-400 px-2 py-1 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.date}-${i}`} className={r.weekend ? "bg-stone-100" : ""} data-testid="heim-print-row" data-date={r.date}>
                <td className="border-b border-stone-300 px-2 py-0.5">{r.dateText}</td>
                <td className="border-b border-stone-300 px-2 py-0.5">{r.weekday}</td>
                <td className={`border-b border-stone-300 px-2 py-0.5 ${r.worked ? "font-semibold" : ""}`}>{r.shift}</td>
                <td className="border-b border-stone-300 px-2 py-0.5">{r.time}</td>
                <td className="border-b border-stone-300 px-2 py-0.5">{r.station}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <footer className="flex flex-wrap justify-between gap-2 border-t border-stone-500 pt-2 text-sm text-stone-700">
          <span data-testid="heim-print-stamp">Stand {stamp} · Änderungen nach diesem Zeitpunkt sind nicht enthalten.</span>
        </footer>
      </article>
    </main>
  );
}
