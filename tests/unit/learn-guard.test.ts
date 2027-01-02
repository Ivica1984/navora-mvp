import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUARD_FLOOR, guardedJournal, learningsErrors, openItems, parseBuildOrder, sperreBlock, sperreErrors,
} from "../../scripts/agents-coordination/learn-guard.mjs";

// LEARN-GUARD (FE-178 (c), ADR-294). Synthetic coordination texts only (no care data).

const HEADER = "| Item | Founder order | PR | Branch | State | Next |\n|---|---|---|---|---|---|";
const row = (id: string, pr: string, branch: string, state: string) => `| ${id} | FE-175 | ${pr} | ${branch} | ${state} | next |`;
const buildOrder = (...rows: string[]) => `# Build order\n\nProse.\n\n## Open items\n\n${HEADER}\n${rows.join("\n")}\n`;
const ITEMS = parseBuildOrder(buildOrder(
  row("TEAM-AUTOPLAN-2", "#3104", "feature/team-autoplan-2", "in-review"),
  row("AG-2", "#3115", "feature/ag-2", "in-review"),
  row("OLD-1", "#3000", "feature/old-1", "delivered"),
)).items;

const LEARN = "- **Learnings:** `docs/engineering/LEARNINGS.md` at `729036b8`, «Kernregeln» first. Applied: 1, 2, 10.";
const journal = (...lines: string[]) => `## 2027-01-02 09:09 CET · eng (scheduled run)\n\n${[LEARN, ...lines].join("\n")}\n`;

describe("LG-1 Learnings line", () => {
  it("a journal with commit and applied rules is ok", () => {
    expect(learningsErrors("x-eng.md", journal())).toEqual([]);
  });

  it("no Learnings line → error", () => {
    const errors = learningsErrors("x-eng.md", "## 2027-01-02 09:09 CET · eng\n\n- **What:** nothing.\n");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("LG-1 no line");
  });

  it("a Learnings line without a commit → error", () => {
    const errors = learningsErrors("x-eng.md", "- **Learnings:** read LEARNINGS.md. Applied: 1.");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("names no commit");
  });

  it("a Learnings line without applied rules → error", () => {
    const errors = learningsErrors("x-eng.md", "- **Learnings:** `729036b8`.");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("no applied rules");
  });

  it("the word Learnings in prose is not the field", () => {
    expect(learningsErrors("x-eng.md", "- I read the Learnings: `729036b8` Applied: 1")).toHaveLength(1);
  });
});

describe("guarded journals", () => {
  it("only eng journals named from the floor", () => {
    expect(guardedJournal(`${GUARD_FLOOR}-eng.md`)).toBe(true);
    expect(guardedJournal("2027-01-02-0909-eng.md")).toBe(true);
    expect(guardedJournal("2027-01-02-0909-2-eng.md")).toBe(true);
    expect(guardedJournal("2027-01-01-1309-eng.md")).toBe(false); // history, never edited (FE-053)
    expect(guardedJournal("2027-01-01-1441-eng.md")).toBe(true); // first journal written with the guard
    expect(guardedJournal("2027-01-02-0909-po.md")).toBe(false);
    expect(guardedJournal("README.md")).toBe(false);
  });
});

describe("LG-2 build order table", () => {
  it("parses items and keeps open ones", () => {
    expect(ITEMS.map((i) => i.id)).toEqual(["TEAM-AUTOPLAN-2", "AG-2", "OLD-1"]);
    expect(openItems(ITEMS).map((i) => i.id)).toEqual(["TEAM-AUTOPLAN-2", "AG-2"]);
  });

  it("wrong columns, unknown state, bad PR and duplicates are errors", () => {
    expect(parseBuildOrder("## Open items\n\n| Item | PR |\n|---|---|\n| A | #1 |\n").errors[0]).toContain("columns must be");
    const { errors } = parseBuildOrder(buildOrder(
      row("A-1", "#1", "feature/a", "waiting"),
      row("A-2", "3", "feature/b", "building"),
      row("A-2", "–", "–", "building"),
    ));
    expect(errors.join("\n")).toContain('state "waiting"');
    expect(errors.join("\n")).toContain('PR "3"');
    expect(errors.join("\n")).toContain("duplicate item A-2");
  });

  it("a missing heading is an error", () => {
    expect(parseBuildOrder("# nothing\n").errors[0]).toContain("not found");
  });
});

