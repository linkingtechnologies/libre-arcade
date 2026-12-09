#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# M0 reference-execution aid (not game code). Builds, without root, the libraries SDL Asylum 0.3.2 links against,
# under $ASYLUM_ORACLE (default ~/.cache/asylum-oracle):
#
#   SDL 1.2.14        (October 2009, the SDL 1.2 release current when 0.3.2 was packaged in August 2009)
#   SDL_mixer 1.2.8   (July 2007, the SDL_mixer release current in August 2009; no music codecs are enabled, so the
#                      game falls back to its own BodgeMusic sequencer exactly as it does when no .ogg files exist)
#   GL/GLU headers    (Debian 12 mesa-common-dev and libglu1-mesa-dev, headers only)
#
# SDL is configured with its "dummy" video driver and its "disk"/"dummy" audio drivers only: the game runs headless and
# the harness (shim.c) saves frames itself. The SHA-256 values (tarballs and .deb files) pin the bytes fetched on 2026-12-08; they are not an
# independent publication by the projects.
set -euo pipefail
O="${ASYLUM_ORACLE:-$HOME/.cache/asylum-oracle}"
mkdir -p "$O/src" "$O/debs"
cd "$O/src"

fetch() { # url sha256
  local f; f="$(basename "$1")"
  [ -f "$f" ] || curl -fsSL -o "$f" "$1"
  local got; got="$(sha256sum "$f" | cut -d' ' -f1)"
  [ "$got" = "$2" ] || { echo "$f has SHA-256 $got, expected $2" >&2; exit 1; }
}

fetch https://www.libsdl.org/release/SDL-1.2.14.tar.gz 5d927e287034cb6bb0ebccfa382cb1d185cb113c8ab5115a0759798642eed9b6
fetch https://www.libsdl.org/projects/SDL_mixer/release/SDL_mixer-1.2.8.tar.gz a8222a274778ff16d0e3ee49a30db27a48a4d357169a915fc599a764e405e0b6

if [ ! -f "$O/lib/libSDL.a" ]; then
  rm -rf SDL-1.2.14 && tar -xzf SDL-1.2.14.tar.gz && cd SDL-1.2.14
  ./configure --prefix="$O" --disable-shared --enable-static \
    --disable-video-x11 --disable-video-opengl --disable-joystick --disable-cdrom \
    --disable-pulseaudio --disable-alsa --disable-esd --disable-arts --disable-nas --disable-oss \
    --enable-diskaudio --enable-dummyaudio --disable-input-events --disable-input-tslib --disable-assembly \
    --disable-video-fbcon --disable-video-directfb --disable-video-svga --disable-video-vgl --disable-video-wscons \
    --disable-video-aalib --disable-video-caca --disable-video-ggi > ../sdl.log 2>&1
  make -j"$(nproc)" >> ../sdl.log 2>&1 && make install >> ../sdl.log 2>&1
  cd ..
fi

if [ ! -f "$O/lib/libSDL_mixer.a" ]; then
  rm -rf SDL_mixer-1.2.8 && tar -xzf SDL_mixer-1.2.8.tar.gz && cd SDL_mixer-1.2.8
  SDL_CONFIG="$O/bin/sdl-config" ./configure --prefix="$O" --with-sdl-prefix="$O" --disable-shared --enable-static \
    --disable-music-mod --disable-music-midi --disable-music-ogg --disable-music-mp3 --disable-music-flac \
    --disable-music-cmd --disable-smpegtest > ../mixer.log 2>&1
  make -j"$(nproc)" >> ../mixer.log 2>&1 && make install >> ../mixer.log 2>&1
  cd ..
fi

if [ ! -f "$O/glroot/usr/include/GL/glu.h" ]; then
  cd "$O/debs"
  apt-get download mesa-common-dev=22.3.6-1+deb12u2 libglu1-mesa-dev=9.0.2-1.1 libgl-dev=1.6.0-1 libglx-dev=1.6.0-1 \
    libx11-dev=2:1.8.4-2+deb12u2 libxau-dev=1:1.0.9-1 libxdmcp-dev=1:1.1.2-3 libxcb1-dev=1.15-1 x11proto-dev=2022.1-1 \
    > /dev/null
  # Hashes of the packages fetched on 2026-12-08 (Debian 12); a mismatch stops the script.
  cat > SHA256SUMS <<'EOF'
ebc12df48ae53924e114d9358ef3da4306d7ef8f7179300af52f1faef8b5db3e  libgl-dev_1.6.0-1_amd64.deb
c58945175e46cf0465e8fd72e573f5728e2f42ca1ab5a275b34718c9c6ebf65e  libglu1-mesa-dev_9.0.2-1.1_amd64.deb
be1aa9b3a316aff17b912d473a8b2cba62620c9fcaa0102945f641981c3e2d5e  libglx-dev_1.6.0-1_amd64.deb
8493220d4309af1907a1f2f6eeb204c8103dafcc368394fbc4a0858c28612ff9  libx11-dev_2%3a1.8.4-2+deb12u2_amd64.deb
d1a7f5d484e0879b3b2e8d512894744505e53d078712ce65903fef2ecfd824bb  libxau-dev_1%3a1.0.9-1_amd64.deb
c078c024114fdada06d3158af1771d7ed8763ab434cfbcbe6a334aa8a9cae358  libxcb1-dev_1.15-1_amd64.deb
c6733e5f6463afd261998e408be6eb37f24ce0a64b63bed50a87ddb18ebc1699  libxdmcp-dev_1%3a1.1.2-3_amd64.deb
42ff5ca74946de4b8245a4453b15c45f217af80e25968b0e28cff5de295fb7b7  mesa-common-dev_22.3.6-1+deb12u2_amd64.deb
3cab66a6591774188a568f9b54c4e7956f18da76e0e0fc4a779db5f6bcc3f148  x11proto-dev_2022.1-1_all.deb
EOF
  sha256sum -c --quiet SHA256SUMS
  for f in *.deb; do dpkg-deb -x "$f" "$O/glroot"; done
fi
echo "deps ready in $O"
