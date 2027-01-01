#!/usr/bin/env node
// Validates the official agent collaboration layer in docs/agents/ (approved 2026-10-21):
//   NEXT_CAPABILITY.md (po) · IMPLEMENTATION_STATUS.md (eng) · OPEN_DECISIONS.md (all)
//   + decisions/INDEX.md (po, decision packages; COORD5)
// Reads the first Markdown table under a given heading. No dependencies, so it also runs
// in agent sandboxes without `npm ci` (it imports only the sibling parse.mjs). Protocol and table formats: docs/agents/README.md
//   node scripts/agents-check.mjs     (AGENTS_DIR overrides the folder, for tests)
//   COORD6 freeze guard: AGENTS_BASE_REF (default origin/recovery/main) is the base revision the change is compared
//   with; AGENTS_NOW (ISO time, tests) replaces the clock.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AWAITING, PACKAGE_STATUS, readPackageIndex } from "./agents-coordination/parse.mjs";
import { approvalRecordErrors, clinicalCategoryErrors } from "./agents-coordination/clinical-categories.mjs";
import { freezeFindings, frozenMarkerErrors, readBase } from "./agents-coordination/freeze.mjs";
import { GUARD_FLOOR, guardedJournal, learningsErrors, parseBuildOrder, sperreErrors } from "./agents-coordination/learn-guard.mjs";
import { execFileSync } from "node:child_process";

const DIR = process.env.AGENTS_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "agents");

const PO_STATUS = ["draft", "approved", "accepted", "changes-requested", "withdrawn"];
const STATE = ["not-started", "analysing", "in-progress", "in-review", "ready-for-review", "delivered", "blocked"];
const ORIGIN = ["po", "eng-proposal"];
const OWNER = ["po", "eng", "owner", "legal", "clinical"];
const KIND = ["product", "technical", "legal", "financial", "regulatory", "clinical", "production"];
const NON_ENG_KINDS = ["legal", "financial", "regulatory", "clinical", "production"];
const ID = /^[A-Z][A-Z0-9]*(-[A-Za-z0-9]+)*$/;
const NONE = new Set(["", "–", "-", "—"]);

const errors = [];
const warnings = [];

function read(file) {
  const path = join(DIR, file);
  if (!existsSync(path)) {
    errors.push(`${file}: missing`);
    return "";
  }
  return readFileSync(path, "utf8");
}

/** First Markdown table under `## heading` → array of row objects keyed by header cell. */
function table(file, text, heading, columns) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start < 0) {
    errors.push(`${file}: heading "## ${heading}" not found`);
    return [];
  }
  const rows = [];
  let header = null;
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("## ")) break;
    if (!line.startsWith("|")) {
      if (header) break;
      continue;
    }
    const cells = line.replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim());
    if (!header) {
      header = cells;
      const expected = columns.join(" | ");
      if (header.join(" | ") !== expected) errors.push(`${file}: "${heading}" columns must be: ${expected}`);
      continue;
    }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (cells.length !== header.length) {
      errors.push(`${file}: row "${cells[0]}" has ${cells.length} cells, expected ${header.length}`);
      continue;
    }
    rows.push(Object.fromEntries(header.map((h, j) => [h, cells[j]])));
  }
  return rows;
}

