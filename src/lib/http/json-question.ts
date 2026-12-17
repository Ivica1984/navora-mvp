import "server-only";

import type { z } from "zod";
import { errorFields, logEvent } from "@/lib/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// QUEUE-READ (ADR-273): the frame of a question a page asks by an ordinary request instead of a server action, so it never
// stands in the queue in front of what she taps. Not public (proxy: no session → /login); runs with the user's JWT,
// never a service key; the database function decides who gets an answer. JSON only, so no form of another site can send
// it. Fail closed: wrong input → 400 and nothing is read; not signed in → 401; a failed read → 500, never an empty
// answer. Ids stay in the body and out of the log.
// The read does not listen to `request.signal`: a page that drops the question or goes away does not stop it.

type Client = Awaited<ReturnType<typeof createSupabaseServerClient>>;

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function answerJsonQuestion<T>(
  request: Request,
  schema: z.ZodType<T>,
  failed: { event: string; op: string },
  read: (supabase: Client, input: T) => Promise<Record<string, unknown>>,
): Promise<Response> {
  const json = request.headers.get("content-type")?.startsWith("application/json") ?? false;
  const parsed = schema.safeParse(json ? await request.json().catch(() => null) : null);
  if (!parsed.success) {
    return Response.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) {
      return Response.json({ error: "unauthenticated" }, { status: 401, headers: NO_STORE });
    }
    return Response.json(await read(supabase, parsed.data), { headers: NO_STORE });
  } catch (e) {
    logEvent("warn", failed.event, { op: failed.op, ...errorFields(e) });
    return Response.json({ error: "unavailable" }, { status: 500, headers: NO_STORE });
  }
}
