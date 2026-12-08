"""Writes the "Which state fits inside this country?" quizzes (q7-fits-001..020):  python3 episodes/quiz/_make_fits.py
Each question shows a US state drawn inside a country at the same scale; the viewer names the state.
Areas are total areas (km²) from Wikipedia's lists of US states by area and of countries by area; every state is at least 3% smaller than its country.
Country outlines are Natural Earth 50m, state outlines us-atlas 10m (land only, so Michigan is drawn without its lake waters)."""
import json, os, random, subprocess, sys
sys.path.insert(0, "."); from tools.fit_pairs import best_fit
SRC = ["https://en.wikipedia.org/wiki/List_of_U.S._states_and_territories_by_area", "https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area"]
ST = {"Alaska": 1723337, "Texas": 695662, "California": 423967, "Montana": 380831, "New Mexico": 314917, "Arizona": 295234, "Nevada": 286380, "Colorado": 269601, "Oregon": 254799, "Wyoming": 253335,
      "Michigan": 250487, "Minnesota": 225163, "Utah": 219882, "Idaho": 216443, "Kansas": 213100, "Nebraska": 200330, "South Dakota": 199729, "Washington": 184661, "North Dakota": 183108, "Oklahoma": 181037,
      "Missouri": 180540, "Florida": 170312, "Wisconsin": 169635, "Georgia": 153910, "Illinois": 149995, "Iowa": 145746, "New York": 141297, "North Carolina": 139391, "Arkansas": 137732, "Alabama": 135767,
      "Louisiana": 135659, "Mississippi": 125438, "Pennsylvania": 119280, "Ohio": 116098, "Virginia": 110787, "Tennessee": 109153, "Kentucky": 104656, "Indiana": 94326, "Maine": 91633, "South Carolina": 82933,
      "West Virginia": 62756, "Maryland": 32131, "Hawaii": 28313, "Massachusetts": 27336, "Vermont": 24906, "New Hampshire": 24214, "New Jersey": 22591, "Connecticut": 14357, "Delaware": 6446, "Rhode Island": 4001}
