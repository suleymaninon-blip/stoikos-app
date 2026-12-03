#!/usr/bin/env bash
# "Mozaik" logo videosu (3 Aralık 2026) — Zeugma üslubunda mozaik taşları uçarak gelip Stoikos işaretini kurar.
# Parçalar: docs/sosyal-medya/mozaik-videosu-yapay-zeka.md (Gemini resim + iki Veo videosu).
#   A = parca-3-acilis.mp4 (müze zemini, 2–10 sn)
#   B = parca-2-dagilma.mp4 TERSTEN (2,5–10 sn: taşlar gelip logoyu kurar; son karesi = C'nin tabanı)
#   C = STOIKOS harfleri kodla taş taş dizilir + alt satır (scripts/social/mozaik-tiles.py)
# Ses: Veo'nun taş sesleri + Satie (kamu malı) + Stoikos ses imzası; iki geçişli düzey (−16 LUFS, limit 0,84).
# Kullanım: bash scripts/social/mozaik-build.sh [tr,en]
set -euo pipefail
cd "$(dirname "$0")/../.."
D=docs/sosyal-medya/mozaik-videosu; M=docs/sosyal-medya/muzik
LANGS=${1:-tr,en}
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
CY=1170 C_DUR=4.5 XF=0.6
ffmpeg -v error -y -ss 2.5 -i $D/parca-2-dagilma.mp4 -frames:v 1 -vf scale=1080:1920:flags=lanczos "$TMP/base.png"

# Ortak görüntü: A + B(ters), 30 fps
ffmpeg -v error -y -i $D/parca-3-acilis.mp4 -i $D/parca-2-dagilma.mp4 -filter_complex "\
[0:v]trim=2:10,setpts=PTS-STARTPTS,scale=1080:1920:flags=lanczos,fps=30,format=yuv420p[a];\
[1:v]trim=2.5:10,setpts=PTS-STARTPTS,reverse,scale=1080:1920:flags=lanczos,fps=30,format=yuv420p[b];\
[a][b]xfade=transition=fade:duration=$XF:offset=$(python3 -c "print(8-$XF)")[v]" -map "[v]" -c:v libx264 -crf 16 -preset slow "$TMP/ab.mp4"
AB=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/ab.mp4")

# Ses (dile göre değişmez)
TOTAL=$(python3 -c "print(round($AB+$C_DUR,3))")
LAND=$(python3 -c "print(round($AB+2.0,3))")   # son taşlar yerine otururken imza
ffmpeg -v error -y -i $D/parca-3-acilis.mp4 -i $D/parca-2-dagilma.mp4 -i $M/satie-gymnopedie-1-alciatore.ogg -i $M/stoikos-imza.wav -filter_complex "\
[0:a]atrim=2:10,asetpts=N/SR/TB,aresample=48000[x];[1:a]atrim=2.5:10,asetpts=N/SR/TB,areverse,aresample=48000[y];\
[x][y]acrossfade=d=$XF,volume=4dB,apad=whole_dur=$TOTAL[veo];\
[2:a]atrim=2.2:$(python3 -c "print(2.2+$TOTAL)"),asetpts=N/SR/TB,aresample=48000,volume=6dB,afade=t=in:d=1.5,afade=t=out:st=$(python3 -c "print($TOTAL-2.5)"):d=2.5[m];\
[3:a]aresample=48000,volume=-4dB,adelay=$(python3 -c "print(int($LAND*1000))")|$(python3 -c "print(int($LAND*1000))")[s];\
[veo][m][s]amix=inputs=3:normalize=0:duration=first,atrim=0:$TOTAL,afade=t=out:st=$(python3 -c "print($TOTAL-1)"):d=1[a]" -map "[a]" -c:a pcm_f32le "$TMP/ses-ham.wav"
MEAS=$(ffmpeg -hide_banner -i "$TMP/ses-ham.wav" -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
GAIN=$(echo "$MEAS" | python3 -c "import sys,json; print(round(-16-float(json.load(sys.stdin)['input_i']),2))")
ffmpeg -v error -y -i "$TMP/ses-ham.wav" -af "volume=${GAIN}dB,alimiter=limit=0.84:attack=7:release=80:level=false" -ar 48000 -c:a aac -b:a 192k "$TMP/ses.m4a"

IFS=, read -ra LS <<< "$LANGS"
for l in "${LS[@]}"; do
  mkdir -p "$TMP/c-$l"
  python3 scripts/social/mozaik-tiles.py "$TMP/base.png" "$l" "$TMP/c-$l" $CY
  ffmpeg -v error -y -framerate 30 -i "$TMP/c-$l/f%04d.png" -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p "$TMP/c-$l.mp4"
  ffmpeg -v error -y -i "$TMP/ab.mp4" -i "$TMP/c-$l.mp4" -i "$TMP/ses.m4a" -filter_complex "[0:v][1:v]concat=n=2:v=1:a=0[v]" \
    -map "[v]" -map 2:a -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -c:a copy -shortest -movflags +faststart "$D/mozaik-$l-1080x1920.mp4"
  cp "$TMP/c-$l/f0134.png" "$TMP/k.png"; ffmpeg -v error -y -i "$TMP/k.png" -q:v 3 "$D/kapak-$l.jpg"
  echo "$D/mozaik-$l-1080x1920.mp4"
done
