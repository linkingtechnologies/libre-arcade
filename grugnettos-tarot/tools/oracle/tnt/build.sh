#!/bin/sh
# Builds the Tiny 'Nux Tarot oracle: the unchanged player of reference/tnt with harness.vala.
# Usage: sh build.sh <output folder>
# Needs valac 0.56, gcc and the headers of GLib and libgee-0.8. With ROOT set they are taken from
# that folder (packages unpacked with "dpkg-deb -x"), so that nothing has to be installed.
set -e
here=$(cd "$(dirname "$0")" && pwd)
ref=$here/../../../reference/tnt/src
out=${1:?usage: sh build.sh <output folder>}
r=${ROOT:-}
lib=$r/usr/lib/x86_64-linux-gnu
[ -z "$r" ] || export LD_LIBRARY_PATH="$lib:$lib/vala-0.56"

mkdir -p "$out"
cp "$here/harness.vala" "$ref/Card.vala" "$ref/Colour.vala" "$ref/Bid.vala" "$ref/Hand.vala" \
   "$ref/Player.vala" "$ref/IAPlayer.vala" "$out"
cd "$out"
# Today's compiler refuses a public constructor in an abstract class. The copy is changed, not the
# frozen source; IAPlayer.vala and everything it computes with are compiled as they are.
sed -i 's/public Player (Game game/protected Player (Game game/' Player.vala
# Likewise, its libgee takes another kind of function to sort with: the same two sorters are passed.
sed -i 's/list.sort ((CompareFunc<Card>) \(card_sorter[a-z_]*\));/list.sort ((a, b) => \1 (a, b));/' Hand.vala
"$r/usr/bin/valac-0.56" -C --vapidir "$r/usr/share/vala-0.56/vapi" --vapidir "$r/usr/share/vala/vapi" \
  --pkg gee-0.8 harness.vala Card.vala Colour.vala Bid.vala Hand.vala Player.vala IAPlayer.vala
gcc -w -O2 -DGETTEXT_PACKAGE='"tnt"' -I"$r/usr/include/glib-2.0" -I"$lib/glib-2.0/include" \
  -I"$r/usr/include/gee-0.8" ./*.c -o tnt-oracle -L"$lib" -lgee-0.8 -lgobject-2.0 -lglib-2.0
echo "built $out/tnt-oracle"
