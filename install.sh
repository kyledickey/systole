#!/bin/sh
# Installs systole for the current user.
#
#   curl -fsSL https://raw.githubusercontent.com/kyledickey/systole/main/install.sh | sh
#
# SYSTOLE_VERSION   a release such as v0.1.0, instead of the latest
# SYSTOLE_DIR       where to put it, instead of ~/.local/bin
set -eu

main() {
    dir=${SYSTOLE_DIR:-$HOME/.local/bin}
    base=${SYSTOLE_URL:-https://github.com/kyledickey/systole/releases}
    if [ -n "${SYSTOLE_VERSION:-}" ]; then from="$base/download/$SYSTOLE_VERSION"; else from="$base/latest/download"; fi

    case "$(uname -s)-$(uname -m)" in
        Linux-x86_64) target=linux-x86_64 ;;
        Linux-aarch64 | Linux-arm64) target=linux-arm64 ;;
        Darwin-arm64) target=macos-arm64 ;;
        *) fail "There is no build for $(uname -s) on $(uname -m). The README explains how to build it" ;;
    esac
    if [ "${target#linux}" != "$target" ]; then
        glibc=$(getconf GNU_LIBC_VERSION 2>/dev/null | cut -d' ' -f2) || glibc=
        [ -n "$glibc" ] || fail "systole needs glibc 2.36 or newer, and this system does not use glibc"
        oldest=$(printf '2.36\n%s\n' "$glibc" | sort -V | head -n1)
        [ "$oldest" = 2.36 ] || fail "systole needs glibc 2.36 or newer, and this system has $glibc"
    fi

    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    file="systole-$target.tar.gz"
    echo "Downloading $file"
    curl -fsSL --retry 3 -o "$tmp/$file" "$from/$file" || fail "Could not download $from/$file"
    curl -fsSL --retry 3 -o "$tmp/SHA256SUMS" "$from/SHA256SUMS" || fail "Could not download the checksums"
    (cd "$tmp" && grep " $file\$" SHA256SUMS > sum && sha -c sum >/dev/null) || fail "The download does not match its checksum"

    tar xzf "$tmp/$file" -C "$tmp"
    mkdir -p "$dir"
    # Moving replaces a running copy safely. Writing over it would not.
    cp "$tmp/systole-$target/systole" "$dir/.systole.new"
    chmod 755 "$dir/.systole.new"
    mv "$dir/.systole.new" "$dir/systole"
    echo "Installed $("$dir/systole" --version) to $dir/systole"
    case ":$PATH:" in *":$dir:"*) ;; *) echo "Add $dir to your PATH to run it as systole" ;; esac
}
sha() { if command -v sha256sum >/dev/null; then sha256sum "$@"; else shasum -a 256 "$@"; fi; }
fail() { echo "$1" >&2; exit 1; }

# Everything runs from here, so a download cut short does nothing.
main
