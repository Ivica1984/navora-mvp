"use client";

// HD-TXT-F2 (UXR-323, ADR-235): the number of visits the last «Tag vorschlagen» left out because they belong to a take.
// The page keys DayPlanClient on team and day, so a new proposal remounts it; this provider sits outside that key and
// keeps the count of the last request for the team and day it belongs to. Nothing is stored: a reload shows no line.

import { createContext, useContext, useState, type ReactNode } from "react";

// HD-TXT-F4 (CGR-312): `day` is the day of the page the line stands on; `asked` the day the request asked for (after a
// refusal the page stays on its day, so the two differ and the line names `asked`).
export type HeldByTake = { teamId: string; day: string | null; asked: string; count: number };

const Ctx = createContext<{ held: HeldByTake | null; setHeld: (h: HeldByTake | null) => void } | null>(null);

export function HeldByTakeProvider({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState<HeldByTake | null>(null);
  return <Ctx.Provider value={{ held, setHeld }}>{children}</Ctx.Provider>;
}

/** The count for this team and day, or 0; and the setter. Without the provider: always 0 and a no-op. */
export function useHeldByTake(teamId: string, day: string | null): { count: number; otherDay: string | null; set: (h: HeldByTake | null) => void } {
  const c = useContext(Ctx);
  if (!c) return { count: 0, otherDay: null, set: () => {} };
  return { ...pickHeld(c.held, teamId, day), set: c.setHeld };
}

/** The count for the page of `teamId` and `day`, and the asked day when it is another one (CGR-312); pure. */
export function pickHeld(h: HeldByTake | null, teamId: string, day: string | null): { count: number; otherDay: string | null } {
  const mine = h && h.teamId === teamId && h.day === day ? h : null;
  return { count: mine ? mine.count : 0, otherDay: mine && mine.asked !== day ? mine.asked : null };
}
