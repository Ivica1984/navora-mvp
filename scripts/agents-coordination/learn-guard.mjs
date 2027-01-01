// LEARN-GUARD (founder FE-178 (c), pulled forward by the founder live on 2027-01-01; ADR-294).
// A rule that every run should only read does not hold (six repeats up to 2026-12-17), so a machine checks it:
//   LG-1  every new `eng` journal names `Learnings: <commit>` and the rules it applied;
//   LG-2  docs/agents/eng/BUILD_ORDER.md (the open founder build order) has the agreed table;
//   LG-3  while the build order has open items, a new `eng` journal either names the package branch it pushed to
//         (`Push: <branch>`, a branch of the build order) or has a `Sperre:` block naming every open item;
//   LG-4  a `Push:` branch must be the branch the journal is committed on, when CI names it (AGENTS_HEAD_REF).
// Pure functions only (no file or git access), so the unit tests need no repository. No care data.

// Head branches of a promotion PR (recovery/main → main): its journals were checked when they entered recovery/main.
export const PROMOTION_HEADS = ["recovery/main", "main"];
export const GUARD_FLOOR = "2027-01-01-1441"; // first eng journal written with the guard; older ones are history (FE-053: never edited)
export const ENG_JOURNAL = /^(\d{4}-\d{2}-\d{2}-\d{4})(-\d+)?-eng\.md$/;
export const BUILD_ORDER_STATES = ["building", "in-review", "merged", "delivered"];
export const BUILD_ORDER_COLUMNS = ["Item", "Founder order", "PR", "Branch", "State", "Next"];
const NONE = /^(–|-|—|none|keine?|kein)$/i;

/** @typedef {{ id: string, pr: string, branch: string, state: string }} BuildItem */

const bare = (v) => (v ?? "").replace(/[`*]/g, "").trim();

/** Journal files the guard reads: `eng` entries named at or after the floor. */
export function guardedJournal(name) {
  const m = ENG_JOURNAL.exec(name);
  return Boolean(m) && m[1] >= GUARD_FLOOR;
}

/** Text of a field line such as `- **Learnings:** …` or `Push: …` (first match), or null. */
function field(text, label) {
  const re = new RegExp(`^\\s*(?:[-*]\\s+)?(?:\\*\\*)?${label}:(?:\\*\\*)?[ \\t]*(.*)$`, "m");
  const m = re.exec(text);
  return m ? m[1].trim() : null;
}

/** LG-1: `Learnings:` with a commit of LEARNINGS.md and the applied rules. */
export function learningsErrors(name, text) {
  const line = field(text, "Learnings");
  if (line === null) return [`journal/${name}: LG-1 no line "Learnings: <commit>" (FE-178 (a), CLAUDE.md step 0)`];
  const errors = [];
  if (!/`[0-9a-f]{7,40}`/.test(line)) errors.push(`journal/${name}: LG-1 "Learnings:" names no commit in backticks (7 to 40 hex digits)`);
  if (!/(Applied|Angewendet|angewendet|applied)[^:]*:\s*\S/.test(line)) {
    errors.push(`journal/${name}: LG-1 "Learnings:" names no applied rules ("Applied: …")`);
  }
  return errors;
}

/**
 * LG-2: BUILD_ORDER.md → { items, errors }. Table under `## Open items`.
 * @param {string | null | undefined} text
 * @returns {{ items: BuildItem[], errors: string[] }}
 */
export function parseBuildOrder(text) {
  const errors = [];
  const lines = (text ?? "").split("\n");
  const start = lines.findIndex((l) => l.trim() === "## Open items");
  if (start < 0) return { items: [], errors: ['eng/BUILD_ORDER.md: LG-2 heading "## Open items" not found'] };
  /** @type {BuildItem[]} */
  const items = [];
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
      if (header.join(" | ") !== BUILD_ORDER_COLUMNS.join(" | ")) {
        errors.push(`eng/BUILD_ORDER.md: LG-2 columns must be: ${BUILD_ORDER_COLUMNS.join(" | ")}`);
        return { items: [], errors };
      }
      continue;
    }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
    if (cells.length !== header.length) {
      errors.push(`eng/BUILD_ORDER.md: LG-2 row "${cells[0]}" has ${cells.length} cells, expected ${header.length}`);
      continue;
    }
    const row = Object.fromEntries(header.map((h, j) => [h, cells[j]]));
    const item = { id: bare(row.Item), pr: bare(row.PR), branch: bare(row.Branch), state: bare(row.State) };
    if (!/^[A-Z][A-Z0-9]*(-[A-Za-z0-9]+)*$/.test(item.id)) errors.push(`eng/BUILD_ORDER.md: LG-2 invalid item "${row.Item}"`);
    if (!BUILD_ORDER_STATES.includes(item.state)) {
      errors.push(`eng/BUILD_ORDER.md: LG-2 ${item.id}: state "${row.State}" must be one of ${BUILD_ORDER_STATES.join(", ")}`);
    }
    if (!NONE.test(item.pr) && !/^#\d+$/.test(item.pr)) errors.push(`eng/BUILD_ORDER.md: LG-2 ${item.id}: PR "${row.PR}" must look like #23 or –`);
    if (NONE.test(item.pr)) item.pr = "";
    if (NONE.test(item.branch)) item.branch = "";
    if (items.some((x) => x.id === item.id)) errors.push(`eng/BUILD_ORDER.md: LG-2 duplicate item ${item.id}`);
    items.push(item);
  }
  if (!header) errors.push('eng/BUILD_ORDER.md: LG-2 no table under "## Open items"');
  return { items, errors };
}

/**
 * Items that are still a rest point of the build order (everything not yet delivered on staging).
 * @param {BuildItem[]} items
 * @returns {BuildItem[]}
 */
export const openItems = (items) => items.filter((i) => i.state !== "delivered");

/** The `Sperre:` block: from its line to the next top-level bullet, heading or end. */
export function sperreBlock(text) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^\s*(?:[-*]\s+)?(?:\*\*)?Sperre:/.test(l));
  if (start < 0) return null;
  const indent = lines[start].match(/^\s*/)[0].length;
  const out = [lines[start]];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^#{1,6}\s/.test(l)) break;
    if (/^\s*[-*]\s+/.test(l) && l.match(/^\s*/)[0].length <= indent) break;
    out.push(l);
  }
  return out.join("\n");
}

