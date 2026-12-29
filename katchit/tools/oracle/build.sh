#!/bin/sh
# Builds the oracle from the frozen sources in reference/. Needs g++.
# Usage (from the game folder): sh tools/oracle/build.sh OUTPUT_DIRECTORY
set -e
out=${1:?output directory}
src=reference/katchit-0.2/katchit
mkdir -p "$out/src"
for f in game.cpp game.h katchit.cpp katchit.h board.h spritebase.cpp spritebase.h resources.h; do
  cp "$src/$f" "$out/src/$f"
done
# GNU extensions of 1999 that current g++ rejects. None of the edits changes behaviour.
sed -i 's/array = new Line \[ gameSize.height() \] ( gameSize.width() );/array = (Line *)operator new[](sizeof(Line) * gameSize.height()); for (int i = 0; i < gameSize.height(); i++) new (\&array[i]) Line(gameSize.width());/' "$out/src/game.cpp"
# The welcome text is one string literal over several lines.
sed -i '/const char \* basicPresentation/,/does the action";/c\      const char *basicPresentation = "";' "$out/src/katchit.h"
sed -i 's/int nr_rots\[\]/int nr_rots[9]/; s/char \*img_sprite_data\[\]/const char *img_sprite_data[9]/; s/char \*img_sprite_mask\[\]/const char *img_sprite_mask[9]/' "$out/src/game.h"
sed -i 's/i <= penguin; i += 1 )/i <= penguin; i = (spriteType)(i + 1) )/' "$out/src/game.cpp"
cp tools/oracle/stubs/kstubs.h "$out/src/"
for h in qsize.h qpoint.h qarray.h qlist.h kaudio.h qstring.h qmessagebox.h iostream.h qimage.h qevent.h kapp.h qwidget.h qpushbutton.h qapplication.h qdatetm.h qmainwindow.h qstatusbar.h qpopmenu.h qmenubar.h qapp.h qkeycode.h qpainter.h qtimer.h qrect.h QwSpriteField.h; do
  echo '#include "kstubs.h"' > "$out/src/$h"
done
echo '#include "kstubs.h"
class SpriteField;
class QwSpriteFieldView;
class QPixmap;' > "$out/src/spritefield.h"
cp tools/oracle/harness.cc "$out/src/"
cd "$out/src"
g++ -std=gnu++17 -fpermissive -w -O2 -I. -include kstubs.h game.cpp spritebase.cpp katchit.cpp harness.cc -o ../oracle
