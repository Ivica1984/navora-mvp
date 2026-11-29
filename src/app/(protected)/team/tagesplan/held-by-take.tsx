"use client";

// HD-TXT-F2 (UXR-323, ADR-235): the number of visits the last «Tag vorschlagen» left out because they belong to a take.
// The page keys DayPlanClient on team and day, so a new proposal remounts it; this provider sits outside that key and
// keeps the count of the last request for the team and day it belongs to. Nothing is stored: a reload shows no line.

import { createContext, useContext, useState, type ReactNode } from "react";

export type HeldByTake = { teamId: string; day: string | null; count: number };

const Ctx = createContext<{ held: HeldByTake | null; setHeld: (h: HeldByTake | null) => void } | null>(null);

export function HeldByTakeProvider({ children }: { children: ReactNode }) {
  const [held, setHeld] = useState<HeldByTake | null>(null);
  return <Ctx.Provider value={{ held, setHeld }}>{children}</Ctx.Provider>;
}

/** The count for this team and day, or 0; and the setter. Without the provider: always 0 and a no-op. */
export function useHeldByTake(teamId: string, day: string | null): { count: number; set: (h: HeldByTake | null) => void } {
  const c = useContext(Ctx);
  if (!c) return { count: 0, set: () => {} };
  const h = c.held;
  return { count: h && h.teamId === teamId && h.day === day ? h.count : 0, set: c.setHeld };
}
