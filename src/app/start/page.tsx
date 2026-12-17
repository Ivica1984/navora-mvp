import { signOut } from "@/features/auth/actions";
import { START_NOT_LOADED } from "@/features/auth/schema";
import LoadStartAgain from "./load-start-again";

// SIGN-IN-WAIT (ADR-267): she is signed in, but the app does not know her start page. It stands outside the protected
// layout on purpose: menu and access check read the database without a limit, and this page must come up when the
// database does not answer. It reads nothing and shows no data; the proxy still asks for a session.
export default function StartPage() {
  return (
    <main className="grid flex-1 place-items-center bg-stone-50 p-4">
      <section data-testid="start-not-loaded" className="grid w-full max-w-md gap-4 rounded-2xl border border-stone-300 bg-white p-6">
        <h1 className="text-lg font-semibold text-stone-900">{START_NOT_LOADED.signedIn}</h1>
        <LoadStartAgain />
        <form action={signOut}>
          <button type="submit" className="min-h-11 w-full rounded-lg border border-stone-400 px-4 text-sm font-semibold text-stone-900">
            Abmelden
          </button>
        </form>
      </section>
    </main>
  );
}
