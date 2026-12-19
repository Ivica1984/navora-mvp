import { resetLedger } from "./go-on";

// SMK-GO-ON: one fresh ledger per invocation (the first run and the one --last-failed rerun each start empty).
export default function globalSetup() {
  resetLedger();
}
