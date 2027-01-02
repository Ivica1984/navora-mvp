# R6: did a long stall of navora-staging begin while the click paths ran? Usage: python3 onset.py (reads the two files beside it).
# bad-minutes.txt: MMDDHHMM+n (UTC), n bad minutes in a row. Bad: one of the two every-minute pg_cron jobs failed or ran longer than 30 s.
import csv, datetime as dt, pathlib
HERE = pathlib.Path(__file__).parent
MIN = dt.timedelta(minutes=1)
START, END = dt.datetime(2026, 12, 12, 22, 0), dt.datetime(2026, 12, 17, 22, 11)
bad = []
for token in (HERE / "bad-minutes.txt").read_text().split():
    at, n = token.split("+")
    bad += [dt.datetime.strptime("2026" + at, "%Y%m%d%H%M") + i * MIN for i in range(int(n))]
utc = lambda s: dt.datetime.fromisoformat(s.rstrip("Z"))
with open(HERE / "click-path-runs.csv") as f:
    runs = [(utc(r["paths_started_utc"]), utc(r["paths_ended_utc"])) for r in csv.DictReader(f)]
runs = [r for r in runs if r[1] > START]
hit = lambda a, e, at: a <= at <= e + MIN

def stalls(gap, least):
    out = []
    for b in bad:
        if out and b - out[-1][-1] <= gap * MIN: out[-1].append(b)
        else: out.append([b])
    return [s for s in out if len(s) >= least and s[0] > START]

for gap, least in ((20, 10), (10, 8), (20, 15), (30, 10)):
    s = stalls(gap, least)
    print(f"gap {gap} min, at least {least} bad minutes: {sum(any(hit(a, e, x[0]) for a, e in runs) for x in s)} of {len(s)} began during the click paths")
long = stalls(20, 10)
calm = [m for m in (START + i * MIN for i in range(int((END - START) / MIN))) if not any(s[0] <= m <= s[-1] for s in long)]
busy = sum(any(a - MIN < m <= e for a, e in runs) for m in calm)
print(f"click paths ran in {busy} of {len(calm)} minutes outside a long stall ({busy / len(calm):.0%})")
for name, test in (("05-12 UTC", lambda h: 5 <= h < 12), ("12-05 UTC", lambda h: not 5 <= h < 12)):
    r = [(a, e) for a, e in runs if test(a.hour) and not any(s[0] <= a <= s[-1] for s in long)]
    n = sum(any(hit(a, e, s[0]) for s in long) for a, e in r)
    print(f"started {name}: {len(r)} runs, {sum((e - a) / MIN for a, e in r):.0f} min, {n} met the start of a long stall")