/** @param {string} s */
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");

/** @param {string} block @param {BuildItem} item */
const mentions = (block, item) =>
  new RegExp(`(^|[^A-Za-z0-9-])${literal(item.id)}($|[^A-Za-z0-9-])`).test(block) ||
  Boolean(item.pr && new RegExp(`${literal(item.pr)}(?!\\d)`).test(block));

/**
 * LG-3 and LG-4 for one new journal.
 * @param {string} name   file name
 * @param {string} text   journal text
 * @param {BuildItem[]} items   parsed build-order items (all)
 * @param {string} [headRef] the branch the journal is committed on, when known (CI: GITHUB_HEAD_REF)
 */
export function sperreErrors(name, text, items, headRef) {
  const open = openItems(items);
  const errors = [];
  const push = field(text, "Push");
  // first word of the field, without punctuation that ends it in prose ("feature/ag-2: the fix …")
  const first = push === null ? "" : (bare(push).split(/\s/)[0] ?? "").replace(/[:;,.]+$/, "");
  const pushed = push !== null && !NONE.test(first);
  if (pushed) {
    const branch = first;
    const known = items.map((i) => i.branch).filter(Boolean);
    if (!known.includes(branch)) {
      errors.push(`journal/${name}: LG-3 "Push: ${branch}" is not a package branch of eng/BUILD_ORDER.md (${known.join(", ") || "none"})`);
    } else if (headRef && headRef !== branch) {
      errors.push(`journal/${name}: LG-4 "Push: ${branch}" but the journal is committed on ${headRef}`);
    }
    return errors;
  }
  if (open.length === 0) return errors;
  const block = sperreBlock(text);
  if (block === null) {
    return [`journal/${name}: LG-3 the build order has open items (${open.map((i) => i.id).join(", ")}) and the run names no "Push: <package branch>", so it needs a "Sperre:" line per open item (FE-178 (c), Kernregel 2)`];
  }
  for (const item of open) {
    if (!mentions(block, item)) errors.push(`journal/${name}: LG-3 "Sperre:" does not name open item ${item.id}${item.pr ? ` (${item.pr})` : ""}`);
  }
  return errors;
}
