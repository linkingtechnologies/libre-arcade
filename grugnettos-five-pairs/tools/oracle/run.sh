#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Compares the port with the C oracle, from Windows with WSL or from Linux.
# Usage: run.sh <oracle-binary-path> <compare.mjs options...>
set -eu
oracle=$1
shift
here=$(cd "$(dirname "$0")" && pwd)
export MSYS_NO_PATHCONV=1
node_path() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }
tmp=$here/.queries.$$
node "$(node_path "$here/compare.mjs")" write "$(node_path "$tmp.q")" "$@"
if command -v wsl.exe >/dev/null; then
  lin() { wsl.exe -d Debian -- wslpath -a "$(node_path "$1")" | tr -d '\r'; }
  wsl.exe -d Debian -- sh -c "timeout 900 '$oracle' < '$(lin "$tmp.q")' > '$(lin "$tmp.q").a'"
  mv "$tmp.q.a" "$tmp.a"
else
  timeout 900 "$oracle" < "$tmp.q" > "$tmp.a"
fi
status=0
node "$(node_path "$here/compare.mjs")" check "$(node_path "$tmp.a")" "$@" || status=$?
rm -f "$tmp.q" "$tmp.a"
exit $status
