"use client";

import { RELOAD_PAGE_LABEL, stepInterruptionMessage, type StepInterruption } from "@/features/field/action-failure";
import { useReloadPage } from "@/lib/ui/page-read";

/**
 * FIELD-ERR-F2: the visible message of a /field step that threw (`role="alert"`), in the look of FIELD-ERR-F1's report
 * message. `currentKey` is the section's stored state now; once it differs from the one at the failure, the neutral
 * «neu geladen» text replaces the «nicht bestätigt» text and the reload button goes.
 */
export default function InterruptedAlert({ interruption, currentKey, className = "" }: {
  interruption: StepInterruption | null;
  currentKey: string;
  className?: string;
}) {
  const reloadPage = useReloadPage();
  if (!interruption) return null;
  const shown = stepInterruptionMessage(interruption, currentKey);
  return (
    <div
      role="alert"
      data-testid="step-interrupted"
      data-step={interruption.kind}
      data-reloaded={shown.reloaded ? "true" : "false"}
      className={`grid gap-2 rounded-lg border border-rose-300 bg-rose-50 p-2 text-sm font-semibold text-rose-800 ${className}`}
    >
      <p>{shown.text}</p>
      {!shown.reloaded && (
        <button
          type="button"
          data-testid="step-interrupted-reload"
          onClick={reloadPage}
          className="min-h-11 rounded-lg border border-rose-400 bg-white font-semibold"
        >
          {RELOAD_PAGE_LABEL}
        </button>
      )}
    </div>
  );
}
