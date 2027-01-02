# R6 (AUT-407): does a new app version on navora-staging set off a long stall even when no click path runs?
# Usage: python3 deploys.py (reads bad-minutes.txt, click-path-runs.csv, render-deploys.csv beside it; same stall rule and period as onset.py).
# A deploy counts from the minute it finished (status not update_failed). "With paths" = a click path ran within 60 min after it.
import csv, datetime as dt, pathlib
HERE = pathlib.Path(__file__).parent
MIN, H = dt.timedelta(minutes=1), dt.timedelta(minutes=60)
START, END = dt.datetime(2026, 12, 12, 22, 0), dt.datetime(2026, 12, 17, 22, 11)
utc = lambda s: dt.datetime.fromisoformat(s.rstrip("Z"))
bad = []
for token in (HERE / "bad-minutes.txt").read_text().split():
    at, n = token.split("+")
    bad += [dt.datetime.strptime("2026" + at, "%Y%m%d%H%M") + i * MIN for i in range(int(n))]
with open(HERE / "click-path-runs.csv") as f:
    runs = [(utc(r["paths_started_utc"]), utc(r["paths_ended_utc"])) for r in csv.DictReader(f)]
with open(HERE / "render-deploys.csv") as f:
    deps = [utc(r["finished_utc"]) for r in csv.DictReader(f) if r["status"] != "update_failed" and r["finished_utc"]]
deps = [d for d in deps if START <= d <= END - H]
long = []
for b in bad:
    if long and b - long[-1][-1] <= 20 * MIN: long[-1].append(b)
    else: long.append([b])
long = [s for s in long if len(s) >= 10 and s[0] > START]
onsets = [s[0] for s in long]
in_stall = lambda t: any(s[0] <= t <= s[-1] for s in long)
paths_in = lambda a, e: any(ra < e and re_ > a for ra, re_ in runs)
groups = {"with paths": [], "without paths": []}
for d in deps:
    if in_stall(d): continue
    groups["with paths" if paths_in(d, d + H) else "without paths"].append(d)
for name, ds in groups.items():
    n = sum(any(d <= o <= d + H for o in onsets) for d in ds)
    print(f"deploys {name} in the next 60 min: {len(ds)}, followed by the start of a long stall within 60 min: {n}")
print(f"long stalls: {len(onsets)}")
for o in onsets:
    last = max((d for d in deps if d <= o), default=None)
    gap = f"{(o - last) / MIN:.0f} min after a deploy" if last else "no deploy before"
    run = [a for a, e in runs if a <= o <= e + MIN]
    since = f"{(o - max(run)) / MIN:.0f} min after the paths began" if run else "no path running"
    print(f"  {o:%m-%d %H:%M} UTC  {gap:24}  {since}")
