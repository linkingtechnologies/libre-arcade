#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
#
# Fetches Mesa's off-screen OpenGL library (OSMesa, Debian 12 "bookworm" packages) and the libraries it needs, without
# root: apt-get download + dpkg-deb -x into ~/.cache/caph-oracle/osmesa/root. Used only by build-game-gl.sh, to run the
# original game's OpenGL renderer headless. Every package is checked against the SHA-256 recorded on 2026-12-07.
set -euo pipefail
D="${CAPH_OSMESA:-$HOME/.cache/caph-oracle/osmesa}"
mkdir -p "$D/debs" "$D/root"
cd "$D/debs"
apt-get download libosmesa6=22.3.6-1+deb12u2 libosmesa6-dev=22.3.6-1+deb12u2 libglapi-mesa=22.3.6-1+deb12u2 \
  mesa-common-dev=22.3.6-1+deb12u2 libllvm15=1:15.0.6-4+b1 libz3-4=4.8.12-3.1 libsensors5=1:3.6.0-7.1 \
  libdrm2=2.4.114-1+b1 libxml2=2.9.14+dfsg-1.3~deb12u6 libgl-dev=1.6.0-1
sha256sum -c <<'SUMS'
be18fb670797ba32da9628cf3e8acd83160d8db8c8dd842501dd8e401c3b5371  libdrm2_2.4.114-1+b1_amd64.deb
2db5b13a6b7f4042f9a417ad7fa4338b6c47528dc64d7f89cfd5e53d07d76bc4  libglapi-mesa_22.3.6-1+deb12u2_amd64.deb
ebc12df48ae53924e114d9358ef3da4306d7ef8f7179300af52f1faef8b5db3e  libgl-dev_1.6.0-1_amd64.deb
9f0751109ba89e65b1313a4f3e34a29977a0db6fa30ed475e2c6bd555fa9e866  libllvm15_1%3a15.0.6-4+b1_amd64.deb
3d1f76857a314f2d30e91628fccb4bbac3623ddde6b66d7d785a13199b8b0b65  libosmesa6_22.3.6-1+deb12u2_amd64.deb
a6e7cb10fe17b2b84d0b65286ab006829260a4ffe10b3d153bac1aab65ed9e6f  libosmesa6-dev_22.3.6-1+deb12u2_amd64.deb
b7eb91dce728fbb9203aec8b22637303b29821c3384e5f78a8ff348b4e44efe3  libsensors5_1%3a3.6.0-7.1_amd64.deb
4460e39dda10a815881374217cde08474747cfa018358cd8612c14b390eff53b  libxml2_2.9.14+dfsg-1.3~deb12u6_amd64.deb
6221ca25ad5abcfbe1965801029d85a88b4775320384b4b716de8fab7a4d2f7a  libz3-4_4.8.12-3.1_amd64.deb
42ff5ca74946de4b8245a4453b15c45f217af80e25968b0e28cff5de295fb7b7  mesa-common-dev_22.3.6-1+deb12u2_amd64.deb
SUMS
for f in *.deb; do dpkg-deb -x "$f" "$D/root"; done
# The game's own confg links with -lGL; OSMesa exports the OpenGL entry points, so -lGL is pointed at it.
mkdir -p "$D/gl"
ln -sf "$D/root/usr/lib/x86_64-linux-gnu/libOSMesa.so.8" "$D/gl/libGL.so"
echo "OSMesa ready in $D"
