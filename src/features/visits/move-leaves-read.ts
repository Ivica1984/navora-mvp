import { askJson, isSignedOut } from "@/lib/http/ask-json";

export const MOVE_LEAVES_PATH = "/api/visits/move-leaves";

/** VIS1-8 (QUEUE-READ): true / false from the plan; null = no answer, then the form shows no sentence. */
export async function readMoveLeaves(visitId: string, signal: AbortSignal): Promise<boolean | null> {
  const answer = await askJson(MOVE_LEAVES_PATH, { visitId }, signal);
  const leaves = answer && !isSignedOut(answer) ? answer.leaves : undefined;
  return typeof leaves === "boolean" ? leaves : null;
}
