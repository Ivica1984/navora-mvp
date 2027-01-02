import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as served from "../../scripts/staging-served-commit.mjs";
import * as verdictScript from "../../scripts/staging-smoke-verdict.mjs";

// SMK-RESTART-NAME (approved by `po` 2026-12-16 17:41 on #2623): the staging smoke names a replaced app instance in
// its result line. It names only: no verdict, rerun, time limit or assertion changes. An unreadable start time is
// said as such and never read as «no restart».

const sha = "1aeb5459f0c3d2e1b4a5968778695a4b3c2d1e0f";
const sha2 = "de0d10f5a1b2c3d4e5f60718293a4b5c6d7e8f90";
const t1 = "2026-12-16T15:56:42.100Z";
const t2 = "2026-12-16T16:05:23.250Z";
const CHANGED = "App-Instanz während der Pfade gewechselt";
const SAME = "App-Instanz während der Pfade nicht gewechselt";
const UNREAD = "Startzeit der App-Instanz nicht lesbar";

describe("SMK-RESTART-NAME: /api/version", () => {
  it("answers the start time of the process, the same one on every read, and no further field", async () => {
    const { GET } = await import("@/app/api/version/route");
    const a = await GET().json();
    await new Promise((r) => setTimeout(r, 15));
    const b = await GET().json();
    expect(Object.keys(a).sort()).toEqual(["commit", "migration", "report_draft", "started_at"]);
    expect(a.started_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    expect(Date.parse(a.started_at)).toBeLessThanOrEqual(Date.now());
    expect(b.started_at).toBe(a.started_at);
  });
});

describe("SMK-RESTART-NAME: what the smoke reads", () => {
  it("takes commit and start time only in their exact form", () => {
    expect(served.servedField({ commit: sha, started_at: t1 }, "commit")).toBe(sha);
    expect(served.servedField({ commit: sha, started_at: t1 }, "started")).toBe(t1);
    for (const bad of [undefined, null, {}, { started_at: null }, { started_at: 5 }, { started_at: `${t1}\nX=1` }, { started_at: "gestern" }]) {
      expect(served.servedField(bad, "started")).toBe("");
    }
    expect(served.servedField({ commit: "main; ls" }, "commit")).toBe("");
  });
});

describe("SMK-RESTART-NAME: the note", () => {
  const note = verdictScript.instanceNote;
  it("another start time on the same commit is a change without a deploy", () => {
    const n = note({ startBefore: t1, startAfter: t2, before: sha, after: sha });
    expect(n).toContain(CHANGED);
    expect(n).toContain("ohne Deploy");
    expect(n).toContain(t1);
    expect(n).toContain(t2);
  });
  it("a change together with a new commit names the deploy; an unknown commit claims neither", () => {
    expect(note({ startBefore: t1, startAfter: t2, before: sha, after: sha2 })).toMatch(/gewechselt \(mit Deploy/);
    const n = note({ startBefore: t1, startAfter: t2, before: sha, after: "" });
    expect(n).toContain(CHANGED);
    expect(n).toContain("Deploy unbekannt");
  });
  it("the same start time is «nicht gewechselt»", () => {
    expect(note({ startBefore: t1, startAfter: t1, before: sha, after: sha })).toContain(SAME);
  });
  it("an unreadable value is said, and never reads as «no restart»", () => {
    for (const [a, b] of [["", t1], [t1, ""], ["", ""], [undefined, undefined], ["x", "x"]]) {
      const n = note({ startBefore: a, startAfter: b, before: sha, after: sha });
      expect(n).toContain(UNREAD);
      expect(n).not.toContain("gewechselt");
    }
  });
  it("after a rerun the last reading counts too, and a missing one is not hidden", () => {
    const base = { startBefore: t1, startAfter: t1, before: sha, after: sha2, rerun: true };
    expect(note({ ...base, startEnd: t2 })).toContain(CHANGED);
    expect(note({ ...base, startEnd: t1 })).toContain(SAME);
    expect(note({ ...base, startEnd: "" })).toContain(UNREAD);
    // a change already seen stays named, also when the last reading is missing
    expect(note({ ...base, startAfter: t2, startEnd: "" })).toContain(CHANGED);
  });
});

describe("SMK-RESTART-NAME: the verdict script", () => {
  const run = (env: Record<string, string>) => {
    const dir = mkdtempSync(join(tmpdir(), "smk-restart-"));
    const out = join(dir, "out");
    const summary = join(dir, "summary");
    writeFileSync(out, "");
    writeFileSync(summary, "");
    let code = 0;
    let log = "";
    try {
      log = execFileSync(process.execPath, ["scripts/staging-smoke-verdict.mjs"], {
        env: { PATH: process.env.PATH ?? "", GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: summary, NODE_ENV: "test", ...env } as NodeJS.ProcessEnv,
        stdio: "pipe",
      }).toString();
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      log = String((e as { stdout?: Buffer }).stdout ?? "");
    }
    return { code, log, out: readFileSync(out, "utf8"), summary: readFileSync(summary, "utf8") };
  };
  const red = { PATHS_OUTCOME: "failure", SERVED_BEFORE: sha, SERVED_AFTER: sha, FAILED_PATHS: "1" };

  it("a red window with a restart stays red, gets no rerun, and the line names it", () => {
    const r = run({ ...red, STARTED_BEFORE: t1, STARTED_AFTER: t2 });
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^state=red$/m);
    expect(r.out).toMatch(/^full=no$/m);
    expect(r.log).toContain("rerun=none");
    expect(r.log).toContain(CHANGED);
    expect(r.summary).toContain(CHANGED);
  });
  it("the start times change neither state, full nor exit code", () => {
    const starts = [{}, { STARTED_BEFORE: t1, STARTED_AFTER: t1 }, { STARTED_BEFORE: t1, STARTED_AFTER: t2 }, { STARTED_BEFORE: "", STARTED_AFTER: t2 }];
    for (const base of [red, { ...red, PATHS_OUTCOME: "success" }, { ...red, PATHS_OUTCOME: "success", OUTSIDE_PATHS: "path 23" }]) {
      const all = starts.map((s) => run({ ...base, ...s } as Record<string, string>)).map((r) => `${r.code}|${r.out}`);
      expect(new Set(all).size).toBe(1);
    }
  });
  it("no start time read: the line says so", () => {
    expect(run(red).log).toContain(UNREAD);
  });
  it("host not ready: no path ran, so nothing is said about the instance", () => {
    const r = run({ ...red, PATHS_OUTCOME: "skipped", HOST_READY: "no", STARTED_BEFORE: t1, STARTED_AFTER: t2 });
    expect(r.out).toMatch(/^state=host-not-ready$/m);
    expect(r.log).not.toContain("App-Instanz");
  });
});

describe("SMK-RESTART-NAME: workflow wiring", () => {
  const wf = readFileSync(".github/workflows/staging-smoke.yml", "utf8");
  const at = (s: string) => {
    const i = wf.indexOf(s);
    expect(i, s).toBeGreaterThan(0);
    return i;
  };
  it("reads the start time before the paths, after them, and after a rerun", () => {
    expect(at('echo "STARTED_BEFORE=')).toBeLessThan(at("id: paths"));
    expect(at('echo "STARTED_AFTER=')).toBeGreaterThan(at("id: paths"));
    expect(at('echo "STARTED_AFTER=')).toBeLessThan(at("--last-failed"));
    expect(at('echo "STARTED_END=')).toBeGreaterThan(at("--last-failed"));
    expect(at('echo "STARTED_END=')).toBeLessThan(at("id: verdict"));
  });
  it("the rerun condition does not know the start time", () => {
    const cond = wf.slice(at("id: rerun"), wf.indexOf("continue-on-error", at("id: rerun")));
    expect(cond).not.toContain("STARTED");
  });
});
