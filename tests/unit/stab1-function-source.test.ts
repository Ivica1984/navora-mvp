import { describe, expect, it } from "vitest";
import { findTextPatches, CUTOFF } from "../../scripts/no-text-patch.mjs";
import { missingRequired, parseFile, qualifiedName, renderAll, renderFile, renderGuardTest } from "../../scripts/fn-source.mjs";

describe("STAB-1 no text patch after the cutoff", () => {
  it("refuses a new migration that patches a function by text", () => {
    const after = "29991231000000_x.sql";
    expect(findTextPatches([{ name: after, content: "select private.bk_f_patch('public.f(uuid)', array[]);" }])).toHaveLength(1);
    expect(findTextPatches([{ name: after, content: "def text := pg_get_functiondef(p_fn::regprocedure);" }])).toHaveLength(1);
  });
  it("refuses a text patch that reads the body from pg_proc.prosrc or executes a replaced text (eng review 2026-11-20 16:20)", () => {
    const after = "29991231000000_x.sql";
    expect(findTextPatches([{ name: after, content: "select prosrc into b from pg_proc where proname = 'take_order';" }])).toHaveLength(1);
    expect(findTextPatches([{ name: after, content: "execute replace(b, 'v_old', 'v_new');" }])).toHaveLength(1);
    expect(findTextPatches([{ name: after, content: "EXECUTE regexp_replace(b, 'x', 'y');" }])).toHaveLength(1);
  });
  it("still accepts ordinary replace() inside a re-created function body", () => {
    const after = "29991231000000_x.sql";
    expect(findTextPatches([{ name: after, content: "create or replace function public.f(t text) returns text language sql as $$ select replace(t, 'a', 'b') $$;" }])).toEqual([]);
  });
  it("accepts a whole-file re-creation and leaves history alone", () => {
    const after = "29991231000000_x.sql";
    expect(findTextPatches([{ name: after, content: "create or replace function public.f() returns int language sql as $$ select 1 $$;" }])).toEqual([]);
    expect(findTextPatches([{ name: `${CUTOFF}_old.sql`, content: "select private.x_patch('a', array[]);" }])).toEqual([]);
  });
});

describe("STAB-1 function source files", () => {
  it("names the file after the qualified function", () => {
    expect(qualifiedName("private.screen_order_reach(uuid, integer)")).toBe("private.screen_order_reach");
  });
  it("renders the whole definition, the grants and the comment", () => {
    const text = renderFile("public.f", [
      { signature: "public.f(uuid)", definition: "CREATE OR REPLACE FUNCTION public.f(uuid)\n AS $$ select 1 $$\n", acl_set: true, grantees: ["authenticated"], comment: "it's x" },
    ]);
    expect(text).toContain("CREATE OR REPLACE FUNCTION public.f(uuid)\n AS $$ select 1 $$;");
    expect(text).toContain("revoke all on function public.f(uuid) from public, anon, authenticated, service_role;");
    expect(text).toContain("grant execute on function public.f(uuid) to authenticated;");
    expect(text).toContain("comment on function public.f(uuid) is 'it''s x';");
  });
  it("renders the MANIFEST note as a fixed header comment that regeneration keeps (FIELD-57014c A5)", () => {
    const row = { name: "private.rls_f", signature: "private.rls_f(uuid)", definition: "CREATE OR REPLACE FUNCTION private.rls_f(uuid)\n AS $$ select 1 $$\n", acl_set: true, grantees: ["authenticated"], comment: null };
    const files = renderAll([{ name: "private.rls_f", note: ["Valid ONLY inside an RLS policy.", "Line two."] }], [row]);
    const text = files.get("private.rls_f.sql")!;
    expect(text.split("\n").slice(2, 4)).toEqual(["-- Valid ONLY inside an RLS policy.", "-- Line two."]);
    expect(text.indexOf("-- Valid ONLY")).toBeLessThan(text.indexOf("CREATE OR REPLACE"));
    // Without a note the file is unchanged (no other canonical file moves).
    expect(renderAll([{ name: "private.rls_f" }], [row]).get("private.rls_f.sql")).toBe(renderFile("private.rls_f", [row]));
    expect(renderFile("private.rls_f", [row])).not.toContain("Valid ONLY");
  });
  it("refuses a note that is not an array of single lines", () => {
    expect(() => renderFile("public.f", [], ["a\nb"])).toThrow(/single-line/);
    expect(() => renderFile("public.f", [], "text" as unknown as string[])).toThrow(/single-line/);
  });
  it("reports a lost required property", () => {
    expect(missingRequired([{ name: "public.f", required: ["LEAVE1-3"] }], [{ name: "public.f", signature: "public.f(uuid)", definition: "begin end" }])).toEqual([
      "public.f(uuid): lost required «LEAVE1-3»",
    ]);
  });
});

describe("STAB1 (d) permission and guard snapshot", () => {
  const file = renderFile("public.f", [
    {
      signature: "public.f(p_id uuid)",
      definition: "CREATE OR REPLACE FUNCTION public.f(p_id uuid)\n RETURNS void\n LANGUAGE plpgsql\n SECURITY DEFINER\n SET search_path TO ''\nAS $function$ begin perform private.access_ended(p_id); end $function$\n",
      acl_set: true,
      grantees: ["authenticated"],
      comment: null,
    },
  ]);
  it("reads signature, security properties and grantees from the committed file", () => {
    expect(parseFile("public.f", file)).toEqual([
      { name: "public.f", args: "p_id uuid", signature: "public.f(p_id uuid)", definer: true, emptySearchPath: true, grantees: ["authenticated"] },
    ]);
  });
  it("asserts every property, each app role and each required guard", () => {
    const sql = renderGuardTest([{ name: "public.f", required: ["access_ended"] }], new Map([["public.f.sql", file]]));
    expect(sql).toContain("select plan(8);");
    expect(sql).toContain("'public.f(p_id uuid): execute for anon refused'");
    expect(sql).toContain("'public.f(p_id uuid): execute for authenticated granted'");
    expect(sql).toContain("'public.f(p_id uuid): execute for service_role refused'");
    expect(sql).toContain("'public.f(p_id uuid): no execute for PUBLIC'");
    expect(sql).toContain("'public.f(p_id uuid): keeps «access_ended»'");
    expect(sql).toContain("pg_get_function_identity_arguments(p.oid) = 'p_id uuid'");
  });
  it("reads SECURITY DEFINER when it shares the line with STABLE (bootstrap run 44726501879, 6 false «absent»)", () => {
    const stable = file.replace("\n SECURITY DEFINER\n", "\n STABLE SECURITY DEFINER\n");
    expect(parseFile("public.f", stable)[0].definer).toBe(true);
    const invoker = file.replace("\n SECURITY DEFINER\n", "\n STABLE\n");
    expect(parseFile("public.f", invoker)[0].definer).toBe(false);
  });
  it("refuses a file without the explicit revoke (default PUBLIC execute)", () => {
    const open = file.replace(/^revoke all .*$/m, "");
    expect(() => parseFile("public.f", open)).toThrow(/default PUBLIC execute is refused/);
  });
  it("refuses a file whose signature line names another function", () => {
    expect(() => parseFile("public.g", file)).toThrow(/signature line names public.f/);
  });
});
