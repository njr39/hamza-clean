#!/bin/bash
# 2 Dec 2026: Batch K test film. Pulls the 11 Seedance 2.0 Fast clips (made from the 11 stills, 720p 16:9, no audio, ~150 app credits)
# and cuts them in render-plan order into generations/CH-1796017155161/film/film-batchk-test-generated.mp4 (the UNMADE big screen plays it).
cd "$(dirname "$0")/.." || exit 1
R=workspace/generations/CH-1796017155161; mkdir -p "$R/clips" "$R/film"
B=https://d8j0ntlcm91z4.cloudfront.net/user_3BzR114bDZdP3ZI6EO3ddxkdHQp
FF=$(command -v ffmpeg || ls .mizan-venv/lib/python*/site-packages/imageio_ffmpeg/binaries/ffmpeg* 2>/dev/null | head -1)
[ -z "$FF" ] && { echo "No ffmpeg found. Run: .mizan-venv/bin/pip install imageio-ffmpeg"; exit 1; }
LIST="$R/clips/concat.txt"; : > "$LIST"; ok=0
while read id f; do
  if [ -s "$R/clips/$id.mp4" ] || curl -fsS -m 120 -o "$R/clips/$id.mp4" "$B/$f"; then ok=$((ok+1)); echo "clip $id"; echo "file '$id.mp4'" >> "$LIST"; else echo "FAILED $id"; fi
done <<'E'
S01-A hf_20261202_100928_e94650c0-9eaa-4cbc-8a88-ddb540903950.mp4
S08-A hf_20261202_100930_b1ca4593-6192-4ff1-aaf4-27c0c80d2d22.mp4
S02-A hf_20261202_100929_36719f3d-9551-4d77-8ae7-ab3463386517.mp4
S09-A hf_20261202_100929_ded0a03e-3ae0-419d-abc1-8d173d888b53.mp4
S04-A hf_20261202_100929_30187133-1ce8-400e-93aa-548ad7d6641a.mp4
S06-A hf_20261202_100931_dde63b3d-392b-497c-91e4-42e4dc4534d4.mp4
S03-A hf_20261202_100932_f5165636-8bb5-4688-bfc4-7470732f60a5.mp4
S03-B hf_20261202_100928_8c0f7d3e-dfb2-4093-9cd6-8a7d754f6a1b.mp4
S05-A hf_20261202_100929_019ca0dd-6a7e-4567-bf6b-d62f85b5ffcf.mp4
S05-B hf_20261202_100929_ee57729a-597e-4c18-9904-17c69e07b286.mp4
S07-A hf_20261202_100929_e5d9ab8f-c0e2-4058-bbe8-4e781a86a5c5.mp4
E
echo "$ok of 11 clips"
OUT="$R/film/film-batchk-test-generated.mp4"
"$FF" -y -loglevel error -f concat -safe 0 -i "$LIST" -vf "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=24,format=yuv420p" -an -c:v libx264 -preset veryfast -crf 20 -movflags +faststart "$OUT" && echo "Film saved: $OUT (AI-generated, test cut, no sound)"
