#!/usr/bin/env python3
"""Check every cut of a story-footage episode: renders a still just after the start and just before the end of each shot
and tiles them in order (pairs: shot 1 start, shot 1 end, shot 2 start, ...) -> build/cuts_1.jpg, build/cuts_2.jpg ...
usage: python3 tools/cut_stills.py episodes/<id>.json      (run from the repo root; needs build/voice from a previous run)
If the two stills of a pair show different shots, the source clip cuts inside that slice: move t0 or shorten the slice."""
import json, subprocess, sys, os
ep = sys.argv[1]; shots = json.load(open(ep.replace(".json", ".shots.json")))
subprocess.check_call(["python3", "engine/timeline.py", ep], stdout=subprocess.DEVNULL)
b = json.load(open("build/episode.json")); ts = []
for s in sorted(shots, key=lambda s: (s["seg"], s.get("from", 0))):
    g = b["segments"][s["seg"]]; d = g["end"] - g["start"]
    ts += [round(g["start"] + d * s.get("from", 0) + 0.12, 2), round(min(g["start"] + d * s.get("to", 1) - 0.1, b["duration"] - 0.05), 2)]
subprocess.check_call(["python3", "build_footage.py", ep, "--keep-voice", "--stills", ",".join(map(str, ts))], stdout=subprocess.DEVNULL)
per = 16
for k in range(0, len(ts), per):
    part = ts[k:k + per]; ins = []
    for t in part: ins += ["-i", f"build/still_{t:.2f}.jpg"]
    fc = "".join(f"[{i}:v]scale=240:-1[v{i}];" for i in range(len(part))) + "".join(f"[v{i}]" for i in range(len(part))) + f"hstack=inputs={len(part)}"
    out = f"build/cuts_{k // per + 1}.jpg"; subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", *ins, "-filter_complex", fc, "-q:v", "3", out]); print(out, "shots", k // 2 + 1, "to", (k + len(part)) // 2)
print("duration", b["duration"], "segments", [(round(s["start"], 1), round(s["end"] - s["start"], 1)) for s in b["segments"]])
