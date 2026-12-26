#!/usr/bin/env node
// TEAM-HYDRATE (brief `docs/agents/briefs/TEAM-HYDRATE.md` H2, H3; CGR-342; probe #2297): makes «no button left
// unexamined» checkable for every later pull request instead of a convention repeated in ~20 components.
//
// Rule 1 (H2, H3): every page of the team routes (`src/app/(protected)/team/**/page.tsx`, `src/app/(protected)/field/
//   **/page.tsx`) renders its content inside <HydrationGate>, so no form control there is tappable before hydration.
//   A page that renders no form control at all states it with a comment `hydrate-exempt: <reason>`.
// Rule 2 (H3 privacy finding on #2297): a <form> with an `onSubmit` handler and neither `action` nor `method` is
//   submitted natively as GET before its handler exists, which writes every field (for example a typed observation)
//   into the address, the browser history and possibly request logs. Such a form must carry `method="post"` (fields
//   then travel in the request body). Applies to all of `src/`, because the leak does not depend on the route.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** The opening tags `<form …>` of a TSX source, with JSX expressions in braces kept whole. */
export function formOpeningTags(source) {
  const tags = [];
  const re = /<form(?=[\s>])/g;
  let m;
  while ((m = re.exec(source))) {
    let depth = 0;
    let quote = null;
    let i = m.index + 5;
    for (; i < source.length; i++) {
      const c = source[i];
      if (quote) {
        if (c === quote && source[i - 1] !== "\\") quote = null;
        continue;
      }
      if (depth > 0 && (c === '"' || c === "'" || c === "`")) {
        quote = c;
        continue;
      }
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    const line = source.slice(0, m.index).split("\n").length;
    tags.push({ line, tag: source.slice(m.index, i + 1) });
  }
  return tags;
}

/** Attribute names on the top level of an opening tag (not inside braces). */
export function topLevelAttributes(tag) {
  const names = new Set();
  let depth = 0;
  let quote = null;
  let top = "";
  for (let i = 0; i < tag.length; i++) {
    const c = tag[i];
    if (quote) {
      if (c === quote && tag[i - 1] !== "\\") quote = null;
      if (depth === 0) top += " ";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      if (depth === 0) top += " ";
      continue;
    }
    if (c === "{") depth++;
    if (depth === 0) top += c;
    else top += " ";
    if (c === "}") depth--;
  }
  for (const a of top.matchAll(/\s([A-Za-z][\w-]*)\s*=/g)) names.add(a[1]);
  for (const a of top.matchAll(/\s([A-Za-z][\w-]*)(?=[\s>/])/g)) names.add(a[1]);
  return names;
}

/** Rule 2: forms with onSubmit and neither action nor method. */
export function unsafeNativeForms(files) {
  const problems = [];
  for (const { name, content } of files) {
    for (const { line, tag } of formOpeningTags(content)) {
      const attrs = topLevelAttributes(tag);
      if (attrs.has("onSubmit") && !attrs.has("action") && !attrs.has("method")) {
        problems.push(`${name}:${line}: <form onSubmit> without action or method; add method="post" so a submit before hydration never puts its fields into the URL (TEAM-HYDRATE H3)`);
      }
    }
  }
  return problems;
}

/** Rule 1: team-route pages render inside HydrationGate (or say why not). */
export function ungatedTeamPages(files) {
  const problems = [];
  for (const { name, content } of files) {
    if (/hydrate-exempt:[ \t]*\S/.test(content)) continue;
    if (!/<HydrationGate[\s>]/.test(content)) {
      problems.push(`${name}: team-route page without <HydrationGate>; wrap the page content or state «hydrate-exempt: <reason>» (TEAM-HYDRATE H2)`);
    }
  }
  return problems;
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const read = (name) => ({ name, content: readFileSync(name, "utf8") });
  const all = walk("src").map(read);
  const pages = all.filter(({ name }) => /^src\/app\/\(protected\)\/(team|field)(\/.*)?\/page\.tsx$/.test(name));
  const problems = [...ungatedTeamPages(pages), ...unsafeNativeForms(all)];
  problems.forEach((p) => console.error(`::error title=hydration guard (TEAM-HYDRATE)::${p}`));
  if (problems.length === 0) {
    console.log(`hydration-guard: ${pages.length} team-route pages gated; no onSubmit form without action or method in ${all.length} files`);
  }
  process.exit(problems.length ? 1 : 0);
}
