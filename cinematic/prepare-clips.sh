#!/bin/sh
# Готовит ролик к прокрутке: каждый кадр ключевой, без звука.
# sh prepare-clips.sh исходник.mp4 media/01.mp4
set -e
mkdir -p "$(dirname "$2")"
ffmpeg -y -i "$1" -an -vf "scale='min(1600,iw)':-2,fps=30" -c:v libx264 -g 1 -crf 25 -preset slow -pix_fmt yuv420p -movflags +faststart "$2"
