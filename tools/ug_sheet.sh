#!/bin/bash
# stills of the current underground build at the given times -> build/sheet_ug.jpg   usage: tools/ug_sheet.sh 3,12,20,...
set -e; node engine/render.mjs underground --stills "$1" 2>&1 | grep -v 404 || true
in=""; n=0; for t in ${1//,/ }; do in="$in -i build/still_$(printf %.2f $t).jpg"; n=$((n+1)); done
ffmpeg -y -loglevel error $in -filter_complex "hstack=$n,scale=$((n*400)):-1" build/sheet_ug.jpg; echo sheet $n
