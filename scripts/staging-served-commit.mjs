// #1642: prints the app commit navora-staging serves (/api/version), or nothing when it cannot be read. Read-only, no
// credentials; the host is fixed (the staging smoke never opens another one). Used before and after the click paths.
// SMK-RESTART-NAME: with the argument `started` it prints the start time of the app process instead (`started_at`),
// so the smoke can name an instance Render replaced without a deploy. Nothing when it cannot be read.
const APP = "https://navora-staging.onrender.com";
const FORM = { commit: /^[0-9a-f]{7,40}$/, started: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/ };

/**
 * The value in its exact form, else "" (it is written to GITHUB_ENV, so nothing else may pass).
 * @param {unknown} body answer of /api/version
 * @param {"commit" | "started"} field
 */
export function servedField(body, field) {
  const value = /** @type {any} */ (body)?.[field === "started" ? "started_at" : "commit"];
  return typeof value === "string" && FORM[field].test(value) ? value : "";
}

async function main(field) {
  try {
    const res = await fetch(`${APP}/api/version`, { signal: AbortSignal.timeout(20_000) });
    process.stdout.write(res.ok ? servedField(await res.json(), field) : "");
  } catch {
    process.stdout.write("");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main(process.argv[2] === "started" ? "started" : "commit");