# country: (name in the map data, name on screen, name for the voice, total area km²)
CO = {k: v for k, v in [
 ("Algeria", ("Algeria", "Algeria", "Algeria", 2381741)), ("Mexico", ("Mexico", "Mexico", "Mexico", 1964375)), ("Colombia", ("Colombia", "Colombia", "Colombia", 1138910)),
 ("Namibia", ("Namibia", "Namibia", "Namibia", 824292)), ("Türkiye", ("Turkey", "Türkiye", "Turkey", 783562)), ("Spain", ("Spain", "Spain", "Spain", 505370)),
 ("Germany", ("Germany", "Germany", "Germany", 357581)), ("Zimbabwe", ("Zimbabwe", "Zimbabwe", "Zimbabwe", 390757)), ("Poland", ("Poland", "Poland", "Poland", 312685)),
 ("Thailand", ("Thailand", "Thailand", "Thailand", 513120)), ("Ukraine", ("Ukraine", "Ukraine", "Ukraine", 603550)), ("Iraq", ("Iraq", "Iraq", "Iraq", 438317)),
 ("Madagascar", ("Madagascar", "Madagascar", "Madagascar", 587041)), ("Papua New Guinea", ("Papua New Guinea", "Papua New Guinea", "Papua New Guinea", 462840)),
 ("Ivory Coast", ("Côte d'Ivoire", "Ivory Coast", "Ivory Coast", 322462)), ("Turkmenistan", ("Turkmenistan", "Turkmenistan", "Turkmenistan", 488100)), ("Yemen", ("Yemen", "Yemen", "Yemen", 455503)),
 ("Ecuador", ("Ecuador", "Ecuador", "Ecuador", 283561)), ("Gabon", ("Gabon", "Gabon", "Gabon", 267668)), ("Burkina Faso", ("Burkina Faso", "Burkina Faso", "Burkina Faso", 274200)),
 ("Uzbekistan", ("Uzbekistan", "Uzbekistan", "Uzbekistan", 447400)), ("Senegal", ("Senegal", "Senegal", "Senegal", 196712)), ("Paraguay", ("Paraguay", "Paraguay", "Paraguay", 406752)),
 ("Romania", ("Romania", "Romania", "Romania", 238398)), ("Uruguay", ("Uruguay", "Uruguay", "Uruguay", 176215)), ("Finland", ("Finland", "Finland", "Finland", 338145)),
 ("Cambodia", ("Cambodia", "Cambodia", "Cambodia", 181035)), ("Italy", ("Italy", "Italy", "Italy", 302068)), ("Guinea", ("Guinea", "Guinea", "Guinea", 245857)),
 ("Uganda", ("Uganda", "Uganda", "Uganda", 241550)), ("United Kingdom", ("United Kingdom", "the United Kingdom", "the United Kingdom", 244376)), ("Ghana", ("Ghana", "Ghana", "Ghana", 238537)),
 ("Tunisia", ("Tunisia", "Tunisia", "Tunisia", 163610)), ("Syria", ("Syria", "Syria", "Syria", 185180)), ("Nicaragua", ("Nicaragua", "Nicaragua", "Nicaragua", 130373)),
 ("Oman", ("Oman", "Oman", "Oman", 309500)), ("Kyrgyzstan", ("Kyrgyzstan", "Kyrgyzstan", "Kyrgyzstan", 199949)), ("Belarus", ("Belarus", "Belarus", "Belarus", 207600)),
 ("South Korea", ("South Korea", "South Korea", "South Korea", 100432)), ("Congo", ("Congo", "the Republic of the Congo", "the Republic of the Congo", 342000)), ("Bulgaria", ("Bulgaria", "Bulgaria", "Bulgaria", 110879)),
 ("Iceland", ("Iceland", "Iceland", "Iceland", 103000)), ("Latvia", ("Latvia", "Latvia", "Latvia", 64594)), ("Switzerland", ("Switzerland", "Switzerland", "Switzerland", 41291)),
 ("Netherlands", ("Netherlands", "the Netherlands", "the Netherlands", 41865)), ("Denmark", ("Denmark", "Denmark", "Denmark", 42947)), ("Albania", ("Albania", "Albania", "Albania", 28748)),
 ("Slovenia", ("Slovenia", "Slovenia", "Slovenia", 20273)), ("Qatar", ("Qatar", "Qatar", "Qatar", 11586)), ("Lebanon", ("Lebanon", "Lebanon", "Lebanon", 10452)),
 # second batch (011-020)
 ("Tanzania", ("Tanzania", "Tanzania", "Tanzania", 947303)),
 ("Ireland", ("Ireland", "Ireland", "Ireland", 70273)),
 ("Suriname", ("Suriname", "Suriname", "Suriname", 163820)),
 ("Rwanda", ("Rwanda", "Rwanda", "Rwanda", 26338)),
 ("Argentina", ("Argentina", "Argentina", "Argentina", 2780400)),
 ("Mauritania", ("Mauritania", "Mauritania", "Mauritania", 1030700)),
 ("Guatemala", ("Guatemala", "Guatemala", "Guatemala", 108889)),
 ("Sweden", ("Sweden", "Sweden", "Sweden", 450295)),
 ("Jamaica", ("Jamaica", "Jamaica", "Jamaica", 10991)),
 ("Chad", ("Chad", "Chad", "Chad", 1284000)),
 ("Mozambique", ("Mozambique", "Mozambique", "Mozambique", 799380)),
 ("Honduras", ("Honduras", "Honduras", "Honduras", 112492)),
 ("Guyana", ("Guyana", "Guyana", "Guyana", 214969)),
 ("Belgium", ("Belgium", "Belgium", "Belgium", 30528)),
 ("Mali", ("Mali", "Mali", "Mali", 1240192)),
 ("Myanmar", ("Myanmar", "Myanmar", "Myanmar", 676578)),
 ("Jordan", ("Jordan", "Jordan", "Jordan", 89318)),
 ("Botswana", ("Botswana", "Botswana", "Botswana", 582000)),
 ("Montenegro", ("Montenegro", "Montenegro", "Montenegro", 13888)),
 ("India", ("India", "India", "India", 3287263)),
 ("Afghanistan", ("Afghanistan", "Afghanistan", "Afghanistan", 652864)),
 ("Austria", ("Austria", "Austria", "Austria", 83878)),
 ("Laos", ("Laos", "Laos", "Laos", 236800)),
 ("Estonia", ("Estonia", "Estonia", "Estonia", 45339)),
 ("Bolivia", ("Bolivia", "Bolivia", "Bolivia", 1098581)),
 ("Pakistan", ("Pakistan", "Pakistan", "Pakistan", 882363)),
 ("Czechia", ("Czechia", "Czechia", "Czechia", 78871)),
 ("Central African Republic", ("Central African Rep.", "the Central African Republic", "the Central African Republic", 622984)),
 ("Kuwait", ("Kuwait", "Kuwait", "Kuwait", 17818)),
 ("Peru", ("Peru", "Peru", "Peru", 1285216)),
 ("Egypt", ("Egypt", "Egypt", "Egypt", 1001450)),
 ("Hungary", ("Hungary", "Hungary", "Hungary", 93025)),
 ("Japan", ("Japan", "Japan", "Japan", 377915)),
 ("Lithuania", ("Lithuania", "Lithuania", "Lithuania", 65286)),
 ("South Africa", ("South Africa", "South Africa", "South Africa", 1219090)),
 ("Nigeria", ("Nigeria", "Nigeria", "Nigeria", 923768)),
 ("Sri Lanka", ("Sri Lanka", "Sri Lanka", "Sri Lanka", 67240)),
 ("Bangladesh", ("Bangladesh", "Bangladesh", "Bangladesh", 148460)),
 ("Costa Rica", ("Costa Rica", "Costa Rica", "Costa Rica", 51180)),
 ("Libya", ("Libya", "Libya", "Libya", 1759540)),
 ("Venezuela", ("Venezuela", "Venezuela", "Venezuela", 912050)),
 ("Eritrea", ("Eritrea", "Eritrea", "Eritrea", 117600)),
 ("Kenya", ("Kenya", "Kenya", "Kenya", 580367)),
 ("Armenia", ("Armenia", "Armenia", "Armenia", 29743)),
 ("Ethiopia", ("Ethiopia", "Ethiopia", "Ethiopia", 1104300)),
 ("Zambia", ("Zambia", "Zambia", "Zambia", 752612)),
 ("Portugal", ("Portugal", "Portugal", "Portugal", 92090)),
 ("Cameroon", ("Cameroon", "Cameroon", "Cameroon", 475650)),
 ("Dominican Republic", ("Dominican Rep.", "the Dominican Republic", "the Dominican Republic", 48670)),
 ("Mongolia", ("Mongolia", "Mongolia", "Mongolia", 1564116))]}
