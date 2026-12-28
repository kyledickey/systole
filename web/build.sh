#!/bin/sh
# Packs the web page into src/web/assets.blood: the files in this folder, and the page's half of
# systole compiled to WebAssembly. Run it after changing anything in web/ or src/, then build as usual.
#
#   web/build.sh           pack
#   web/build.sh --check   fail if the sources changed since the last pack
set -eu
cd "$(dirname "$0")/.."
target=src/web/assets.blood

sha() { if command -v sha256sum >/dev/null; then sha256sum "$@"; else shasum -a 256 "$@"; fi; }
# Compilers differ in the bytes they produce, so freshness is judged by the sources.
sources() {
    { find src -name '*.blood' ! -path "$target"; find web -type f; echo package.blood; echo package.lock; } | LC_ALL=C sort
}
fingerprint() { sources | while read -r file; do sha "$file"; done | sha | cut -c1-64; }

if [ "${1:-}" = "--check" ]; then
    grep -q "^// Sources: $(fingerprint)$" "$target" || { echo "$target is out of date. Run web/build.sh"; exit 1; }
    exit 0
fi

out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
blood build systole --target wasm32-unknown-unknown --emit cdylib --opt z -o "$out/systole.wasm" >/dev/null

packed() { gzip -9nc "$1" | base64 | tr -d '\n'; }
plain() { sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/\\$/g' "$1" | awk '{ printf "%s\\n", $0 }'; }
{
    printf 'namespace systole\n\n// Made by web/build.sh. Do not edit.\n// Sources: %s\n' "$(fingerprint)"
    printf 'priv const WEB_HTML: str = "%s"\n' "$(plain web/index.html)"
    printf 'priv const WEB_PAIR: str = "%s"\n' "$(plain web/pair.html)"
    printf 'priv const WEB_JS: str = "%s"\n' "$(packed web/app.js)"
    printf 'priv const WEB_CSS: str = "%s"\n' "$(packed web/style.css)"
    printf 'priv const WEB_ICON: str = "%s"\n' "$(packed web/icon.svg)"
    printf 'priv const WEB_WASM: str = "%s"\n' "$(packed "$out/systole.wasm")"
} > "$out/assets.blood"
mv "$out/assets.blood" "$target"
echo "$target: $(wc -c < "$target") bytes, wasm $(wc -c < "$out/systole.wasm") bytes"
