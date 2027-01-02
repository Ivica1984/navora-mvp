import { connection } from "next/server";
import { PAGE_LABEL } from "@/lib/auth/nav";
import { getActiveAlertCategories } from "@/features/door/queries";
import { getIntakeData } from "@/features/intake/queries";
import { getPostcodeOptions } from "@/features/reach/queries";
import IntakeClient from "./intake-client";

// J1: referral intake (ARCHITECTURE data flow: partner_requests → cases → matching_requests).
export default async function IntakePage() {
  await connection();
  const { organizationId, requests, cases, linkable, regions } = await getIntakeData();
  const alertCategories = organizationId ? await getActiveAlertCategories() : [];
  // TEAM-AUTOPLAN-2 (0253): a failed read of the postcode list never takes the intake page away (null: the field says so).
  const postcodes = organizationId ? await getPostcodeOptions().catch(() => null) : null;

  return (
    // UX2-1 (ADR-131): the navigation comes from the shell.
    <div className="min-h-screen bg-stone-100 text-emerald-950">
      <main className="mx-auto w-full max-w-4xl p-4 md:p-8">
        <h1 className="text-2xl font-bold md:text-3xl">{PAGE_LABEL.intake}</h1>
        <p className="mt-1 max-w-2xl text-sm text-secondary">
          Anfrage von Spital, Heim, Hausarzt oder Angehörigen erfassen, prüfen und in einen Klientenfall überführen.
          Danach entscheiden die Teams der Region selbst, wer den Fall übernimmt.
        </p>
        {organizationId ? (
          <IntakeClient organizationId={organizationId} regions={regions} requests={requests} cases={cases} linkable={linkable} alertCategories={alertCategories} postcodes={postcodes} />
        ) : (
          <p role="status" className="mt-6 rounded-xl border border-dashed border-emerald-900/20 bg-white p-6">
            Die Aufnahme ist Admin- und Operations-Rollen vorbehalten.
          </p>
        )}
      </main>
    </div>
  );
}
