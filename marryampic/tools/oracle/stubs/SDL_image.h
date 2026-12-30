// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-only
// Stand-in for SDL_image: harness.cc defines IMG_Load, which reads pictures already decoded by tools/oracle.mjs.
#include <SDL.h>
extern "C" SDL_Surface *IMG_Load(const char *file);
