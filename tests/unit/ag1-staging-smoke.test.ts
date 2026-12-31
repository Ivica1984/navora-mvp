import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { AG1_CLIENT_EMAILS, AG1_NOT_RUN, AG1_PASSWORD_VAR, ag1Clients } from "../staging-smoke/target";
import { PATH_NEEDS, SIGN_IN_CHECK } from "../staging-smoke/go-on";
import { PRECONDITIONS } from "../../scripts/staging-smoke-preconditions.mjs";

// AG-1 S6 (contract docs/engineering/contract-drafts/AG-1.md §2 S6): staging-smoke path 28 uses one synthetic client per
// kind, only when STAGING_SMOKE_PW_AG1 is set; without it the path says by name that it did not run.
describe("AG-1 S6 staging accounts", () => {
  it("gives no accounts without the secret, and none for a whitespace-only secret", () => {
    expect(ag1Clients({})).toBeNull();
    expect(ag1Clients({ [AG1_PASSWORD_VAR]: "  \n" })).toBeNull();
  });

  it("gives the three accounts per kind with the trimmed secret", () => {
    const a = ag1Clients({ [AG1_PASSWORD_VAR]: "  synthetic-only-12 \n" });
    expect(a).toEqual({
      household: { email: "privatbs.test@navora.test", password: "synthetic-only-12" },
      hospital_ward: { email: "spitalbs.test@navora.test", password: "synthetic-only-12" },
      home: { email: "heimkundebs.test@navora.test", password: "synthetic-only-12" },
    });
  });

  it("path 28 is a named precondition on STAGING_SMOKE_PW_AG1 (left out by name, never a silent skip)", () => {
    const p = PRECONDITIONS.find((x) => x.id === "ag-1-client-kind-accounts");
    expect(p?.paths).toEqual(["path 28"]);
    expect(p?.secrets).toEqual([AG1_PASSWORD_VAR]);
  });

  it("names the missing secret by name only", () => {
    expect(AG1_NOT_RUN).toBe("path 28: not-run (secret missing): STAGING_SMOKE_PW_AG1");
  });

  it("path 28 is in PATH_NEEDS, runs before the station paths 19–21, and reads the same addresses as the create file", () => {
    expect(PATH_NEEDS["path 28"]).toEqual([SIGN_IN_CHECK]);
    const spec = readFileSync("tests/staging-smoke/founder-click-paths.spec.ts", "utf8");
    const at = (label: string) => spec.indexOf(`test("${label}:`);
    expect(at("path 28")).toBeGreaterThan(at("path 27"));
    expect(at("path 28")).toBeLessThan(at("path 19"));
    expect(spec).toContain("if (!ag1) throw new Error(AG1_NOT_RUN);");
    const create = readFileSync("scripts/staging/accounts-create-ag1.sql", "utf8");
    for (const email of Object.values(AG1_CLIENT_EMAILS)) expect(create).toContain(`'${email}'`);
    const lock = readFileSync("scripts/staging/accounts-lock.sql", "utf8");
    for (const email of Object.values(AG1_CLIENT_EMAILS)) expect(lock).toContain(`'${email}'`);
  });
});
