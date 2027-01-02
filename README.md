# shorts-factory

Automated vertical videos (Shorts / Reels / TikTok): 1080x1920, 30 fps, ~60 s, English, 3D animated ranking
videos with burned-in word-by-word captions, a free offline voice (Kokoro) and sound design synthesized in code.

## One video = one episode file

    npm ci                                   # three, puppeteer-core, world-atlas, topojson-client
    pip install --break-system-packages kokoro-onnx numpy scipy
    python3 build.py episodes/<id>.json --stills 1.5,9,30,58     # check frames first (build/still_*.jpg)
    python3 build.py episodes/<id>.json                          # full build -> out/<id>.mp4 (~15 min)

Needs: `ffmpeg`, Google Chrome at /usr/bin/google-chrome (or set CHROME), Python 3, Node 20+.
Voice model files (~350 MB) download once from GitHub releases into voices/.

## Pipeline

| step | file | what it does |
|---|---|---|
| voice | engine/tts.py | Kokoro v1.0 narration per segment -> build/voice/NN.wav |
| timing | engine/timeline.py | scene + word timings from the real audio (captions follow the voice) |
| map | engine/prep_map.mjs | country outlines around `map.center` from Natural Earth (rings that cross the antimeridian, e.g. Russia, are unwrapped) |
| picture | engine/render.mjs + template/ranking-map | Three.js scene filmed frame-by-frame in headless Chrome, one mp4 per scene, concat |
| sound | engine/sfx.py | music bed, wind, whooshes, impacts, risers, bells, ticks - all synthesized with numpy; ducks under the voice |
| mux | build.py | loudness-normalised (-14 LUFS) AAC + video copy |

## Episode spec (see episodes/001-turkey-10-highest-mountains.json)

