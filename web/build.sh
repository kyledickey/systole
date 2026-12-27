#!/bin/sh
# Compiles the page's half of systole to WebAssembly and packs it, with the files here, into web_assets.blood.
# Run it after changing anything in web/ or any code the page uses, then build systole as usual.
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
blood build systole --target wasm32-unknown-unknown --emit cdylib --opt z -o "$out/systole.wasm" >/dev/null
packed() { gzip -9nc "$1" | base64 -w0; }
plain() { sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/\\$/g' "$1" | awk '{ printf "%s\\n", $0 }'; }
{
    printf 'namespace systole\n\n// Made by web/build.sh. Do not edit.\n'
    printf 'priv const WEB_HTML: str = "%s"\n' "$(plain web/index.html)"
    printf 'priv const WEB_PAIR: str = "%s"\n' "$(plain web/pair.html)"
    printf 'priv const WEB_JS: str = "%s"\n' "$(packed web/app.js)"
    printf 'priv const WEB_CSS: str = "%s"\n' "$(packed web/style.css)"
    printf 'priv const WEB_ICON: str = "%s"\n' "$(packed web/icon.svg)"
    printf 'priv const WEB_WASM: str = "%s"\n' "$(packed "$out/systole.wasm")"
} > "$out/web_assets.blood"
if [ "${1:-}" = "--check" ]; then
    cmp -s "$out/web_assets.blood" web_assets.blood || { echo "web_assets.blood is out of date. Run web/build.sh"; exit 1; }
    exit 0
fi
mv "$out/web_assets.blood" web_assets.blood
echo "web_assets.blood: $(wc -c < web_assets.blood) bytes, wasm $(wc -c < "$out/systole.wasm") bytes"