const list = (v) => (NONE.has((v ?? "").trim()) ? [] : v.split(",").map((s) => s.trim()).filter(Boolean));
const bare = (v) => (v ?? "").replace(/[`*]/g, "").trim();

function enumCheck(file, id, col, value, allowed) {
  if (!allowed.includes(bare(value))) errors.push(`${file}: ${id}: ${col} "${value}" must be one of ${allowed.join(", ")}`);
}

function ids(file, rows) {
  const seen = new Set();
  for (const r of rows) {
    const id = bare(r.ID);
    if (!ID.test(id)) errors.push(`${file}: invalid ID "${r.ID}"`);
    if (seen.has(id)) errors.push(`${file}: duplicate ID ${id}`);
    seen.add(id);
  }
  return seen;
}

const queue = table("NEXT_CAPABILITY.md", read("NEXT_CAPABILITY.md"), "Priority queue",
  ["Rank", "ID", "Capability", "PO status", "Brief", "Why"]);
const status = table("IMPLEMENTATION_STATUS.md", read("IMPLEMENTATION_STATUS.md"), "Items",
  ["ID", "Origin", "State", "Summary", "Next", "PRs", "ADRs", "Blocked by", "Deviations"]);
const decText = read("OPEN_DECISIONS.md");
const open = table("OPEN_DECISIONS.md", decText, "Open",
  ["ID", "Owner", "Kind", "Question", "Recommendation", "Blocks", "Opened"]);
const decided = table("OPEN_DECISIONS.md", decText, "Decided", ["ID", "Owner", "Answer", "Date"]);

const queueIds = ids("NEXT_CAPABILITY.md", queue);
const statusIds = ids("IMPLEMENTATION_STATUS.md", status);
const openIds = ids("OPEN_DECISIONS.md", open);
const decidedIds = new Set(decided.map((d) => bare(d.ID)));
for (const id of openIds) if (decidedIds.has(id)) errors.push(`OPEN_DECISIONS.md: ${id} is both open and decided`);

// Priority queue (po)
queue.forEach((q, i) => {
  const id = bare(q.ID);
  if (Number(q.Rank) !== i + 1) errors.push(`NEXT_CAPABILITY.md: ${id}: rank ${q.Rank} should be ${i + 1} (ranks follow the row order)`);
  enumCheck("NEXT_CAPABILITY.md", id, "PO status", q["PO status"], PO_STATUS);
  const brief = list(q.Brief)[0];
  if (brief) {
    const path = brief.replace(/^.*\]\(/, "").replace(/\)$/, "").replace(/`/g, "");
    if (!existsSync(join(DIR, path))) errors.push(`NEXT_CAPABILITY.md: ${id}: brief ${path} does not exist`);
  } else if (bare(q["PO status"]) === "approved") {
    warnings.push(`${id} is approved but has no brief`);
  }
  if (!statusIds.has(id)) errors.push(`NEXT_CAPABILITY.md: ${id} has no row in IMPLEMENTATION_STATUS.md (engineering must acknowledge every priority)`);
});

