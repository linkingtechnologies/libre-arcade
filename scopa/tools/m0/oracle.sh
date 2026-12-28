#!/bin/sh
# AI oracle: the original routines of scopa.inf, unchanged, plus harness-main.inf.
# Needs INFORM (Inform 6.31 binary) and DFROTZ. Run from any folder (Linux/WSL).
set -e
D=$(cd "$(dirname "$0")" && pwd); SRC="$D/../../reference/scopa_z6/source/scopa.inf"
T=$(mktemp -d); cd "$T"
{ sed -n '3,29p;33,617p;645,674p' "$SRC"; cat "$D/harness-main.inf"; } > h.inf
"${INFORM:?}" -v5 h.inf h.z5 >/dev/null
"${DFROTZ:?}" -m -p -w 120 h.z5 </dev/null | grep '^[ABCD]'
