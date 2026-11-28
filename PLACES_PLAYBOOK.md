# Playbook: "3 places tourists miss" videos (story-footage template)

One video = `episodes/places-NNN-<slug>.json` (script) + `episodes/places-NNN-<slug>.shots.json` (shot list) -> `out/places-NNN-<slug>.mp4`.
Finished examples to copy from: `episodes/places-001-turkiye-hidden.json` / `.shots.json` and `places-002-...`.
Read the "Footage rules" section of README.md first. They are not optional.

## 1. Look at the footage
    sh tools/contact.sh footage/batch-1/<clip>.webm build/cs_<clip>.jpg 3      # then Read the jpg
- List the people-free, text-free shots and their rough times. Never use shots with identifiable people; never children.
- Note burned-in things: corner watermarks/logos, caption lines along the bottom, title cards, map inserts (never use map inserts).
- Letterboxing: `ffmpeg -ss 40 -i <clip> -t 3 -vf cropdetect=24:2:0 -f null - 2>&1 | grep -o "crop=[0-9:]*" | tail -1`

## 2. Facts and script
- Research each place with web search, two sources per claim where possible. If a page cannot be fetched, do not work around it.
  Word anything disputed or single-sourced cautiously ("one of the", "is said to") and list it in your report.
- Script shape (8 narration segments): hook; place #3 (two segments); #2 (two); #1 (two); outro question.
  Hook names what makes #1 special. Outro asks a question that invites comments.
- Always set `"sound": "water"` in the episode (flowing-stream ambience). The default "sea" mode adds gull cries and ferry horns
  that only suit the Kız Kulesi story; the owner asked for no bird sounds in landmark videos.
- Title is three short lines, e.g. ["3 PLACES","IN FRANCE","TOURISTS MISS"]. `era` is the small label per segment, e.g. "#3 · ASSOS · ÇANAKKALE".
- `say` is read aloud; add `cap` (same word count) only when the caption must differ: respelled names, numbers with commas.
  Check respellings with `python3 engine/tts.py --phonemes "..."`. Write years/numbers as digits.
- Length 55-63 s. `voice.speed` 1.05-1.15. Check with `python3 engine/tts.py episodes/<id>.json && python3 engine/timeline.py episodes/<id>.json`
  (prints the duration). Too short: add a concrete fact, do not pad.

## 3. Shot list
Each shot: {"seg": n, "from": 0-1, "to": 0-1, "file": "footage/batch-1/x.webm", "t0": seconds, "vf": "crop=W:H:X:Y,", "grade": "eq=contrast=1.06:saturation=1.1"}
- `seg` 0 = hook, 1-6 = items in order, 7 = outro. `from`/`to` split a segment between shots (omit for a whole segment).
  Use 2-3 shots per segment, each 2-4.5 s. The hook shows all three places (one shot each).
- Vertical crop is 9:16 of the picture area: 1080p source -> crop=606:1078:X:0 ; 4K source -> crop=1214:2158:X:0.
  Letterboxed or bottom-captioned source: crop the clean band only, keeping 9:16, e.g. picture 1920x816 at y=132 -> crop=458:814:X:133.
  X chooses which part of the frame; centre is (width - cropW)/2. Keep watermarks, logos and caption text outside the crop.
- The vf string must end with a comma. Do not pan or zoom.

## 4. Check every cut, then render
    python3 build_footage.py episodes/<id>.json --stills 1      # first run: makes the voice files
    python3 tools/cut_stills.py episodes/<id>.json               # then Read build/cuts_*.jpg
- Stills come in pairs (start and end of each shot). Both must show the same, intended shot, no people close-up, no text/logo.
  Contact-sheet times run up to ~1 s early, so expect to nudge t0 later. Fix and re-run until every pair is clean.
- Full render (about 9 minutes; run in the background and wait):
    timeout 1700 python3 build_footage.py episodes/<id>.json --keep-voice > build/full.log 2>&1
- Verify: `ffprobe` shows 1080x1920, 30 fps, audio, 55-65 s. Extract ~12 frames across the result and look at them.

## 5. Report (plain text)
Video file path; suggested YouTube title (<= 70 chars); description: one intro line, the 3-2-1 list with one fact each, the outro
question, a credit line per author ("Footage: <author>, via Wikimedia Commons, licensed <licence> (<licence URL>). Cropped and edited."),
hashtags; sources used; every claim that is single-sourced or uncertain; anything visually weak (soft, people at distance, text).
