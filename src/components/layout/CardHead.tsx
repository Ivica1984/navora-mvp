import type { ReactNode } from "react";

// TEAM-WIDTH-390-F1 (UXR-466, UXR-467): the head of a card, text on the left and one badge on the right. One place for
// /field, /team and /intake, because the same construction overflowed on all three.
//
// The badge stands beside the text as long as every word of the text fits there. Otherwise it moves to its own line
// below, without a fixed screen width: the same rule holds on a small phone and with enlarged text. `w-min` is what
// makes the longest word decide; `wrap-break-word` breaks a word only when it is wider than the whole card.
// `@container` keeps a long word from widening the grid around the card, and lets a badge ask for the card's width.

/** Every badge: never wider than the card; a word breaks only when it is wider than the badge can be. */
export const CARD_BADGE_CLASS = "max-w-full shrink-0 wrap-break-word px-3 py-1 text-xs font-bold";

export default function CardHead({ children, badge, gapClass = "gap-x-3" }: { children: ReactNode; badge: ReactNode; gapClass?: string }) {
  return (
    <div className="@container">
      <div className={`flex flex-wrap items-start justify-between gap-y-1 ${gapClass}`}>
        <div className="w-min min-w-0 grow wrap-break-word">{children}</div>
        {badge}
      </div>
    </div>
  );
}