- `map.center` [lon, lat], `map.highlight` [ISO numeric country ids as strings, e.g. "792" Türkiye, "840" USA],
  (a country that Natural Earth stores without an ISO id is listed by its name, e.g. "Kosovo", see episode 059),
  optional `map.scale` (world units per degree; 1 for one country, ~0.12 for whole-world topics), optional `map.lakes`.
  `map.highlight: "all"` raises and lights every country without border lines: a plain physical map for topics that cross many
  countries (rivers); set `map.frame` with it.
  Optional `map.frame` [lonMin, latMin, lonMax, latMax] frames the hook overview on a region instead of the whole
  highlighted country, and `map.outroZoom` (>1) pulls the outro camera back; use both with `map.scale` 2-3 when the
  items are clustered in a small part of a big country (see episode 002, Alaska).
  Optional `map.detail` (e.g. "data/coast-792.json", made with `tools/coast_detail.py` from a geoBoundaries ADM0 file) swaps a country's
  Natural Earth polygons for a detailed coastline, so islands too small for the 50m map data exist and can be `island` markers; use it
  with `map.scale` ~12 when the islands are only a few kilometres across (see episode 049, Türkiye's islands). It may also be a list of files
  (episode 050: `data/coast-300.json` for Greece, from the geoBoundaries GRC file (EuroGeographics, CC BY 4.0), plus Türkiye's, at `map.scale` 4).
  Optional `map.flatIslands` (degrees, e.g. 1) keeps highlighted polygons smaller than that low, so a highlighted country's minor islands do not
  stand as raised blocks behind an `island` item's card (episode 060: Spain highlighted, with `data/coast-724.json` from the geoBoundaries ESP file, source IGN Spain, CC BY 4.0).
  Episode 061 uses `data/coast-380.json` (geoBoundaries ITA file, source ISTAT, CC BY 3.0), where Sant'Antioco, which ISTAT draws as part of Sardinia because of its causeway, was cut off as its own polygon.
  Episode 062 uses `data/coast-191.json` (geoBoundaries HRV file, derived from OpenStreetMap, ODbL) for Croatia's islands.
  Episode 070 uses `data/coast-208.json` (geoBoundaries DNK file, CC BY 4.0; Vendsyssel-Thy is its own polygon there, Natural Earth joins it to Jutland), `data/coast-578.json` (geoBoundaries NOR file, derived from OpenStreetMap, ODbL;
  made with tolerances 0.006 / 0.0015 and a 4 km² minimum to keep the fjord coast small) and `data/coast-752.json` (geoBoundaries SWE file, Open Government Licence v3.0) for Scandinavia's islands, with `map.flatIslands` 4.
  Episode 073 uses `data/coast-620.json` (geoBoundaries PRT file, source DG Território, ODbL; tolerances 0.004 / 0.0006) for the Azores and Madeira, with `map.scale` 4 and `map.flatIslands` 1.
  Episode 075 uses `data/coast-250.json`, made with `tools/coast_france.py` from the geoBoundaries FRA ADM1 (regions) file (source IGN ADMIN EXPRESS, Etalab Open Licence 2.0), because the FRA ADM0 file
  has no small islands: the regions are merged into one outline of metropolitan France, so only real islands stay separate; `map.scale` 6 and `map.flatIslands` 1.
  Episode 076 uses `data/coast-036.json` (geoBoundaries AUS file, source Australian Bureau of Statistics, CC BY 4.0; tolerances 0.006 / 0.0015 and a 4 km² minimum) for Australia's islands, at `map.scale` 1 with `map.adaptFog` and `map.flatIslands` 4.
  Episode 078 (Africa's islands) uses `data/coast-africa-islands.json`, made with `tools/coast_ne10m.mjs` from Natural Earth's 10m countries (world-atlas `countries-10m.json`, public domain): Madagascar, Yemen (Socotra), the Comoros,
  Tanzania (Zanzibar), Mauritius, Equatorial Guinea (Bioko) and France (Réunion) at 10m detail, next to `data/coast-724.json` for the Canaries; a quick way to get finer outlines for islands of 1,000 km² and up without a geoBoundaries download; `map.scale` 1 with `map.adaptFog`.
  Episode 087 (New Zealand's islands) uses `data/coast-554.json`: the geoBoundaries NZL ADM0 file through `tools/coast_detail.py` (tolerances 0.004 / 0.001, 2 km² minimum) plus the subantarctic islands
  (Auckland, Adams, Campbell), which that file lacks, from `tools/coast_ne10m.mjs` (`MIN_KM2=15` lists polygons smaller than its default 300 km²); the Chatham Islands, at 176.5° W, are stored at longitude +360 (183.5) so they
  sit east of the mainland instead of on the far side of the map: give such items the same shifted `lon`, and widen `map.frame` in longitude until the hook overview shows every island; `map.scale` 2 with `map.adaptFog`.
  Episode 113 (Cape Verde's islands) uses `data/coast-132.json`, taken from the npm package `@geo-maps/countries-coastline-100m` (`npm pack` it into a scratch folder, read `map.geo.json`, keep the feature with `A3` = "CPV"; OpenStreetMap data, ODbL):
  a source of fine coastlines that needs only the npm registry, for islands Natural Earth's 10m data lacks (Santa Luzia, 35 km²); `map.scale` 8, empty `map.highlight`, and a per-item `camAngle` where a close neighbour would stand behind the rank number.
  Episode 066 uses `data/coast-britain-ireland.json`, made with `tools/coast_britain_ireland.py` from the geoBoundaries GBR (Eurostat, CC BY 4.0), IRL (OpenStreetMap, ODbL)
  and IMN (Sentinel-2 land cover, CC BY 4.0) files: the island of Ireland is merged into one outline (stored under "372"), so use it with an empty `map.highlight`, not to highlight the two countries.
  Episode 122 (Scotland's islands) uses `data/coast-scotland.json`: the same file with North Uist cut from Benbecula and Grimsay at the North Ford, because the Eurostat outline draws islands joined by causeways as one (as Sant'Antioco in episode 061); `map.scale` 3.
  Optional `map.adaptFog: true` thins the haze while the camera stands far back: use it at `map.scale` ~1 when the largest `island` item is hundreds of times bigger than the smallest
  (episode 066: at scale 1 Great Britain washed out without it, at scale 0.4 the small islands became tiny, chunky blocks).
  It also helps `river` episodes on a whole-continent map (episode 067, Africa at `map.scale` 0.2: the Nile and Congo need the camera far back).
  `map.outro: "overview"` ends on the top-down hook view instead of the low fly-out: use it when the items span a
  wide map (see episode 004, USA cities at `map.scale` 0.5).
- `items` (exactly the ranking, worst -> best): `rank, name, sub, value, lat, lon, style, fact, say, cap`.
  `style`: `volcano` | `jagged` | `massif` | `tepui` (3D mountains; `tepui` is a flat-topped table mountain with sheer cliffs, see Mount Roraima in episode 121) or `column` (3D bar: cities, lakes, buildings, anything).
  `stadium` (bowl sized by capacity, see episode 027) and `dam` (arch dam in a gorge with its reservoir, wall height follows the
  value; optional per-item `kind`: `gravity` for a thick, almost straight concrete wall or `embankment` for a broad, benched earth-and-rock fill in a wider valley, default is a thin concrete arch; close neighbours hide while one is on screen; use `map.scale` ~4 when dams cluster, see episodes 036 and 043) and `bridge` (suspension bridge over its own round strait: towers,
  main cables, hangers, deck; span length is proportional to the value (episode-level `spanPow`, e.g. 0.6, compresses it when the longest span is over twice the shortest, see episode 046), optional per-item `color` paints the towers, and a bridge
  hides while a close neighbour is on screen so clustered ones do not overlap; see episode 037) and `city` (a town of lit houses on a rock
  plateau; plateau height follows the value between `barMin` and the maximum, for rankings of cities by elevation; neighbours hide
  while one is on screen; use `map.outro: "overview"` and `map.scale` ~3 when they cluster; see episode 038) and `island` (the island's real
  coastline from the map data, raised out of the sea at true map scale with a beach rim, shallow water and hills; `lat`/`lon` must lie
  inside the island, optional `also` [[lon, lat], ...] adds further map polygons of the same island (Cyprus), optional `fit` (default 0.8,
  larger = camera further away); island items light up their own outlines on the map, so `map.highlight` can stay empty; set `camAngle`
  ~1.45-1.7 to view them north-up, and use `map.frame` + `map.outro: "overview"`; see episode 041) and `river` (the river's real course as a glowing
  ribbon on the map at true map scale, drawn from source to mouth with light running downstream; needs a per-item `path` [[lon, lat], ...]
  from source to mouth, made with `tools/river_path.py` from Natural Earth's river centrelines; `lat`/`lon` are the mouth, where the outro pin
  lands; viewed north-up unless `camAngle` is set, optional `fit` (>1 = camera further away); only the river being told is on screen and all
  ten return for the outro; use `map.highlight: "all"`, `map.frame` and `map.outro: "overview"`; see episode 042) and `lake` (the lake's real shoreline as water set into the map at true map scale: sand shore, shallow rim fading to deep blue, real islands, forest around it and a few sailing boats;
  needs a per-item `shape` [[[lon, lat], ...], ...] and optional `holes` (islands), made with `tools/lake_shape.py` from Natural Earth's lake polygons, which can also clip a
  lake system down to the lake being ranked; `lat`/`lon` are the centre of the outline; optional `islets` (count) scatters stylised islets over island-filled lakes that the map
  data draws as one sheet of water (Saimaa), optional `fit` (>1 = camera further away); viewed north-up; every lake is on the map as quiet dark water from the start and
  bright neighbours hide while one is on screen; highlight the lakes' countries, set `map.frame` and `map.outro: "overview"`; see episode 044; a lake that Natural Earth lacks can be given a hand-pasted `shape`, as Böön Tsagaan in episode 082, whose outline comes from OpenStreetMap via Nominatim's `polygon_geojson`, ODbL) and `lighthouse` (a tapered tower on its own sandy point with a gallery, a lit lantern room and two turning beams; tower height is truly proportional to the value;
  per-item `pattern` paints the real daymark: `solid` | `spiral` | `bands` | `halves` | `midband` | `diamonds` | `checker`, with `colors` [main, second], optional `lantern` and `base` colours, `sides: 8` for an octagonal tower and
  `kind: "skeletal"` for an iron skeleton tower; only the lighthouse being told is on screen and all return for the outro; use `map.scale` ~2, `map.frame` and `map.outro: "overview"`; see episode 053) and `airport` (an airfield on its own round patch of grass: runways with painted markings and edge lights, apron, a terminal with parked airliners, a control tower and a jet taking off;
  the tower's height follows the value, compressed by the episode's `heightPow` (0.4 when the busiest is over 20 times the smallest), and the terminal's length, the number of parked jets and of runways (1-3, or per-item `runways`) grow with it: the layout is stylised, not the real airfield;
  optional per-item `rot` (degrees) turns the runways, `color` paints the tail fins; neighbours closer than 1.2 map units hide while one is on screen; see episode 084) are purpose-built markers: prefer a marker that looks like the
  subject over a plain `column`, and add a new one to template/ranking-map/main.js when a topic needs it.
  Optional per-item `camAngle` (radians) overrides where the camera orbit starts, e.g. 2.5 to look inland (east)
  from an item on the west coast instead of out over the empty ocean (see episode 035, Columbia River).
- `say` is what the voice reads, `cap` what the caption shows; same word count. Respell foreign names for the voice
  (`python3 engine/tts.py --phonemes "Soop-hahn"` prints how it will be pronounced). Write numbers as digits.
- `metersPerUnit`: set 0.3048 when `unit` is "ft" so 3D mountain shapes and snow lines still use metres.
- per-item `snow: false` (mountains) overrides the episode's `snow` for one peak, so a jungle summit can stand next to snow-capped ones (episode 121: Julianatop, Roraima, Pico da Neblina). Per-item `snowLine` (0-1 of the peak's height, e.g. 0.88) raises the snow line of one peak (Pico Bolívar, whose glaciers are gone).
- `heightPow` (columns only, e.g. 0.5): compresses column heights when the biggest value dwarfs the rest.
- `decimals` (e.g. 1): values under 100 are shown with that many decimals (6.7 km²); larger values stay whole numbers.
- `solo` (columns and mountains, map units, e.g. 2): columns closer than that to the one being told hide while it is on screen, so clustered
  columns do not stand in front of each other (episode 091: Bayburt/Gümüşhane and Ardahan/Artvin are under one degree apart).
  It works for `volcano` / `jagged` / `massif` too (episode 098: Tenerife/La Palma and Bioko/São Tomé on a whole-ocean map at `map.scale` 0.3).
- `snow: false` (mountains): tropical peaks. `volcano` / `jagged` / `massif` markers are drawn forest-green to the top with bare rock only at the summit instead of a snow cap, and the flat
  corners of the square patch under each one are trimmed, so a peak on a small island does not stand on a square of land in the sea (episode 104, the Caribbean, with `data/coast-caribbean.json`
  from `tools/coast_ne10m.mjs` for the Lesser Antilles, Puerto Rico and Jamaica, `map.flatIslands` 1.2 and `solo` 2.8).
- `barMin`: left end of the value bar. `voice.speed`: raise (max ~1.25) until the video is 55-62 s.

## Rules for every episode

1. Research every number with web search, 2+ sources; when sources disagree pick one definition and keep it consistent.
2. Hook in the first 2 seconds, countdown 10 -> 1, a question at the end to drive comments.
3. Always look at stills (hook, two middle items, #1, outro) before the full render; fix overlaps/clipping first.
4. Final check: duration 55-65 s, 1080x1920, audio present, loudness about -14 LUFS.

## Footage rules (story-footage videos) — always take the safest option

The owner's standing instruction is to always choose the safest way. For any real footage or photos:

1. Source: Wikimedia Commons only. No YouTube downloads, no stock sites (Pexels, Pixabay), nothing whose owner is unclear.
2. Licence: public domain, CC0 or CC BY only. Skip anything marked SA, NC or ND. Prefer files with a licence-review mark.
3. People: no identifiable people, and never footage of children. Cut around visitors; drop a clip if too little is left.
4. Audio: picture only. Never use a clip's music or sound.
5. Credit: every video's description carries a credit line per author: name, "via Wikimedia Commons", licence name and URL, "Cropped and edited".
6. Record the source file, author and licence of every clip in the commit message or the shots file.
7. Facts: two sources per claim where possible; word unverified or disputed claims cautiously and report them.

## Animated explainers with no footage (template `underground`)

    python3 build_underground.py episodes/ug-NNN-<slug>.json [--keep-voice] [--stills t1,t2]

Used when safe footage does not exist (first case: underground cities). Everything on screen is drawn in code by
template/underground/scenes.js: a map of Türkiye that zooms to each site, then a cut-away cross-section with stat cards.
The episode has the story fields (title, hook, items with era/say/cap, outro, `"sound": "water"`) plus `map` and
`ug.sites` [{key, name, place, lon, lat}]. Segments: 0 hook map · 1,3,5 locate a site and first look below ground · 2,4,6 detail · 7 outro map.
Each site `key` has its own drawing function in `cross` (aydintepe, sarayini, matiate so far); a new site needs a new one.
Animations are timed to spoken words with `wordT(segment, /regex/)`, so keep the cue words (years, numbers, feature names) in the captions.
The cut-aways are illustrations, not surveyed plans: only show numbers and features that are sourced, and say so in the description.

### Underground episodes as data (no code needed)

A site in `ug.sites` with a `layout` is drawn by the generic renderer in `template/underground/scenes.js`; without one it falls back to the hand-drawn pilot scenes.
`layout.type`: `galleries` (one long passage with side rooms), `grid` (tiers x cols), `cluster` (count, cy, rx, ry), `levels` (levels, spacing) or `cistern` (cols, depth, height, water, `stacked`, `heads`).
Each site has cue lists `A` (arrival) and `B` (detail), timed to a caption word with `at` (a regex) and hidden again with `until`:
`stat` {big, small, pos, size}, `count` {to, from, over, big with {n}, step, light}, `callout` {text, room | target, label, feature}, `bubble`, `zoomout`, `ruler`.
Other site keys: `zoom`, `skyline` (town | plain | oldtown), `find` {kind, x, at}, `litA`, `litB`, `label` (hook-map label offset). Episode keys: `ug.ring`, `ug.dotsAt`.
Keep the last title line to one word, put stat cards at y 1300 (below the cut-away) or y 400 (in the sky), and check with `tools/ug_sheet.sh t1,t2,...` before a full render.
See `episodes/ug-002-istanbul-cisterns.json` and `episodes/ug-003-cappadocia-lesser-known.json`.

## "Your body on ..." explainers (template `body`, pilot for a second channel, working name Gut Clock)

    python3 build_body.py episodes/gc-NNN-<slug>.json [--keep-voice] [--stills t1,t2]

What happens inside the body after eating or drinking something, told as steps on a clock. Everything is drawn in code by
template/body/main.js: a body silhouette with brain, heart, lungs, liver, stomach, pancreas, kidneys, intestines, colon and bladder.
Episode keys: `tint` (accent colour), `note` (lines shown on the outro card: the "not medical advice" line), `"sound": "pulse"` (heartbeat bed in engine/story_sfx.py).
Each item is one step: `clock` (gold chip), `focus` (body | brain | mouth | heart | stomach | liver | pancreas | intestine | gut | colon | kidneys | bladder | skin | muscles:
the camera moves there and the organ lights up), `label` (+ `labelY`), `level` {label, value 0..1} (gauge under the clock, animates from the previous step),
`flows` [{path, color, n, speed}] (particles along a named path in PATHS, e.g. swallow, stomach-gut, gut-heart, heart-brain, heart-kidneyL, pancreas-heart, colon),
`fx` (sparks | beat | wave | sweat | flush | flame), `bpm`, and `cues` [{at, big, small, until, size}] (stat cards timed to a caption word, as in the underground template).
Rules: describe normal physiology only, never advice, cures or weight-loss claims; two sources per claim (textbook, review or university/hospital page, not a viral infographic);
say "some people" / "about" where effects vary; no exact minute unless a source gives it.

## "Which state fits inside this country?" quizzes (quiz kind `fit`, series q7-fits)

    python3 episodes/quiz/_make_fits.py            # writes episodes/quiz/q7-fits-001..020.json from the SETS list
    python3 build_quiz.py episodes/quiz/q7-fits-001.json [--stills t1,t2]

Each question draws a US state inside a country at one px-per-km scale and asks which state it is (`kind: "fit"`,
`visual: {type: "fit", ids: [country, state], d: [dx, dy]}`; the episode needs `"proj": "laea"` so outlines are equal-area).
`tools/fit_shapes.mjs` dumps every outline, `tools/fit_pairs.py` finds the position where most of the state lies inside the
country (no rotation). Rules used for the pairs: total areas from Wikipedia's two area lists, the state at least 3% smaller
than the country, at least 86% of the state's outline inside the country, no country used twice, (the second batch, 011-020,
repeats states and lets the state be as small as about a quarter of the country, because the close matches were used up), look-alike states
(Colorado/Wyoming, the Dakotas, Vermont/New Hampshire, Alabama/Mississippi) never offered together. Hawaii is not used:
its islands do not sit inside any country of similar size. Avoid countries whose map outline differs from their official
area (Morocco, Somalia, Serbia, Cyprus, Norway with Svalbard, France with its overseas regions).
