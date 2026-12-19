// UX1-18 (ADR-106, `uxa` UXR-15): the secondary-text colour for pages still written with inline styles (/teams,
// /visits, /partners, /operations). Same value as the `text-secondary` class (globals.css: stone-700, at least 4.5:1
// on white and #f4f7f4); the hex fallback is Tailwind's stone-700. The old inline greys (#6b8075, #5f766d, #6d857c,
// #6B7280) were below 4.5:1 on #f4f7f4; tests/unit/ux1-contrast.test.ts keeps them out.
export const SECONDARY_TEXT = "var(--color-stone-700, #44403b)";

// HD-3s-F2-F1-F2 (`uxa` UXR-320): the one amber line for «needs action, not a safety signal». Same tokens as the /team
// attention status (UX1-24 / UX2-15 push gap: border-amber-800, bg-amber-50, text-amber-900) and the /field
// `data-tone="attention"` notice; never the P1 colour (UX1-23). Used by the take-window refusal note (MemberOverlapNote)
// instead of its own amber-700/amber-950 look. tests/unit/hd3s-f2-f1-f2-take-note.test.ts asserts the class set.
export const ATTENTION_LINE_CLASS = "rounded-lg border border-amber-800 bg-amber-50 p-2 text-sm font-semibold text-amber-900";