# ten videos, five (state, country) pairs each, easy -> hard
SETS = [
 [("Montana", "Türkiye"), ("New York", "Italy"), ("Arizona", "Germany"), ("Maine", "United Kingdom"), ("Texas", "Mexico")],
 [("New Mexico", "Spain"), ("Colorado", "Poland"), ("Indiana", "South Korea"), ("Illinois", "Finland"), ("Alaska", "Algeria")],
 [("Wyoming", "Ukraine"), ("Massachusetts", "Switzerland"), ("Oregon", "Thailand"), ("Vermont", "Netherlands"), ("California", "Namibia")],
 [("Texas", "Colombia"), ("West Virginia", "Iceland"), ("Michigan", "Iraq"), ("New Hampshire", "Denmark"), ("Georgia", "Uruguay")],
 [("Wisconsin", "Romania"), ("Florida", "Paraguay"), ("Connecticut", "Slovenia"), ("Washington", "Gabon"), ("Oklahoma", "Uzbekistan")],
 [("South Carolina", "Bulgaria"), ("Alabama", "Congo"), ("Maryland", "Latvia"), ("Ohio", "Nicaragua"), ("Nevada", "Zimbabwe")],
 [("Louisiana", "Ghana"), ("Iowa", "Cambodia"), ("New Jersey", "Albania"), ("Pennsylvania", "Syria"), ("Kansas", "Turkmenistan")],
 [("South Dakota", "Ecuador"), ("Delaware", "Qatar"), ("Mississippi", "Tunisia"), ("Missouri", "Senegal"), ("Utah", "Papua New Guinea")],
 [("Idaho", "Ivory Coast"), ("Arkansas", "Uganda"), ("Rhode Island", "Lebanon"), ("Tennessee", "Kyrgyzstan"), ("Nebraska", "Yemen")],
 [("North Carolina", "Guinea"), ("Kentucky", "Belarus"), ("Minnesota", "Madagascar"), ("Virginia", "Oman"), ("North Dakota", "Burkina Faso")],
 # second batch (011-020): countries not used above; states repeat, ratios go down to about a quarter
 [("Vermont", "Ireland"), ("Kansas", "Tanzania"), ("Arkansas", "Suriname"), ("Delaware", "Rwanda"), ("Alaska", "Argentina")],
 [("Mississippi", "Sweden"), ("Indiana", "Guatemala"), ("Wyoming", "Mauritania"), ("Rhode Island", "Jamaica"), ("Nevada", "Chad")],
 [("Connecticut", "Belgium"), ("Missouri", "Mozambique"), ("West Virginia", "Honduras"), ("Wisconsin", "Guyana"), ("New Mexico", "Mali")],
 [("New Hampshire", "Jordan"), ("Illinois", "Myanmar"), ("Minnesota", "Botswana"), ("Rhode Island", "Montenegro"), ("Alaska", "India")],
 [("New Jersey", "Austria"), ("Oklahoma", "Afghanistan"), ("Ohio", "Laos"), ("Massachusetts", "Estonia"), ("Michigan", "Bolivia")],
 [("Arizona", "Peru"), ("Maryland", "Czechia"), ("South Dakota", "Pakistan"), ("Delaware", "Kuwait"), ("Georgia", "Central African Republic")],
 [("Texas", "Egypt"), ("West Virginia", "Hungary"), ("Kentucky", "Japan"), ("Maryland", "Lithuania"), ("Colorado", "South Africa")],
 [("Idaho", "Nigeria"), ("Vermont", "Sri Lanka"), ("South Carolina", "Bangladesh"), ("Massachusetts", "Costa Rica"), ("California", "Libya")],
 [("Washington", "Kenya"), ("Nebraska", "Venezuela"), ("Maine", "Eritrea"), ("Connecticut", "Armenia"), ("Oregon", "Ethiopia")],
 [("New Hampshire", "Portugal"), ("North Dakota", "Zambia"), ("Utah", "Cameroon"), ("New Jersey", "Dominican Republic"), ("Montana", "Mongolia")]]
