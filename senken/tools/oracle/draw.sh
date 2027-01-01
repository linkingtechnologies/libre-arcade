#!/bin/sh
# Builds the drawing oracle (draw.c) from the original sources.
#
#   sh draw.sh <unpacked senken-0.3.0 directory> <work directory> [root]
#
# Needs gcc and the development files of SDL 1.2, SDL_image 1.2 and GTK 2 (the
# drawing code includes GTK headers). `root` is a directory where their packages
# were unpacked, for a system that does not have them installed.
set -e
here=$(cd "$(dirname "$0")" && pwd)
src=$(cd "$1" && pwd)
work=$2
root=${3:-}
rm -rf "$work/obj" "$work/img" "$work/games" "$work/source"
mkdir -p "$work/obj" "$work/run" "$work/source"
# A copy, so that src/sdl.h does not stand in for SDL.h on a file system that
# ignores case.
cp -r "$src/lib" "$src/server" "$src/src" "$work/source/"
cp -r "$src/games" "$src/img" "$work/"
# A scenario of ours, to see a goal being met.
cp "$here"/../scenarios/*.game "$work/games/"
src=$work/source
# The one place where the port draws otherwise than the original on purpose:
# buildings that are not square. ORIGINAL=1 builds the oracle without it.
if [ -z "${ORIGINAL:-}" ]; then
    patch -p1 -d "$src" < "$here/long-buildings.patch"
fi
: > "$work/obj/config.h"

arch=$(gcc -dumpmachine)
if [ -n "$root" ]; then
    export PKG_CONFIG_SYSROOT_DIR="$root"
    export PKG_CONFIG_LIBDIR="$root/usr/lib/$arch/pkgconfig:$root/usr/share/pkgconfig:/usr/lib/$arch/pkgconfig:/usr/share/pkgconfig"
    export LD_LIBRARY_PATH="$root/usr/lib/$arch:$root/lib/$arch:$root/usr/lib/$arch/pulseaudio"
fi
pkgconfig=$(command -v pkg-config || echo "$root/usr/bin/pkg-config")
cflags=$("$pkgconfig" --cflags gtk+-2.0 sdl SDL_image)
libs=$("$pkgconfig" --libs gtk+-2.0 sdl SDL_image)

flags="-g -O0 -std=gnu89 -fcommon -w -I$work/obj -I$src/lib -I$src/server -I$src/src -I$here"
[ -n "$root" ] && flags="$flags -I$root/usr/include -I$root/usr/include/$arch"
compile() {  # source, extra flags
    eval gcc $flags $cflags "$2" -DPACKAGE='\"senken\"' -DVERSION='\"0.3.0\"' \
        -DCONFIG_PREFIX='\"/nowhere\"' -c '"$1"' -o '"$work/obj/$(basename "${1%.c}").o"'
}
# Where the original leaves a cost unset (flattening) it is zero here, as in the
# port, not whatever the stack held.
zero=-ftrivial-auto-var-init=zero
for f in "$src"/lib/*.c "$src"/server/*.c "$src/src/screen.c" "$src/src/sdl.c" \
         "$src/src/sdlwin.c" "$src/src/SDL_rotozoom.c"; do
    if [ "$(basename "$f")" = main.c ]; then compile "$f" -Dmain=senken_server_main; else compile "$f" "$zero"; fi
done
# The client's mouse handlers. Two of its globals share a name with the server's.
compile "$src/src/callbacks.c" "$zero -Dmap=client_map -Dtiles=client_tiles"
compile "$here/draw.c" -DZERO_HEAP

link=""
[ -n "$root" ] && link="-Wl,-rpath-link,$root/usr/lib/$arch -Wl,-rpath-link,$root/lib/$arch -Wl,-rpath-link,$root/usr/lib/$arch/pulseaudio"
# What the windows, dialogs and reports of the client would need is left out.
gcc -no-pie "$work"/obj/*.o -o "$work/draw" $libs $link -lm \
    -Wl,--wrap=malloc,--wrap=realloc,--wrap=tiles_init -Wl,--unresolved-symbols=ignore-all
echo "built $work/draw"