describe("LG-3 Sperre per open item", () => {
  it("a run without push and without Sperre → error naming the open items", () => {
    const errors = sperreErrors("x-eng.md", journal("- **What:** review only."), ITEMS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("TEAM-AUTOPLAN-2, AG-2");
  });

  it("a Sperre block naming every open item by ID or PR → ok", () => {
    const text = journal("- **Sperre:**", "  - #3104: stable head, waits for `aia`.", "  - AG-2: stable head, waits for `aia`.", "- **AI label:** fixed rules.");
    expect(sperreErrors("x-eng.md", text, ITEMS)).toEqual([]);
  });

  it("a Sperre block that leaves one open item out → error for that item only", () => {
    const text = journal("- **Sperre:** #3104 waits for `aia`.", "- **Other:** AG-2 is mentioned here, outside the block.");
    const errors = sperreErrors("x-eng.md", text, ITEMS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("open item AG-2 (#3115)");
  });

  it("a PR number is not matched inside a longer number", () => {
    const text = journal("- **Sperre:** #31040 and TEAM-AUTOPLAN-20 and AG-22.");
    expect(sperreErrors("x-eng.md", text, ITEMS)).toHaveLength(2);
  });

  it("regex characters in an item are taken literally (CodeQL js/incomplete-sanitization)", () => {
    const odd = [{ id: "A.1", pr: "", branch: "feature/a", state: "building" }];
    expect(sperreErrors("x-eng.md", journal("- **Sperre:** AX1 waits."), odd)).toHaveLength(1);
    expect(sperreErrors("x-eng.md", journal("- **Sperre:** A.1 waits."), odd)).toEqual([]);
  });

  it("delivered items need no Sperre; no open items → nothing required", () => {
    const done = parseBuildOrder(buildOrder(row("OLD-1", "#3000", "feature/old-1", "delivered"))).items;
    expect(sperreErrors("x-eng.md", journal(), done)).toEqual([]);
  });

  it("the block ends at the next top-level bullet", () => {
    const block = sperreBlock("- **Sperre:**\n  - #3104 waits.\n- **AI:** AG-2\n");
    expect(block).toContain("#3104");
    expect(block).not.toContain("AG-2");
  });
});

describe("LG-3 and LG-4 push line", () => {
  it("Push to a package branch of the build order → no Sperre needed", () => {
    expect(sperreErrors("x-eng.md", journal("- **Push:** feature/ag-2 `abc1234`"), ITEMS)).toEqual([]);
  });

  it("Push to a branch that is not in the build order → error (a docs branch does not count)", () => {
    const errors = sperreErrors("x-eng.md", journal("- **Push:** eng/docs-2027-01-02"), ITEMS);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("not a package branch");
  });

  it("trailing punctuation after the branch is not part of it", () => {
    expect(sperreErrors("x-eng.md", journal("- **Push:** feature/ag-2: the fix and this entry."), ITEMS, "feature/ag-2")).toEqual([]);
    expect(sperreErrors("x-eng.md", journal("- **Push:** feature/ag-2, `abc1234`"), ITEMS)).toEqual([]);
  });

  it("Push: keine counts as no push", () => {
    expect(sperreErrors("x-eng.md", journal("- **Push:** keine"), ITEMS)[0]).toContain("needs a \"Sperre:\"");
  });

  it("LG-4: Push names a branch other than the one the journal is committed on → error", () => {
    const errors = sperreErrors("x-eng.md", journal("- **Push:** feature/ag-2"), ITEMS, "eng/docs-2027-01-02");
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("LG-4");
    expect(sperreErrors("x-eng.md", journal("- **Push:** feature/ag-2"), ITEMS, "feature/ag-2")).toEqual([]);
  });
});

// Integration: the real validator on a copy of docs/agents, with the added-journal list given by the test.
const SCRIPT = join(process.cwd(), "scripts", "agents-check.mjs");
const REAL = join(process.cwd(), "docs", "agents");

function runWith(files: Record<string, string>, env: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "learn-guard-"));
  try {
    cpSync(REAL, dir, { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    const out = execFileSync(process.execPath, [SCRIPT], { env: { ...process.env, AGENTS_DIR: dir, ...env }, encoding: "utf8", stdio: "pipe" });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status: number; stderr: string };
    return { code: err.status, out: err.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("agents-check with LEARN-GUARD", () => {
  const NAME = "2099-01-01-0909-eng.md";
  const env = { AGENTS_ADDED_JOURNALS: NAME, AGENTS_HEAD_REF: "" };

  it("the real files pass", () => {
    expect(runWith({}, { AGENTS_ADDED_JOURNALS: "" }).code).toBe(0);
  });

  // LEARN-GUARD-EMPTY: the two cases below bring their own build order. They used to read the real
  // BUILD_ORDER.md and went red (job 164790416656 on PR #3151) the moment every real row was `delivered`,
  // a legal state. A test of LG-3 must not depend on today's open items.
  const OPEN_ORDER = buildOrder(
    row("TEAM-AUTOPLAN-2", "#3104", "feature/team-autoplan-2", "in-review"),
    row("OLD-1", "#3000", "feature/old-1", "delivered"),
  );
  const DONE_ORDER = buildOrder(row("OLD-1", "#3000", "feature/old-1", "delivered"));
  const BARE = "## 2099-01-01 09:09 CET · eng\n\n- **What:** nothing built.\n";

  it("a new eng journal without Learnings and without Sperre fails", () => {
    const r = runWith({ "eng/BUILD_ORDER.md": OPEN_ORDER, [`journal/${NAME}`]: BARE }, env);
    expect(r.code).toBe(1);
    expect(r.out).toContain("LG-1 no line");
    expect(r.out).toContain("LG-3 the build order has open items (TEAM-AUTOPLAN-2)");
  });

  it("every row delivered: no Sperre is needed, the Learnings line still is", () => {
    const ok = runWith({ "eng/BUILD_ORDER.md": DONE_ORDER, [`journal/${NAME}`]: journal("- **What:** nothing built.") }, env);
    expect(ok.out).not.toContain("LG-");
    expect(ok.code).toBe(0);
    const bare = runWith({ "eng/BUILD_ORDER.md": DONE_ORDER, [`journal/${NAME}`]: BARE }, env);
    expect(bare.code).toBe(1);
    expect(bare.out).toContain("LG-1 no line");
    expect(bare.out).not.toContain("LG-3");
  });

  it("a new eng journal naming every open item of the real build order passes", () => {
    const bo = parseBuildOrder(readFileSync(join(REAL, "eng", "BUILD_ORDER.md"), "utf8"));
    expect(bo.errors).toEqual([]);
    const lines = openItems(bo.items).map((i) => `  - ${i.id}: stable head, waits.`);
    const r = runWith({ [`journal/${NAME}`]: journal("- **Sperre:**", ...lines) }, env);
    expect(r.out).not.toContain("LG-");
    expect(r.code).toBe(0);
  });

  it("a missing BUILD_ORDER.md fails", () => {
    const dir = mkdtempSync(join(tmpdir(), "learn-guard-"));
    try {
      cpSync(REAL, dir, { recursive: true });
      rmSync(join(dir, "eng", "BUILD_ORDER.md"));
      let code = 0;
      let out = "";
      try {
        execFileSync(process.execPath, [SCRIPT], { env: { ...process.env, AGENTS_DIR: dir, AGENTS_ADDED_JOURNALS: "" }, encoding: "utf8", stdio: "pipe" });
      } catch (e) {
        code = (e as { status: number }).status;
        out = (e as { stderr: string }).stderr;
      }
      expect(code).toBe(1);
      expect(out).toContain("eng/BUILD_ORDER.md: missing");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// LEARN-GUARD-F1: on a PR whose base is older than the integration branch (PR #3, recovery/main → main, `app` red
// on 4ba4d4bd: job 164665270873), every journal already merged into recovery/main was read as «new» and turned
// red. A merged journal can never be fixed (FE-053), so a journal the integration branch already holds is never
// new. Real git history in a temporary repository; synthetic coordination texts only.
describe("LEARN-GUARD-F1: journals already on the integration branch are not new", () => {
  const BAD = "## 2099-01-01 09:09 CET · eng\n\n- **What:** nothing built.\n";
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

  function repo() {
    const root = mkdtempSync(join(tmpdir(), "learn-guard-f1-"));
    const agents = join(root, "docs", "agents");
    cpSync(REAL, agents, { recursive: true });
    git(root, "init", "-q", "-b", "main");
    git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "add", "-A");
    git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "commit", "-q", "-m", "base");
    git(root, "checkout", "-q", "-b", "recovery/main");
    writeFileSync(join(agents, "journal", "2099-01-01-0909-eng.md"), BAD);
    git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "add", "-A");
    git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "commit", "-q", "-m", "merged journal");
    return { root, agents };
  }

  function check(agents: string, env: Record<string, string>) {
    const base: NodeJS.ProcessEnv = { ...process.env, AGENTS_DIR: agents };
    delete base.AGENTS_ADDED_JOURNALS;
    delete base.AGENTS_BASE_REF;
    delete base.AGENTS_HEAD_REF;
    delete base.AGENTS_INTEGRATION_REF;
    try {
      const out = execFileSync(process.execPath, [SCRIPT], { env: { ...base, ...env }, encoding: "utf8", stdio: "pipe" });
      return { code: 0, out };
    } catch (e) {
      const err = e as { status: number; stderr: string };
      return { code: err.status, out: err.stderr };
    }
  }

  it("PR recovery/main → main: a journal merged into recovery/main is not checked again", () => {
    const { root, agents } = repo();
    try {
      const r = check(agents, { AGENTS_BASE_REF: "main", AGENTS_HEAD_REF: "recovery/main", AGENTS_INTEGRATION_REF: "recovery/main" });
      expect(r.out).not.toContain("2099-01-01-0909-eng.md");
      expect(r.code).toBe(0);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("a PR into recovery/main that adds a bad journal still fails, for that journal only", () => {
    const { root, agents } = repo();
    try {
      git(root, "checkout", "-q", "-b", "eng/docs-2099-01-01");
      writeFileSync(join(agents, "journal", "2099-01-01-1010-eng.md"), BAD.replace("09:09", "10:10"));
      git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "add", "-A");
      git(root, "-c", "user.email=t@navora.test", "-c", "user.name=t", "commit", "-q", "-m", "new journal");
      const r = check(agents, { AGENTS_BASE_REF: "recovery/main", AGENTS_HEAD_REF: "eng/docs-2099-01-01", AGENTS_INTEGRATION_REF: "recovery/main" });
      expect(r.code).toBe(1);
      expect(r.out).toContain("journal/2099-01-01-1010-eng.md: LG-1 no line");
      expect(r.out).not.toContain("2099-01-01-0909-eng.md");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("an integration ref that does not resolve changes nothing (the base diff still counts)", () => {
    const { root, agents } = repo();
    try {
      const r = check(agents, { AGENTS_BASE_REF: "main", AGENTS_HEAD_REF: "recovery/main", AGENTS_INTEGRATION_REF: "origin/no-such-branch" });
      expect(r.code).toBe(1);
      expect(r.out).toContain("journal/2099-01-01-0909-eng.md: LG-1 no line");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