LOOKALIKE = [{"Colorado", "Wyoming"}, {"North Dakota", "South Dakota"}, {"Vermont", "New Hampshire"}, {"Alabama", "Mississippi"}]   # never offered together: too close to call from a small outline
HOOKS = ["Which US state fits inside this country? Five countries, five hidden states. The last one is tricky!",
         "Can you name the US state hiding inside each country? Five rounds, three seconds each!",
         "A US state is hiding inside each of these countries. Can you name all five?"]
def fact(s, c, shown, spoken):
    r = ST[s] / CO[c][3]; C = shown[0].upper() + shown[1:]; K = spoken[0].upper() + spoken[1:]
    if r >= .9: p = round((1 / r - 1) * 100); return f"{C} is only about {p}% bigger than {s}.", f"{K} is only about {p} percent bigger."
    if r >= .7: p = round(r * 20) * 5; return f"{s} would cover about {p}% of {shown}.", f"It would cover about {p} percent of {spoken}."
    if r >= .58: return f"{s} would fill about two thirds of {shown}.", f"It would fill about two thirds of {spoken}."
    if r >= .45: return f"{C} is about twice the size of {s}.", f"{K} is about twice its size."
    k = 1 / r; t = "more than twice" if k < 2.4 else "about two and a half times" if k < 2.7 else "almost three times" if k < 3 else "about three times" if k < 3.3 else "about three and a half times" if k < 3.75 else "about four times" if k < 4.25 else "about four and a half times"
    return f"{C} is {t} the size of {s}.", f"{K} is {t} its size."
