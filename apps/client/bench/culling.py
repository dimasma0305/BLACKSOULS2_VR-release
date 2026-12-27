"""Summarize sandbox.ps1 -Water -Deep pairs run in AB, BA, AB, BA order."""
import argparse
import json
from pathlib import Path
from statistics import mean, median

from renderer import summary


def read(path):
    data = path.read_bytes()
    encoding = "utf-16" if data.startswith(bytes([255, 254])) else "utf-8-sig"
    return json.loads(data.decode(encoding).splitlines()[-1])


def check_water(r):
    # Longer runs can settle all transient waves before the last frame.
    # Check the actual drawdown and restoration at the impact site.
    start, hit, end = r["water"]
    assert hit["center"]["level"] < start["center"]["level"] - 1
    assert end["center"] == start["center"]
    assert max(abs(w["volume"] - start["volume"]) for w in r["water"]) < 0.001


def check(r):
    assert r["backend"] == "webgpu" and r["active"] and r["indirect"] > 0
    assert r["stones"] == 0 and r["restored"] == [10686, 0]
    assert r["seconds"] > 8 and len(r["hits"]) == 3
    check_water(r)
    for error in r["errors"]:
        # Known empty-method Electrobun message, present on both builds.
        assert json.loads(error).get("methodName") == "", error


def check_cpu(r, in_flight=False):
    start, hit, end = r["world"]
    assert start == end and start["standing"] == 10686
    assert not any(start[k] for k in ("bodies", "slabs", "craters", "invalid", "pending"))
    assert not hit["standing"] and not hit["invalid"]
    assert hit["bodies"] and hit["slabs"] and hit["craters"]
    assert all(d < -1 for d in hit["floors"])
    assert r["worker"]["completed"] > 0 and r["size"] == [1920, 1080]
    if "casts" in r:
        assert len(r["casts"]) == 3 and len(r["firstFrames"]) == 6
        assert all(c["spell.havoc"] > 0 for c in r["casts"])
        assert r["firstFrames"][1][3] > 0, "No crater preview on impact"
        if r["backend"] == "webgpu":
            assert r["firstFrames"][1][7] >= r["firstFrames"][0][7]
    if "tails" in r:
        assert r["resumed"] == [0, 0, 0]
        assert not r["backlog"][1] and (in_flight or not r["backlog"][0])
        if in_flight:
            assert r["columns"][:2] == ["frame", "interval"]
            for phase, log in (("blast", "slowBlast"), ("rewind", "slowRewind")):
                assert len(r[log]) == 6 and r[log][0][1] == r[phase][-1]
                assert all(len(row) == len(r["columns"]) for row in r[log])
        for phase, costs in (("tails", "profile"), ("reverseTails", "reverseCosts")):
            for key in ("terrainJobs", "slabs"):
                calls, p95, p99, worst, over8, over16 = r[phase][key]
                assert calls == r[costs][key][2] and 0 <= over16 <= over8 <= calls
                assert 0 <= p95 <= p99 <= worst


