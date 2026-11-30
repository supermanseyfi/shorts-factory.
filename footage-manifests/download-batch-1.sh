#!/bin/bash
# Downloads the batch-1 clips that are still missing (Wikimedia Commons). Safe to re-run.
# Slower on purpose: it waits between files and retries, because Wikimedia refuses bursts of big downloads.
cd "$(dirname "$0")" || exit 1
mkdir -p batch-1 && cd batch-1 || exit 1
UA="ShortsFactoryFootageFetch/1.0 (personal video project; curl)"
fail=""
get() {
  if [ -s "$1.webm" ]; then echo "ok (already here): $1"; return; fi
  echo "== downloading $1"
  if curl -L --fail --retry 6 --retry-delay 30 --retry-all-errors -C - -A "$UA" -o "$1.part" "$2"; then mv "$1.part" "$1.webm"; echo "ok: $1"; else echo "FAILED: $1"; fail="$fail $1"; fi
  sleep 8
}

get fr_pierrefonds "https://upload.wikimedia.org/wikipedia/commons/f/f8/Ch%C3%A2teau_de_Pierrefonds_dans_l%27Oise_vue_du_ciel_avec_FL_Production%2C_un_film_de_Lionel_Four%C3%A9..webm"
get fr_pontigny "https://upload.wikimedia.org/wikipedia/commons/f/ff/Abbaye_de_Pontigny_dans_l%27Yonne_vue_du_ciel_Lionel_Four%C3%A9_FL_Production_Drone.webm"
get fr_conde "https://upload.wikimedia.org/wikipedia/commons/7/72/Le_fort_de_Cond%C3%A9_communaut%C3%A9_de_communes_du_Val_de_l%27Aisne._R%C3%A9alisation_Lionel_Four%C3%A9_FL_Production.webm"
get fr_madeleine "https://upload.wikimedia.org/wikipedia/commons/0/0c/Ch%C3%A2teau_de_la_Madeleine_en_Haute_Vall%C3%A9e_de_Chevreuse_film_r%C3%A9alis%C3%A9_par_Lionel_Four%C3%A9_FL_Production.webm"
get fr_saintulrich "https://upload.wikimedia.org/wikipedia/commons/f/f9/Aerial_imagery_of_Ch%C3%A2teau_de_Saint-Ulrich%2C_Ch%C3%A2teau_du_Girsberg_and_Ch%C3%A2teau_du_Haut-Ribeaupierre_in_Ribeauvill%C3%A9%2C_France.webm"
get fr_troisfontaines "https://upload.wikimedia.org/wikipedia/commons/1/1d/Abbaye_de_Trois-Fontaines_vue_du_ciel_au_drone_Phantom_3_By_Lionel_Four%C3%A9..webm"
get ch_pfeffingen "https://upload.wikimedia.org/wikipedia/commons/c/c1/Ruine_Pfeffingen_%28Pfeffingen_Castle%29_in_Basel-Landschaft%2C_Pfeffingen%2C_Switzerland_as_viewed_from_FPV_drone.webm"
get ch_spiez "https://upload.wikimedia.org/wikipedia/commons/a/a3/Aerial_views_of_Spiez_Switzerland.webm"
get ch_contra "https://upload.wikimedia.org/wikipedia/commons/1/14/Aerial_imagery_of_Contra_Dam_and_Verzasca_River%2C_Ticino%2C_Switzerland.webm"
get ir_rudkhan "https://upload.wikimedia.org/wikipedia/commons/transcoded/0/08/GHALE_RUDKHAN_CASTLE.webm/GHALE_RUDKHAN_CASTLE.webm.1080p.vp9.webm"
get ir_taqebostan "https://upload.wikimedia.org/wikipedia/commons/transcoded/8/89/Taq_e_bostan%2C_a_site_with_a_series_of_large_rock_reliefs_from_the_era_of_the_Sassanid_Empire_of_iran.webm/Taq_e_bostan%2C_a_site_with_a_series_of_large_rock_reliefs_from_the_era_of_the_Sassanid_Empire_of_iran.webm.1080p.vp9.webm"
get ir_kandovan "https://upload.wikimedia.org/wikipedia/commons/1/13/Kandovan_%2Ca_historical_village_with_rock_houses_%D8%B1%D9%88%D8%B3%D8%AA%D8%A7%DB%8C_%D8%AA%D8%A7%D8%B1%DB%8C%D8%AE%DB%8C_%DA%A9%D9%86%D8%AF%D9%88%D8%A7%D9%86.webm"
get de_kyffhauser "https://upload.wikimedia.org/wikipedia/commons/2/2f/Kyffh%C3%A4user_Monument_%28Barbarossa_Monument%29%2C_Steinthaleben_community%2C_Thuringia%2C_Germany_as_viewed_from_FPV_drone.webm"
get de_gleichen "https://upload.wikimedia.org/wikipedia/commons/c/ca/Deutsche_Welle_-_Daily_Drone_-_Burg_Gleichen.webm"
get de_pfahlbauten "https://upload.wikimedia.org/wikipedia/commons/b/b4/Deutsche_Welle_-_Daily_Drone_-_Pfahlbauten_Bodensee%2C_Pfahlbaumuseum_Unteruhldingen.webm"
get gr_acrocorinth "https://upload.wikimedia.org/wikipedia/commons/transcoded/3/35/Acrocorinth_%2C_Greece_%28in_4K_%29.webm/Acrocorinth_%2C_Greece_%28in_4K_%29.webm.1080p.vp9.webm"
get gr_mycenae "https://upload.wikimedia.org/wikipedia/commons/transcoded/4/43/Mycenae%2C_Greece.webm/Mycenae%2C_Greece.webm.1080p.vp9.webm"
get gr_atreus "https://upload.wikimedia.org/wikipedia/commons/3/3c/Treasury_of_Atreus_%2C_Greece.webm"
get it_tropea "https://upload.wikimedia.org/wikipedia/commons/transcoded/e/ed/Tropea_in_Calabria_Italy.webm/Tropea_in_Calabria_Italy.webm.1080p.vp9.webm"
get it_angera "https://upload.wikimedia.org/wikipedia/commons/transcoded/d/d6/Aerial_views_of_Arona_%28in_Piedmont%29_and_Angera_%28in_Lombardy%29%2C_Rocca_Borromeo_di_Angera_and_Lake_Maggiore.webm/Aerial_views_of_Arona_%28in_Piedmont%29_and_Angera_%28in_Lombardy%29%2C_Rocca_Borromeo_di_Angera_and_Lake_Maggiore.webm.1080p.vp9.webm"
get it_dolomites "https://upload.wikimedia.org/wikipedia/commons/e/e7/THE_MAJESTY_OF_THE_DOLOMITES_Lightcatcehr_-_Kurt_Moser.webm"
get uk_urquhart "https://upload.wikimedia.org/wikipedia/commons/transcoded/2/2f/Urquhart_Castle%2C_Scotland.webm/Urquhart_Castle%2C_Scotland.webm.1080p.vp9.webm"
get uk_edinburgh "https://upload.wikimedia.org/wikipedia/commons/transcoded/3/37/Edinburgh_Castle_%2CScotland.webm/Edinburgh_Castle_%2CScotland.webm.1080p.vp9.webm"
get uk_kenilworth "https://upload.wikimedia.org/wikipedia/commons/0/0d/Kenilworth_Castle_drone_Footage_.webm"

echo; echo "Files present: $(ls *.webm 2>/dev/null | wc -l | tr -d " ") of 24"
if [ -n "$fail" ]; then echo "STILL MISSING:$fail"; else echo "ALL 24 CLIPS ARE HERE."; fi