def main():
    os.makedirs("build", exist_ok=True); subprocess.check_call(["node", "tools/fit_shapes.mjs", "build/fit_shapes.json"])
    sh = json.load(open("build/fit_shapes.json")); ids = {}
    for k, v in sh.items(): ids.setdefault((k[0], v["name"]), k)
    names = sorted(ST, key=lambda n: -ST[n]); rnd = random.Random(7); report = []
    for n, pairs in enumerate(SETS, 1):
        qs = []; pos = rnd.sample(range(4), 4) + [rnd.randrange(4)]   # answer positions: every letter is used in each video
        for s, c in pairs:
            mapname, shown, spoken, area = CO[c]; assert ST[s] <= area * .97, (s, c)
            cid = ids[("c", mapname)]; sid = ids[("s", s)]; ov, dx, dy = best_fit(sh, cid, sid); report.append((round(ov, 2), round(ST[s] / area, 2), s, c))
            i = names.index(s); pool = [x for x in names[max(0, i - 7): i + 8] if x != s and x != "Hawaii" and not any({x, s} <= g for g in LOOKALIKE)]
            opts = []
            for x in rnd.sample(pool, len(pool)):
                if len(opts) < 3 and not any({x, y} <= g for g in LOOKALIKE for y in opts): opts.append(x)
            opts.insert(pos[len(qs)], s); f, sayf = fact(s, c, shown, spoken)
            qs.append({"kind": "fit", "q": f"Which US state is hiding inside {shown}?", "say": f"Which US state is hiding inside {spoken}?", "options": opts, "answer": opts.index(s),
                       "visual": {"type": "fit", "ids": [f"c:{cid[2:]}", f"s:{sid[2:]}"], "d": [round(dx), round(dy)]}, "areas": {"state": ST[s], "country": area},
                       "fact": f, "sayAnswer": f"{s}! {sayf}", "src": SRC})
        e = {"id": f"q7-fits-{n:03d}", "template": "quiz", "lang": "en-US", "proj": "laea", "voice": {"name": "af_heart", "speed": 1.15}, "series": "WHICH STATE FITS INSIDE?",
             "title": ["WHICH STATE", "FITS", "INSIDE?"], "sub": "5 COUNTRIES · 3 SECONDS EACH", "hook": {"say": HOOKS[(n - 1) % len(HOOKS)]},
             "outro": {"say": "How many did you get? Comment your score!"}, "outroLines": ["HOW MANY DID YOU GET?", "COMMENT YOUR SCORE"],
             "ranks": [["5/5", "GEOGRAPHY GENIUS"], ["3-4", "WORLD EXPLORER"], ["0-2", "TIME TO TRAVEL"]], "questions": qs}
        json.dump(e, open(f"episodes/quiz/{e['id']}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for r in sorted(report): print(*r)
if __name__ == "__main__": main()
