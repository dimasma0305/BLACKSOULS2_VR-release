"""Summarize paired sandbox.ps1 output. Supply raw filenames in execution order."""
import argparse
import json
from pathlib import Path
from statistics import mean, median


def summary(rows, key, frames):
    phases = [r[key] for r in rows]
    elapsed, p50, p95, p99, worst = zip(*phases)
    return [1000 * frames / mean(elapsed), median(p50), median(p95), median(p99), max(worst)]


def collect(files):
    pairs = []
    for file in files:
        data = file.read_bytes()
        report = json.loads(data.decode("utf-16" if data.startswith(b"\xff\xfe") else "utf-8-sig").splitlines()[-1])
        pair = [report.pop("first"), report]
        assert {r["backend"] for r in pair} == {"webgl", "webgpu"}, file
        assert pair[0]["size"] == pair[1]["size"] and pair[0]["seconds"] == pair[1]["seconds"], file
        for row in pair:
            assert row["indirect"] > 0 and row["liveWater"] and row["active"], file
            assert row["stones"] == 0 and len(row["hits"]) == 3, file
            if row["seconds"] > 1:
                assert row["restored"] == [10686, 0], file
            for err in row["errors"]:
                print(file.name, row["backend"], err)
        pairs.append(pair)
    return pairs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", type=Path, nargs="+")
    parser.add_argument("--save", type=Path)
    args = parser.parse_args()
    pairs = collect(args.files)
    if args.save:
        args.save.write_text(json.dumps(pairs, separators=(",", ":")) + "\n", encoding="utf8")
    for backend in ("webgl", "webgpu"):
        rows = [r for pair in pairs for r in pair if r["backend"] == backend]
        print(backend, len(rows), "paired runs")
        print("median title, map loaded, blast render submission (ms)",
              median(r["title"] for r in rows), median(r["load"] for r in rows),
              median(r["profile"]["render"][0] for r in rows))
        print("phase, pooled FPS, median p50, p95, p99, worst (ms)")
        phases = (("normal", 240, None), ("blast", 180, None), ("rewind", 45, False),
                  ("resume", 30, False), ("rewind", 180, True), ("resume", 30, True))
        for key, n, deep in phases:
            selected = rows if deep is None else [r for r in rows if (r["seconds"] > 1) == deep]
            if selected:
                print(key + ("-deep" if deep else ""), len(selected),
                      *[f"{x:.2f}" for x in summary(selected, key, n)])


if __name__ == "__main__":
    main()
