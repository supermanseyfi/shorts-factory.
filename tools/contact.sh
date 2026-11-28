#!/bin/sh
# Contact sheet of a source clip with timestamps: tools/contact.sh <clip> <out.jpg> [seconds-between-frames=3]
# Timestamps are approximate (can be ~1 s early); confirm real cut points with tools/cut_stills.py.
step=${3:-3}
ffmpeg -y -loglevel error -i "$1" -vf "fps=1/$step,scale=320:-1,drawtext=text='%{pts\:flt}':fontcolor=yellow:fontsize=28:box=1:boxcolor=black,tile=10x12" -frames:v 1 -q:v 4 "$2"
