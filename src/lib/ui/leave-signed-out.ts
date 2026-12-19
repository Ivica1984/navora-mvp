"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SIGNED_OUT_LOGIN_PATH } from "@/lib/auth/paths";

// SIGNED-OUT-SAID (ADR-278): a read of the page learned that her session has ended (`signedOut`, only from a 401 or the
// proxy's way to /login, never from a failed connection). The page leaves for /login, which says so (A1). It is a client
// navigation, so the tab's memory stays: the protected layout closes, client data leave the screen, and what she typed
// is held for her alone (`ForgetUnsentText`). `replace`: the back button does not lead to the page she was signed out of.
// One way out per page: a second answer changes nothing.
export function useLeaveSignedOut(): () => void {
  const router = useRouter();
  const [leave] = useState(() => {
    let left = false;
    return () => {
      if (left) return;
      left = true;
      router.replace(SIGNED_OUT_LOGIN_PATH);
    };
  });
  return leave;
}
