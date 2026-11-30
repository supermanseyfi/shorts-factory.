#!/usr/bin/env python3
"""Animated explainer with no footage (template "underground"):  python3 build_underground.py episodes/<id>.json [--keep-voice] [--stills t1,t2]
voice -> timeline -> map outlines -> canvas scenes + captions (template/underground) -> sound -> out/<id>.mp4"""
import subprocess, sys, json, os, glob
ep_path = sys.argv[1]; ep = json.load(open(ep_path, encoding="utf-8")); run = lambda *a: subprocess.check_call(list(a))
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
os.makedirs("build/voice", exist_ok=True); os.makedirs("out", exist_ok=True)
if "--keep-voice" not in sys.argv:
    for f in glob.glob("build/voice/*.wav"): os.remove(f)
    run("python3", "engine/tts.py", ep_path)
run("python3", "engine/timeline.py", ep_path)
json.dump({"map": ep["map"], "items": []}, open("build/_map_ep.json", "w"))            # prep_map expects lon/lat on items; give it the map only
run("node", "engine/prep_map.mjs", "build/_map_ep.json")
if "--stills" in sys.argv: run("node", "engine/render.mjs", ep["template"], "--stills", arg("--stills")); sys.exit()
for f in glob.glob("build/scenes/*.mp4"): os.remove(f)
run("node", "engine/render.mjs", ep["template"])
run("python3", "engine/story_sfx.py")
out = f"out/{ep['id']}.mp4"
run("ffmpeg", "-y", "-loglevel", "error", "-i", "build/video_silent.mp4", "-i", "build/audio.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", out)
print("DONE", out)
