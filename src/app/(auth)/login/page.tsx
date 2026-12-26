import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SIGN_OUT_UNCONFIRMED_LINE } from "@/features/auth/schema";
import { SIGN_OUT_UNCONFIRMED_COOKIE } from "@/lib/auth/sign-out-rules";
import { getOptionalUser } from "@/lib/auth/session";
import { getHomePath } from "@/lib/auth/home";
import { PRODUCT_NAME } from "@/lib/brand";
import { SIGNED_OUT_MARK } from "@/lib/auth/paths";
import SignedOutWords from "./signed-out-words";
import LoginForm from "./login-form";

// UX1-15, UX1-16 (ADR-105): one sign-in page for every role, one column with the sign-in card. UX1-16 widened (uxa
// UXR-17, PO 2026-10-28 02:10): the explanatory panel is gone and nothing replaces it (a nurse cannot act on it).
// Sign-in logic, session check and redirect are unchanged.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // Already signed in: go straight to the app.
  if (await getOptionalUser()) {
    redirect(await getHomePath());
  }
  // SIGN-IN-WAIT-F1 (ADR-275): set by /auth/sign-out for two minutes, only when Supabase did not confirm the end of her
  // session on the server. This device is signed out in any case.
  const unconfirmed = (await cookies()).get(SIGN_OUT_UNCONFIRMED_COOKIE)?.value === "1";
  // SIGNED-OUT-SAID (ADR-278): her session ended elsewhere. The mark only chooses words; it grants nothing.
  const signedOut = (await searchParams)[SIGNED_OUT_MARK] === "1";

  return (
    <main className="min-h-screen bg-[#f4f7f4] text-[#153328]">
      <section className="flex min-h-screen items-start justify-center px-4 py-8 md:items-center md:p-14">
        <div className="w-full max-w-[460px] rounded-3xl bg-white p-6 shadow-[0_20px_60px_rgba(21,51,40,0.08)] md:p-8">
          <h1 className="mb-2 mt-0 text-2xl font-semibold">Bei {PRODUCT_NAME} anmelden</h1>

          <p className="text-secondary mb-6 leading-relaxed">
            Melde dich mit deinem Yunelora-Zugang an. Neue Zugänge werden durch einen Admin eingerichtet.
          </p>

          {unconfirmed && (
            <p role="status" data-testid="sign-out-unconfirmed" className="mb-6 rounded-xl border border-amber-600 bg-amber-50 p-3 text-sm text-amber-900">
              {SIGN_OUT_UNCONFIRMED_LINE}
            </p>
          )}

          <SignedOutWords signedOut={signedOut} />

          <LoginForm />
        </div>
      </section>
    </main>
  );
}
