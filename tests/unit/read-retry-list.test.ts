import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPEATABLE_READS } from "@/lib/supabase/repeatable-reads";

// READ-RETRY: the app's list and the list proven read-only in the database must be the same.
const sql = readFileSync("supabase/tests/database/241_read_retry_list.test.sql", "utf8");
const proven = [...sql.slice(sql.indexOf("insert into listed(fn) values"), sql.indexOf("create function pg_temp.bodies")).matchAll(/\('([a-z0-9_]+)'\)/g)].map((m) => m[1]);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(p) ? [readFileSync(p, "utf8")] : [];
  });
}

describe("READ-RETRY list", () => {
  it("is exactly the list pgTAP 241 proves read-only", () => {
    expect([...REPEATABLE_READS].sort()).toEqual([...proven].sort());
    expect(new Set(proven).size).toBe(proven.length);
  });

  it("names only functions the app calls", () => {
    const code = sources("src").join("\n");
    expect([...REPEATABLE_READS].filter((fn) => !new RegExp(`\\.rpc\\(\\s*"${fn}"`).test(code))).toEqual([]);
  });
});
