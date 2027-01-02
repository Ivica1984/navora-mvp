import { SignInUnavailableError, requireUser } from "@/lib/auth/session";
import { signOut } from "@/features/auth/actions";
import { ACCESS_ENDED_MESSAGE, parseAccessState } from "@/features/auth/access-state";
import { accessStartsText } from "@/features/contract-end/rules";
import { errorFields, logEvent } from "@/lib/log";
import { getNavAccess } from "@/lib/auth/nav-access";
import { NO_ACCESS } from "@/lib/auth/nav";
import { NavAccessProvider } from "@/components/layout/nav-access";
import { AppShell } from "@/components/layout/AppShell";
import { ForgetUnsentText, ForgetUnsentTextNow } from "@/lib/ui/unsent-text";

// Second guard after the proxy: no protected route renders without a valid
// session. Queries and commands check again themselves (ADR-017).
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireUser().catch((e: unknown) => {
    if (e instanceof SignInUnavailableError) return null;
    throw e; // the way to /login (her session has ended) and every other error stay as they were
  });

  // SIGNED-OUT-SAID (ADR-278): the sign-in service did not answer. Not «signed out»: nothing is read and the menu has no
  // item (NO_ACCESS), but the shell stays in the same place of the tree, so `ForgetUnsentText` is not re-mounted and
  // keeps what she typed. The page below throws the same error to its own error page (/field: her text stays, and
  // «Erneut laden» works once the service answers again).
  if (!session) {
    return (
      <NavAccessProvider access={NO_ACCESS}>
        <ForgetUnsentText person={null} />
        <AppShell>{children}</AppShell>
      </NavAccessProvider>
    );
  }
  const { user, supabase } = session;

  // LEAVE1-6 (ADR-088): a person whose access ended sees one notice on every route, with no client data, names or
  // counts. The database already returns her nothing and refuses every command (LEAVE1-3); this only replaces the page.
  const { data, error } = await supabase.rpc("my_access_state");
  if (error) logEvent("warn", "auth.access_state_failed", errorFields(error));
  const state = parseAccessState(error ? null : data);
  if (state.ended) {
    return (
      <main className="grid min-h-screen place-items-center bg-stone-50 p-4">
        {/* SIGNED-OUT-SAID (A3): her access has ended, so nothing she typed is kept in this tab. */}
        <ForgetUnsentTextNow />
        <section
          aria-label="Zugang beendet"
          data-testid="access-ended"
          className="grid max-w-md gap-4 rounded-2xl border border-stone-300 bg-white p-6 text-center"
        >
          {/* ADM2-6 (ADR-115): before her contract start the same screen names the start date. */}
          <p className="text-lg font-semibold text-stone-900">{state.startsOn ? accessStartsText(state.startsOn) : ACCESS_ENDED_MESSAGE}</p>
          <form action={signOut}>
            <button type="submit" className="min-h-11 rounded-lg border border-stone-400 px-4 text-sm font-semibold">
              Abmelden
            </button>
          </form>
        </section>
      </main>
    );
  }

  // UX1-3 (ADR-103): the menu shows only items whose page admits her; the pages keep their own checks.
  // UX2-1 (ADR-131): one shell (phone tab bar, desktop sidebar) around every protected route; the pages render no
  // navigation of their own. The access-ended notice above stays outside the shell (no item, LEAVE1-6).
  const access = await getNavAccess();
  return (
    <NavAccessProvider access={access}>
      {/* FIELD-TEXT-KEEP, SIGNED-OUT-SAID: unsent text in this tab goes with her own sign-out, or when another person signs in. */}
      <ForgetUnsentText person={user.id} />
      <AppShell>{children}</AppShell>
    </NavAccessProvider>
  );
}
