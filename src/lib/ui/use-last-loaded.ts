"use client";

import { useState } from "react";

/**
 * TEAM-DEGRADE 2 (ADR-266): the newest value that was really read; `null` means that the read failed. Used only to keep a
 * form with her entries on the page when a later read of its part fails. A part without an open form never shows it.
 */
export function useLastLoaded<T>(value: T | null): T | null {
  const [last, setLast] = useState<T | null>(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
