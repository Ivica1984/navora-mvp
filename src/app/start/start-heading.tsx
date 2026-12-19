"use client";

import { useEffect, useRef } from "react";

// SIGN-IN-WAIT-F1 (UXR-464): after a full load of /start the heading has the focus, so a screen reader begins with it
// instead of staying silent. It is not a control: it can take the focus from the script only (tabIndex -1).
export default function StartHeading({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <h1 ref={heading} tabIndex={-1} className="text-lg font-semibold text-stone-900 outline-none">
      {children}
    </h1>
  );
}
