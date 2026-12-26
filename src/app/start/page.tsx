import { START_NOT_LOADED } from "@/features/auth/schema";
import LoadStartAgain from "./load-start-again";
import SignOutForm from "./sign-out-form";
import StartHeading from "./start-heading";

// SIGN-IN-WAIT (ADR-267): she is signed in, but the app does not know her start page. It stands outside the protected
// layout on purpose: menu and access check read the database without a limit, and this page must come up when the
// database does not answer. It reads nothing and shows no data; the proxy still asks for a session.
// SIGN-IN-WAIT-F1 (ADR-275): «Abmelden» is an ordinary form to /auth/sign-out, not a server action, so it never waits
// behind «Erneut laden»; the heading takes the focus after a full load.
export default function StartPage() {
  return (
    <main className="grid flex-1 place-items-center bg-stone-50 p-4">
      <section data-testid="start-not-loaded" className="grid w-full max-w-md gap-4 rounded-2xl border border-stone-300 bg-white p-6">
        <StartHeading>{START_NOT_LOADED.signedIn}</StartHeading>
        <LoadStartAgain />
        <SignOutForm />
      </section>
    </main>
  );
}
