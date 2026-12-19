"use client";

// HEIM-VIEWS canvas P2: the browser's own print dialog (A4, or «Als PDF sichern»). No data leaves the page.
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} data-testid="heim-print-start"
      className="min-h-11 rounded-lg bg-emerald-800 px-3 text-sm font-semibold text-white">
      Drucken oder als PDF sichern
    </button>
  );
}
