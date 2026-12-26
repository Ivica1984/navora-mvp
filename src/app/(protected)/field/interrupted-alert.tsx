"use client";

import { RELOAD_PAGE_LABEL, stepInterruptedText, stepInterruptionView, type StepInterruption } from "@/features/field/action-failure";
import { REACH_READ_LABEL } from "@/features/field/reach";
import { useReloadPage } from "@/lib/ui/page-read";
import { useInterruptionPhase } from "@/lib/ui/reach";

/**
 * FIELD-ERR-F2: the visible message of a /field step that threw (`role="alert"`), in the look of FIELD-ERR-F1's report
 * message. `currentKey` is the section's stored state now; once it differs from the one at the failure, the neutral
 * «neu geladen» text replaces the «nicht bestätigt» text and the reload button goes.
 */
export default function InterruptedAlert({ interruption, currentKey, notLoaded = false, className = "" }: {
  interruption: StepInterruption | null;
  currentKey: string;
  /** FIELD-DEGRADE-1b: the list that would show the result could not be read, so nothing is «neu geladen» or «unverändert». */
  notLoaded?: boolean;
  className?: string;
}) {
  const reloadPage = useReloadPage();
  const { phase, unreachable, checking } = useInterruptionPhase(interruption);
  if (!interruption) return null;
  const shown = notLoaded && phase !== "old"
    ? { text: stepInterruptedText(interruption.kind), reloaded: false, reload: true }
    : stepInterruptionView(interruption, currentKey, phase, unreachable);
  return (
    <div
      role="alert"
      data-testid="step-interrupted"
      data-step={interruption.kind}
      data-reloaded={shown.reloaded ? "true" : "false"}
      data-phase={phase}
      className={`grid gap-2 rounded-lg border p-2 text-sm font-semibold ${phase === "now" ? "border-rose-300 bg-rose-50 text-rose-800" : "border-amber-800 bg-amber-50 text-stone-900"} ${className}`}
    >
      <p>{shown.text}</p>
      {shown.reload && (
        <button
          type="button"
          data-testid="step-interrupted-reload"
          aria-disabled={checking || undefined}
          onClick={() => { if (!checking) reloadPage(); }}
          className={`min-h-11 rounded-lg border bg-white font-semibold aria-disabled:opacity-60 ${phase === "now" ? "border-rose-400" : "border-stone-400"}`}
        >
          {phase === "old" ? REACH_READ_LABEL : RELOAD_PAGE_LABEL}
        </button>
      )}
    </div>
  );
}
