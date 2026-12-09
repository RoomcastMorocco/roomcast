#!/bin/sh
# Prépare une photo du studio pour le configurateur (outil local, non publié).
# Usage : tools/prepare-image.sh <photo source> <nom>
#   ex.  : tools/prepare-image.sh ~/Downloads/photo.png face/grey__table
# Produit, dans roomcast-site/configurator/img/ :
#   <nom>-1280.avif  <nom>-1280.jpg  <nom>-1600.avif  <nom>-1600.jpg
# Recadrage centré au format 16:9 (aucune déformation), puis
# redimensionnement. Uniquement des outils intégrés à macOS (sips).
set -e
src="$1"; name="$2"
[ -f "$src" ] && [ -n "$name" ] || { echo "Usage : $0 <photo source> <nom>"; exit 1; }
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/roomcast-site/configurator/img/$name"
mkdir -p "$(dirname "$out")"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

w=$(sips -g pixelWidth "$src" | awk '/pixelWidth/{print $2}')
h=$(sips -g pixelHeight "$src" | awk '/pixelHeight/{print $2}')
# plus grand rectangle 16:9 centré
cw=$w; ch=$(( w * 9 / 16 ))
if [ "$ch" -gt "$h" ]; then ch=$h; cw=$(( h * 16 / 9 )); fi
sips -s format png -c "$ch" "$cw" "$src" --out "$tmp/crop.png" >/dev/null

for width in 1280 1600; do
  height=$(( width * 9 / 16 ))
  sips -z "$height" "$width" "$tmp/crop.png" --out "$tmp/r.png" >/dev/null
  sips -s format avif -s formatOptions 62 "$tmp/r.png" --out "$out-$width.avif" >/dev/null
  sips -s format jpeg -s formatOptions 80 "$tmp/r.png" --out "$out-$width.jpg" >/dev/null
done
ls -l "$out"-* | awk '{printf "%7d o  %s\n", $5, $NF}'