def compare_spikes(pairs):
    # Keep the full cohort. Baseline frame pacing sometimes changes even
    # while the camera is stationary, before the first timed cast.
    close = [p for p in pairs if abs(p["before"]["normal"][0] / p["after"]["normal"][0] - 1) <= .10]
    print("Pairs within 10% stationary FPS", [i for i, p in enumerate(pairs, 1) if p in close])
    for name, group in (("all", pairs), ("within 10%", close)):
        if not group:
            continue
        for phase in ("blast", "rewind"):
            for side in ("before", "after"):
                stats = summary([p[side] for p in group], phase, 180)
                print(name, phase, side, "FPS, p50/p95/p99/worst ms", *[round(v, 2) for v in stats])
        for phase, label in (("profile", "flow"), ("profile", "water.strike"), ("profile", "slab.ready"),
                             ("profile", "rapier"), ("reverseCosts", "rewindFrame"), ("reverseCosts", "water.mend"),
                             ("reverseCosts", "flow")):
            changes = []
            for index in (0, 1):
                ratios = [p["after"][phase][label][index] / p["before"][phase][label][index] - 1
                          for p in group if p["before"][phase][label][index] > 0]
                changes.append(round(100 * median(ratios), 2) if ratios else None)
            print(name, phase, label, "median paired total/peak ms change (%)", *changes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", type=Path, nargs="+")
    parser.add_argument("--diagnostic", type=Path)
    parser.add_argument("--webgl", type=Path)
    parser.add_argument("--save", type=Path)
    parser.add_argument("--detail", action="store_true", help="Compare with visibility already enabled on the baseline")
    parser.add_argument("--cpu", action="store_true", help="Require restoration of terrain, bodies and masonry at 1080p")
    parser.add_argument("--in-flight", action="store_true",
                        help="Check slow-frame traces and allow terrain jobs at rewind start. Release must drain all queues.")
    parser.add_argument("--separate", action="store_true",
                        help="Read alternating AB BA pairs from separate WebView sessions, one log per client.")
    args = parser.parse_args()
    if args.separate and len(args.files) % 2:
        parser.error("--separate needs two logs per pair")
    if args.in_flight and not args.cpu:
        parser.error("--in-flight requires --cpu")
    pairs = []
    stride = 2 if args.separate else 1
    for i, path in enumerate(args.files[::stride]):
        r = read(path)
        if args.separate:
            first, r = r, read(args.files[2*i+1])
            assert "first" not in first and "first" not in r
        else:
            first = r.pop("first")
        before, after = (first, r) if i % 2 == 0 else (r, first)
        check(before)
        check(after)
        if args.cpu:
            check_cpu(before, args.in_flight)
            check_cpu(after, args.in_flight)
        assert bool(before["draws"].get("visibilityPasses")) == args.detail
        assert after["draws"]["visibilityPasses"] > 0
        for k in ("agent", "size", "adapter", "seconds"):
            assert before[k] == after[k], k
        pairs.append({"before": before, "after": after, "first": "after" if i % 2 else "before"})
    report = {"pairs": pairs}
    if args.separate:
        report["sessions"] = "separate"
    if args.diagnostic:
        d = read(args.diagnostic)
        check(d)
        assert d["visibility"] == [1, 2, 1] * 2
        start, broken, restored = d["pixels"]
        assert broken["active"] and broken["hidden"] and not restored["hidden"]
        assert broken["optimized"] < broken["calls"]
        for image in (start, broken, restored):
            assert not image["missing"] and image["pixels"] <= 16 and image["large"] <= 2, image
        if args.detail:
            assert d["detail"]["size"] == [1920,1080]
            assert d["detail"]["early"] > 0
            assert d["detail"]["scales"] == [1, 0.875, 0.75, 1]
            assert d["detail"]["scaledFrames"] == 2
        report["diagnostic"] = d
    if args.webgl:
        g = read(args.webgl)
        assert g["backend"] == "webgl" and g["active"]
        check_water(g)
        if args.cpu:
            check_cpu(g, args.in_flight)
        assert g["restored"] == [10686, 0] and g["stones"] == 0 and g["seconds"] > 8
        assert all(json.loads(e).get("methodName") == "" for e in g["errors"])
        report["webgl"] = g
    if args.save:
        args.save.write_text(json.dumps(report, separators=(",", ":")) + chr(10), encoding="utf8")
    if args.in_flight:
        compare_spikes(pairs)
        if all("casts" in p[side] for p in pairs for side in ("before", "after")):
            for side in ("before", "after"):
                rows = [p[side] for p in pairs]
                print(side, "median cast ms", [median(r["hits"][i] for r in rows) for i in range(3)])
                print(side, "median first preview ms", median(r["firstFrames"][1][3] for r in rows))
                print(side, "median new pipelines", median(r["firstFrames"][1][7] - r["firstFrames"][0][7]
                                                           for r in rows))
    if args.cpu:
        for key in ("normal", "blast", "rewind", "resume"):
            changes = [100 * (p["before"][key][0] / p["after"][key][0] - 1) for p in pairs]
            print(key, "median paired FPS change (%)", round(median(changes), 2),
                  "by run", [round(v, 2) for v in changes])
    for name in ("before", "after"):
        rows = [p[name] for p in pairs]
        if args.cpu and all("tails" in r for r in rows):
            for phase in ("tails", "reverseTails"):
                for label in rows[0][phase]:
                    samples = [r[phase][label] for r in rows]
                    if sum(row[0] for row in samples):
                        print(phase, label, "median p95/p99, worst ms, total calls over 8/16.67 ms",
                              *(round(median(row[i] for row in samples), 2) for i in (1, 2)),
                              max(row[3] for row in samples), *(sum(row[i] for row in samples) for i in (4, 5)))
            print("Unbuilt slabs before rewind", [r["backlog"][2] for r in rows])
            print("Terrain jobs before rewind", [r["backlog"][0] for r in rows])
        print(name, len(rows), "runs. Pooled FPS, median p50/p95/p99 and worst in ms")
        for key, frames in (("normal", 240), ("blast", 180), ("rewind", 180), ("resume", 30)):
            print(key, *[f"{v:.2f}" for v in summary(rows, key, frames)])
        for key in ("profile", "reverseCosts"):
            if args.cpu:
                for label in ("terrainJobs", "advanceGround", "chips", "rapier", "slabs", "stand",
                              "stones.settle", "stones.blast", "stones.restore", "flow", "combat",
                              "water.strike", "water.scoop", "water.mend", "water.balance", "lakeDig",
                              "waves.read", "waves.paint", "slab.ready", "phys.bulk", "phys.patch", "rewindFrame"):
                    samples = [r[key].get(label, (0, 0, 0)) for r in rows]
                    if any(row[2] for row in samples):
                        print(key, label, "median total and largest call in ms",
                              round(median(row[0] for row in samples), 2), max(row[1] for row in samples))
            render = [r[key]["render"][0] for r in rows]
            print(key, "render submission ms per phase, mean and median", mean(render), median(render))


if __name__ == "__main__":
    main()
