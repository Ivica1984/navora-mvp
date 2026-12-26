"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOGIN_PATH, START_PATH } from "@/lib/auth/paths";
import { resolveStartPath } from "@/lib/auth/home";
import { SIGNED_OUT_COOKIE } from "@/lib/auth/sign-out-rules";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SIGN_IN_FAILED, signInSchema, type SignInState, type StartState } from "./schema";
import { errorFields, logEvent } from "@/lib/log";

export async function signIn(
  _previous: SignInState,
  formData: FormData
): Promise<SignInState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: SIGN_IN_FAILED };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Log the category only — never the e-mail address or password.
    logEvent("warn", "auth.sign_in_failed", errorFields(error));
    return { error: SIGN_IN_FAILED };
  }

  // SIGN-IN-WAIT-F1 (ADR-275): only a sign-in ends the signed-out marker of this device.
  (await cookies()).delete(SIGNED_OUT_COOKIE);

  // Destination comes from the user's roles in the database, never from the
  // request: no user-controlled redirect target (no open redirect).
  // SIGN-IN-WAIT: with a time limit, and never a guessed page.
  redirect(await resolveStartPath(supabase));
}

/** «Erneut laden» on /start: both steps again. Without a session the database refuses and the next page asks for one. */
export async function loadStartAgain(previous: StartState): Promise<StartState> {
  const path = await resolveStartPath(await createSupabaseServerClient());
  if (path === START_PATH) return { failed: previous.failed + 1 };
  redirect(path);
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(LOGIN_PATH);
}
