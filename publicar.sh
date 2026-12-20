#!/bin/sh
# Publica la app: sella la versión (la app y el service worker la usan para actualizarse solos),
# sube a GitHub y espera a que GitHub Pages sirva la versión nueva.
set -e
cd "$(dirname "$0")"
V=$(date +%Y%m%d%H%M%S)
printf "const BUILD = '%s';\n" "$V" > version.js
printf "%s\n" "$V" > version.txt
# sw.js tiene que cambiar en cada publicación (ver su primera línea); si el sello no está, no se publica
sed -i "1s/^const SELLO = '[0-9]*';/const SELLO = '$V';/" sw.js
grep -q "^const SELLO = '$V';" sw.js || { echo "ERROR: sw.js sin sello"; exit 1; }
for f in app.js data.js sw.js; do node --check "$f"; done
git add -A
git commit -qm "${1:-Actualización} ($V)

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
git push -q
for i in $(seq 1 60); do
  live=$(curl -s "https://jcesarcalleja-ai.github.io/mi-gym/version.txt?t=$i$RANDOM" | tr -d '\r\n')
  [ "$live" = "$V" ] && { echo "PUBLICADO $V"; exit 0; }
  sleep 5
done
echo "AVISO: GitHub aún no sirve $V"; exit 1
