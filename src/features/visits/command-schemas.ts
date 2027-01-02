import { z } from "zod";

export const visitCommandSchema = z.object({
  visitId: z.uuid(),
  idempotencyKey: z.uuid(),
});

// FIELD-DEGRADE-1a (ADR-271): what the card showed of «Seit deinem letzten Einsatz» at the tap on «Einsatz starten».
// Only ids go back; the database records those it lists for her itself.
export const entriesSeenSchema = z.array(z.string().max(200)).max(2000);
export const lookBackSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("loaded"), seen: entriesSeenSchema }),
  z.object({ state: z.literal("not_loaded") }),
]);
export type LookBack = z.infer<typeof lookBackSchema>;

export const lookBackOpenedSchema = z.object({ visitId: z.uuid(), seen: entriesSeenSchema });

export type { CommandResult } from "@/lib/commands/result";
