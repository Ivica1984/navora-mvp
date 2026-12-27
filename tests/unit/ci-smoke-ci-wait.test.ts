import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CI_QUEUE_SLACK_MINUTES,
  RENDER_WAIT_MINUTES,
  ciBudgetMinutes,
  pollUntil,
  resolveCiWaitMinutes,
  workflowJobs,
} from "../../scripts/staging-smoke-after-merge.mjs";
import { MAX_WAIT_MINUTES as HOST_WAIT_MINUTES } from "../../scripts/staging-smoke-host-ready.mjs";

// CI-SMOKE-CI-WAIT (ADR-293, brief docs/agents/briefs/CI-SMOKE-CI-WAIT.md): the post-merge staging checks wait as
// long as the real `ci` run can take, so a green `ci` is never followed by a red «precondition … after N min».
// The wait is read from ci.yml at run time; this file holds the two job limits that contain the wait to it.

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const CI = read(".github/workflows/ci.yml");
const VERSION = read(".github/workflows/staging-version.yml");
const SMOKE = read(".github/workflows/staging-smoke.yml");

// Measured `ci` push runs on recovery/main (run_started_at to updated_at, read by `eng` 2026-12-27 05:15 CET).
// Slowest daytime green run of the last 40: run 51786713604 on 3d8a9877, 44.6 min. Night (ADR-292, a push between
// 23:00 and 00:00 Zurich): guard up to 60.5 min + slowest e2e job 43.6 min (job 160654284591) + the `staging` job.
const SLOWEST_DAY_CI_MIN = 44.6;
const SLOWEST_E2E_JOB_MIN = 43.6;
const LONGEST_GUARD_WAIT_MIN = 60.5;
// Steps before and after the waits (checkout with full history, setup-node, psql), generous.
const SETUP_MIN = 3;
// pollUntil may overshoot its deadline by one call: gh api (two calls) or one /api/version fetch (20 s limit).
const CALL_OVERSHOOT_MIN = 1;

/** Worst case of the shell loop in staging-version: N × (sleep + curl --max-time), read from the step itself. */
function versionRenderLoopMinutes(yaml: string): number {
  const step = /- name: Read the app version[\s\S]*?(?=\n      - name: )/.exec(yaml)?.[0] ?? "";
  const n = Number(/for i in \$\(seq 1 (\d+)\)/.exec(step)?.[1]);
  const sleep = Number(/\n\s+sleep (\d+)\n/.exec(step)?.[1]);
  const curl = Number(/curl -fsS --max-time (\d+)/.exec(step)?.[1]);
  return (n * (sleep + curl)) / 60;
}

/**
 * Every place where a job limit no longer contains the `ci` wait. Empty = the numbers agree.
 * @param waitOverride a WAIT_CI_MINUTES value as a workflow would set it (the old default was 50)
 */
function findings(ciYaml: string, versionYaml: string, smokeYaml: string, waitOverride?: string): string[] {
  const out: string[] = [];
  const budget = ciBudgetMinutes(ciYaml).minutes;
  const wait = resolveCiWaitMinutes(waitOverride, () => ciYaml).minutes;
  if (wait < budget) out.push(`ci wait ${wait} min is below the ci budget ${budget} min`);

  const version = workflowJobs(versionYaml).get("match")?.timeout ?? NaN;
  const needVersion = SETUP_MIN + wait + CALL_OVERSHOOT_MIN + versionRenderLoopMinutes(versionYaml);
  if (!(version >= needVersion)) out.push(`staging-version limit ${version} < ${needVersion.toFixed(1)}`);

  const host = workflowJobs(smokeYaml).get("host-ready")?.timeout ?? NaN;
  const needHost =
    SETUP_MIN + wait + CALL_OVERSHOOT_MIN + RENDER_WAIT_MINUTES + CALL_OVERSHOOT_MIN + HOST_WAIT_MINUTES + CALL_OVERSHOOT_MIN;
  if (!(host >= needHost)) out.push(`staging-smoke host-ready limit ${host} < ${needHost}`);
  return out;
}

describe("the ci budget is read from ci.yml (acceptance 1)", () => {
  const b = ciBudgetMinutes(CI);

  it("is the e2e budget including the run-day guard, plus the staging job, one queued staging job and slack", () => {
    expect(b).toEqual({
      minutes: 120 + 15 + 15 + CI_QUEUE_SLACK_MINUTES,
      slowestNeed: "e2e",
      slowestNeedMinutes: 120,
      stagingMinutes: 15,
      slack: CI_QUEUE_SLACK_MINUTES,
    });
  });

  it("covers the measured runs: the slowest daytime ci and a night run with the full guard wait", () => {
    expect(b.minutes).toBeGreaterThan(SLOWEST_DAY_CI_MIN);
    expect(b.minutes).toBeGreaterThan(LONGEST_GUARD_WAIT_MIN + SLOWEST_E2E_JOB_MIN + b.stagingMinutes);
  });

  it("follows ci.yml: a longer e2e limit makes a longer wait (one source, no second constant)", () => {
    const longer = CI.replace(/(\n  e2e:\n[\s\S]*?\n    timeout-minutes: )120/, "$1150");
    expect(longer).not.toBe(CI);
    expect(ciBudgetMinutes(longer).minutes).toBe(b.minutes + 30);
  });

  it("fails closed when ci.yml cannot be read that way", () => {
    expect(() => ciBudgetMinutes("")).toThrow(/no `staging` job/);
    expect(() => ciBudgetMinutes(CI.replace(/(\n  staging:\n[\s\S]*?\n    )needs: \[[^\]]*\]/, "$1needs: [ghost]"))).toThrow(
      /ghost/,
    );
  });
});