// Implementation status (eng)
for (const s of status) {
  const id = bare(s.ID);
  enumCheck("IMPLEMENTATION_STATUS.md", id, "Origin", s.Origin, ORIGIN);
  enumCheck("IMPLEMENTATION_STATUS.md", id, "State", s.State, STATE);
  // origin po: in the PO queue, or a published PO brief (draft items waiting to enter the queue)
  if (bare(s.Origin) === "po" && !queueIds.has(id) && !existsSync(join(DIR, "briefs", `${id}.md`))) {
    errors.push(`IMPLEMENTATION_STATUS.md: ${id}: origin po but neither in NEXT_CAPABILITY.md nor in briefs/`);
  }
  const blockers = list(s["Blocked by"]).map(bare);
  for (const b of blockers) if (!openIds.has(b)) errors.push(`IMPLEMENTATION_STATUS.md: ${id}: blocked by ${b}, which is not an open decision`);
  if (bare(s.State) === "blocked" && blockers.length === 0) errors.push(`IMPLEMENTATION_STATUS.md: ${id}: state blocked requires "Blocked by"`);
  const prs = list(s.PRs);
  if (bare(s.State) === "delivered" && prs.length === 0) errors.push(`IMPLEMENTATION_STATUS.md: ${id}: state delivered requires PRs`);
  for (const pr of prs) if (!/^#\d+$/.test(pr)) errors.push(`IMPLEMENTATION_STATUS.md: ${id}: PR "${pr}" must look like #23`);
  const q = queue.find((x) => bare(x.ID) === id);
  if (q && bare(s.State) === "delivered" && bare(q["PO status"]) === "approved") warnings.push(`${id} is delivered and waits for PO acceptance`);
}

// Decisions (all)
for (const d of open) {
  const id = bare(d.ID);
  enumCheck("OPEN_DECISIONS.md", id, "Owner", d.Owner, OWNER);
  enumCheck("OPEN_DECISIONS.md", id, "Kind", d.Kind, KIND);
  if (NON_ENG_KINDS.includes(bare(d.Kind)) && bare(d.Owner) === "eng") {
    errors.push(`OPEN_DECISIONS.md: ${id}: ${bare(d.Kind)} decisions cannot be owned by eng`);
  }
  for (const b of list(d.Blocks).map(bare)) {
    if (!statusIds.has(b)) errors.push(`OPEN_DECISIONS.md: ${id} blocks ${b}, which has no row in IMPLEMENTATION_STATUS.md`);
  }
}
for (const d of decided) {
  enumCheck("OPEN_DECISIONS.md", bare(d.ID), "Owner", d.Owner, OWNER);
  if (NONE.has(d.Answer.trim())) errors.push(`OPEN_DECISIONS.md: ${bare(d.ID)}: decided without an answer`);
}

// Decision packages (COORD5): decisions/INDEX.md is the authoritative package state (DECISION_PACKAGES.md).
const HUMAN = ["owner", "legal", "clinical"];
const indexPath = join(DIR, "decisions", "INDEX.md");
const pkgs = existsSync(indexPath) ? readPackageIndex(readFileSync(indexPath, "utf8")) : [];
if (!existsSync(indexPath) && open.some((d) => HUMAN.includes(bare(d.Owner)))) errors.push("decisions/INDEX.md: missing");
const pkgById = new Map();
for (const p of pkgs) {
  if (pkgById.has(p.id)) errors.push(`decisions/INDEX.md: duplicate ID ${p.id}`);
  pkgById.set(p.id, p);
  if (!PACKAGE_STATUS.includes(p.status)) {
    errors.push(`decisions/INDEX.md: ${p.id}: package status "${p.status}" must be one of ${PACKAGE_STATUS.join(", ")}`);
  }
  if ((AWAITING.test(p.status) || p.status === "po-decided") && !existsSync(join(DIR, "decisions", `${p.id}.md`))) {
    errors.push(`decisions/INDEX.md: ${p.id}: status "${p.status}" requires decisions/${p.id}.md`);
  }
  if (!openIds.has(p.id) && !decidedIds.has(p.id)) errors.push(`decisions/INDEX.md: ${p.id} is neither in Open nor in Decided`);
  if ((p.status === "po-decided" || p.status === "decided") && openIds.has(p.id)) {
    warnings.push(`${p.id}: package is ${p.status} but the row is still in Open (record it in Decided; the issue stays a decision-package issue)`);
  }
}
for (const d of open) {
  const id = bare(d.ID);
  if (HUMAN.includes(bare(d.Owner)) && !pkgById.has(id)) errors.push(`decisions/INDEX.md: ${id} (owner ${bare(d.Owner)}) is open but has no INDEX row`);
}

// COORD6 (ADR-110, README rule 9): frozen packages stay frozen. COORD6-1 on the files as they are; COORD6-2 to -4
// on the change from the base revision (merge base of AGENTS_BASE_REF and HEAD). Reads docs/agents only.
if (existsSync(indexPath)) errors.push(...frozenMarkerErrors(readFileSync(indexPath, "utf8")));
{
  const ref = process.env.AGENTS_BASE_REF || "origin/recovery/main";
  const now = process.env.AGENTS_NOW ? new Date(process.env.AGENTS_NOW) : new Date();
  const base = readBase(DIR, ref);
  if (Number.isNaN(now.getTime())) {
    errors.push(`AGENTS_NOW "${process.env.AGENTS_NOW}" is not a valid time`);
  } else if (base.skip) {
    console.warn(`agents: COORD6 freeze checks (2 to 4) skipped: ${base.skip}`);
  } else {
    const headText = (file) => (existsSync(join(DIR, file)) ? readFileSync(join(DIR, file), "utf8") : null);
    const baseIndex = base.show("decisions/INDEX.md") ?? "";
    const ids = readPackageIndex(baseIndex).filter((p) => AWAITING.test(p.status)).map((p) => p.id);
    const side = (get) => ({
      index: get("decisions/INDEX.md") ?? "",
      decisions: get("OPEN_DECISIONS.md") ?? "",
      journal: get("JOURNAL.md") ?? "",
      packages: Object.fromEntries(ids.map((id) => [id, get(`decisions/${id}.md`)])),
    });
    const f = freezeFindings({ base: side(base.show), head: side(headText), now });
    errors.push(...f.errors);
    warnings.push(...f.warnings);
  }
}

// LEARN-GUARD (FE-178 (c), ADR-294): new `eng` journals prove step 0 (LG-1) and, while the founder build order in
// eng/BUILD_ORDER.md has open items, a run without a package push names a `Sperre:` per open item (LG-3, LG-4).
// "New" = added against the base revision (AGENTS_BASE_REF, as COORD6); AGENTS_ADDED_JOURNALS (comma list, tests)
// replaces that list; a journal already on AGENTS_INTEGRATION_REF (default origin/recovery/main) is never new
// (LEARN-GUARD-F1). Without a base (sandbox copy, watcher) no journal is checked, with a warning: it is unknown
// which journals are new, and a merged journal must never turn red later (journals are never edited, FE-053).
{
  const boPath = join(DIR, "eng", "BUILD_ORDER.md");
  const bo = existsSync(boPath) ? parseBuildOrder(readFileSync(boPath, "utf8")) : { items: [], errors: ["eng/BUILD_ORDER.md: missing (LEARN-GUARD)"] };
  errors.push(...bo.errors);
  const jdir = join(DIR, "journal");
  const present = existsSync(jdir) ? readdirSync(jdir).filter(guardedJournal) : [];
  let added = null;
  if (process.env.AGENTS_ADDED_JOURNALS !== undefined) {
    added = process.env.AGENTS_ADDED_JOURNALS.split(",").map((s) => s.trim()).filter(Boolean);
  } else {
    try {
      const g = (args) => execFileSync("git", ["-C", DIR, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const ref = process.env.AGENTS_BASE_REF || "origin/recovery/main";
      const rev = g(["merge-base", g(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]).trim(), "HEAD"]).trim();
      const names = [
        ...g(["diff", "--name-only", "--relative", "--diff-filter=A", rev, "--", "journal"]).split("\n"),
        ...g(["ls-files", "--others", "--exclude-standard", "--", "journal"]).split("\n"),
      ];
      added = names.map((n) => n.trim().replace(/^journal\//, "")).filter(Boolean);
      // LEARN-GUARD-F1: a journal the integration branch already holds is merged and can never be fixed (FE-053),
      // so it is not new, whatever the PR base is (PR #3 compares recovery/main with the much older main).
      // If the integration ref does not resolve, the base diff alone counts (checks more, never less).
      const integration = process.env.AGENTS_INTEGRATION_REF || "origin/recovery/main";
      let merged = null;
      try {
        const rev = g(["rev-parse", "--verify", "--quiet", `${integration}^{commit}`]).trim();
        merged = new Set(g(["ls-tree", "--name-only", rev, "--", "journal/"]).split("\n").map((n) => n.trim().replace(/^journal\//, "")).filter(Boolean));
      } catch {
        merged = null;
      }
      if (merged) added = added.filter((n) => !merged.has(n));
    } catch {
      added = null;
    }
  }
  const journalText = (n) => readFileSync(join(jdir, n), "utf8");
  if (added === null) {
    // Without a base it is unknown which journals are new; merged ones cannot be fixed (FE-053), so none is checked.
    console.warn(`agents: LEARN-GUARD journal checks skipped (no base revision; ${present.length} eng journals named from ${GUARD_FLOOR} not read)`);
  } else {
    for (const n of added.filter(guardedJournal)) {
      if (!existsSync(join(jdir, n))) continue;
      const text = journalText(n);
      errors.push(...learningsErrors(n, text));
      errors.push(...sperreErrors(n, text, bo.items, process.env.AGENTS_HEAD_REF || undefined));
    }
  }
}

// DOOR1-14 (CGR-61, ADR-093): a clinical safety-alert category needs an APPROVED Clinical Rule Register row.
// MIGRATIONS_DIR overrides the folder (tests); the register is read from the agents folder (CLINICAL_DIR overrides
// the clinical folder, tests only).
const MIGRATIONS = process.env.MIGRATIONS_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");
const CLINICAL = process.env.CLINICAL_DIR ?? join(DIR, "clinical");
const registerPath = join(CLINICAL, "CLINICAL_RULE_REGISTER.md");
const registerText = existsSync(registerPath) ? readFileSync(registerPath, "utf8") : null;
if (existsSync(MIGRATIONS)) {
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()
    .map((name) => ({ name, sql: readFileSync(join(MIGRATIONS, name), "utf8") }));
  errors.push(...clinicalCategoryErrors(files, registerText));
}
// COND1-10 = DOOR1-16 (CGR-68, ADR-097): an APPROVED register row needs an approval record clinical/approvals/CR-nnn.md.
errors.push(...approvalRecordErrors(registerText, (rel) => {
  const p = join(CLINICAL, rel);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}));

if (errors.length) {
  console.error("docs/agents is inconsistent:\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(
  `agents: ok (${queue.length} priorities, ${status.length} status rows, ${open.length} open / ${decided.length} decided decisions)` +
    (warnings.length ? `\nneeds attention:\n- ${warnings.join("\n- ")}` : "")
);
