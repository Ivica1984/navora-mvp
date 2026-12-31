import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POSTCODE_NOT_IN_LIST_MESSAGE, factsFromForm } from "@/features/intake/rules";

// TEAM-AUTOPLAN-2 (migration 0253; founder 2026-12-31 «PLZ-Feld einbauen»): the case's service postcode is chosen from
// the listed postcodes in the intake facts forms; the database checks the list; no place name is written. Synthetic only.
const form = (values: Record<string, string>) => (name: string) => values[name] ?? "";
const client = readFileSync("src/app/(protected)/intake/intake-client.tsx", "utf8");
const commands = readFileSync("src/features/intake/commands.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261021000253_team_autoplan2_case_postcode.sql", "utf8");

describe("TEAM-AUTOPLAN-2: the case postcode in the intake facts", () => {
  it("sends a chosen postcode and leaves «–» out, so an update never blanks a recorded postcode", () => {
    expect(factsFromForm(form({ plz: "4052", residence_canton: "BS" }))).toEqual({ plz: "4052", residence_canton: "BS" });
    expect(factsFromForm(form({ plz: "", residence_canton: "BS" }))).toEqual({ residence_canton: "BS" });
  });

  it("offers a select of the listed postcodes, never a free text field, and says so when the list is missing", () => {
    expect(client).toMatch(/<select name="plz" data-testid="intake-postcode"/);
    expect(client).not.toMatch(/<input name="plz"/);
    expect(client).toMatch(/data-testid="intake-postcode-unavailable"/);
  });

  it("names an unlisted postcode as such", () => {
    expect(POSTCODE_NOT_IN_LIST_MESSAGE).toBe("Bitte eine Postleitzahl aus der Liste wählen.");
    expect(commands).toMatch(/error\.message === "postcode_not_in_list"\) return \{ ok: false, error: POSTCODE_NOT_IN_LIST_MESSAGE \}/);
    expect(commands).toMatch(/plz: z\.string\(\)\.regex\(\/\^\\d\{4\}\$\/\)/);
  });

  it("checks the list in the database and never patches a function body", () => {
    expect(migration).toMatch(/select 1 from public\.postcodes p where p\.postcode = pc/);
    expect(migration).not.toMatch(/\bort\s*=/);
    expect(migration).toMatch(/raise exception 'postcode_not_in_list' using errcode = '22023'/);
    expect(migration).not.toMatch(/pg_get_functiondef|replace\(/i);
  });
});
