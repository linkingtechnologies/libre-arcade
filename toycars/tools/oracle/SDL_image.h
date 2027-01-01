// SPDX-License-Identifier: GPL-3.0-or-later
#ifndef SDL_IMAGE_STANDIN_H
#define SDL_IMAGE_STANDIN_H
#include <SDL.h>
extern "C" SDL_Surface *IMG_Load(const char *file);
#define IMG_GetError SDL_GetError
#endif