describe("WAIT_CI_MINUTES", () => {
  it("is set by no workflow: the default comes from ci.yml", () => {
    expect(VERSION).not.toContain("WAIT_CI_MINUTES");
    expect(SMOKE).not.toContain("WAIT_CI_MINUTES");
    expect(resolveCiWaitMinutes(undefined, () => CI).minutes).toBe(ciBudgetMinutes(CI).minutes);
    expect(resolveCiWaitMinutes("", () => CI).minutes).toBe(ciBudgetMinutes(CI).minutes);
  });
  it("set by hand it wins, and a value that is not a positive number fails", () => {
    expect(resolveCiWaitMinutes("30", () => CI)).toEqual({ minutes: 30, source: "WAIT_CI_MINUTES" });
    expect(() => resolveCiWaitMinutes("zero", () => CI)).toThrow(/not a positive number/);
    expect(() => resolveCiWaitMinutes("0", () => CI)).toThrow(/not a positive number/);
  });
});

describe("job limits contain the wait (acceptance 1 to 4)", () => {
  it("positive: the current numbers agree", () => {
    expect(findings(CI, VERSION, SMOKE)).toEqual([]);
  });

  it("negative: the old numbers (50 min wait, limits 75 and 95) are red", () => {
    const oldVersion = VERSION.replace(/\n    timeout-minutes: \d+\n/, "\n    timeout-minutes: 75\n");
    const oldSmoke = SMOKE.replace(/(\n  host-ready:\n[\s\S]*?\n    timeout-minutes: )\d+/, "$195");
    expect(oldVersion).not.toBe(VERSION);
    expect(oldSmoke).not.toBe(SMOKE);
    // As before this fix: WAIT_CI_MINUTES 50 is below the ci budget, and staging-version cannot even hold its own
    // Render loop on top of it (3 + 50 + 1 + 33.3 > 75).
    const f = findings(CI, oldVersion, oldSmoke, "50");
    expect(f).toHaveLength(2);
    expect(f[0]).toContain("ci wait 50 min is below the ci budget 160 min");
    expect(f[1]).toContain("staging-version limit 75");
    // The derived wait with the old job limits: both limits are too short.
    expect(findings(CI, oldVersion, oldSmoke)).toEqual([
      expect.stringContaining("staging-version limit 75"),
      expect.stringContaining("staging-smoke host-ready limit 95"),
    ]);
  });

  it("negative: a longer e2e limit in ci.yml without longer job limits is red", () => {
    const longer = CI.replace(/(\n  e2e:\n[\s\S]*?\n    timeout-minutes: )120/, "$1150");
    expect(findings(longer, VERSION, SMOKE)).toHaveLength(2);
  });

  it("the Render loop of staging-version is read from the step (40 × (30 s + 20 s))", () => {
    expect(versionRenderLoopMinutes(VERSION)).toBeCloseTo(33.33, 1);
  });

  it("acceptance 2: the click-path job needs host-ready (its repeat of the wait returns at once) and keeps 90", () => {
    const smoke = SMOKE.slice(SMOKE.indexOf("\n  smoke:\n"), SMOKE.indexOf("\n  full:"));
    expect(workflowJobs(SMOKE).get("smoke")?.needs).toContain("host-ready");
    expect(workflowJobs(SMOKE).get("smoke")?.timeout).toBe(90);
    expect(smoke).toContain("node scripts/staging-smoke-after-merge.mjs");
  });

  it("acceptance 5: the outside-hours stop and every check step stay", () => {
    expect(SMOKE).toContain("node scripts/staging-smoke-hours.mjs check");
    expect(SMOKE).toContain("node scripts/staging-smoke-hours.mjs closed");
    expect(VERSION).toContain("node scripts/staging-smoke-after-merge.mjs --ci-only");
    expect(SMOKE.match(/node scripts\/staging-smoke-after-merge\.mjs\n/g)).toHaveLength(2);
  });
});

describe("pollUntil: the wait is wall-clock time, not a count of tries", () => {
  // A fake clock: each step takes `stepS` seconds, each sleep moves the clock by its own length.
  const clock = (stepS: number) => {
    let t = 0;
    return {
      now: () => t,
      sleep: async (s: number) => {
        t += s * 1000;
      },
      step: (state: string) => async () => {
        t += stepS * 1000;
        return { state };
      },
      elapsedMin: () => t / 60_000,
    };
  };

  it("stops at the deadline even when each call takes 30 s (the old loop ran 1.5× as long)", async () => {
    const c = clock(30);
    const r = await pollUntil({ step: c.step("wait"), minutes: 50, intervalS: 60, now: c.now, sleep: c.sleep });
    expect(r.last.state).toBe("wait");
    expect(c.elapsedMin()).toBeLessThanOrEqual(50 + 0.5); // at most one call past the deadline
    expect(r.calls).toBeLessThan(50); // the old loop made 50 calls = 75 min here
  });

  it("returns at once on go or fail", async () => {
    for (const state of ["go", "fail"]) {
      const c = clock(1);
      const r = await pollUntil({ step: c.step(state), minutes: 50, intervalS: 60, now: c.now, sleep: c.sleep });
      expect(r).toMatchObject({ calls: 1, last: { state } });
    }
  });

  it("the last sleep does not run past the deadline", async () => {
    const c = clock(0);
    await pollUntil({ step: c.step("wait"), minutes: 1.5, intervalS: 60, now: c.now, sleep: c.sleep });
    expect(c.elapsedMin()).toBe(1.5);
  });
});
