// SPDX-License-Identifier: GPL-3.0-or-later
// Stand-in for SDL_image: IMG_Load for the PNG files of the game, which are all 8-bit RGB or RGBA, no interlace.
#include <png.h>
#include <stdio.h>
#include <stdlib.h>
#include <SDL.h>
#include "SDL_image.h"

extern "C" SDL_Surface *IMG_Load(const char *file) {
  FILE *f = fopen(file, "rb");
  if (!f) { SDL_SetError("cannot open %s", file); return NULL; }
  png_structp png = png_create_read_struct(PNG_LIBPNG_VER_STRING, NULL, NULL, NULL);
  png_infop info = png_create_info_struct(png);
  if (setjmp(png_jmpbuf(png))) { SDL_SetError("bad PNG %s", file); fclose(f); return NULL; }
  png_init_io(png, f);
  png_read_info(png, info);
  png_uint_32 w, h;
  int depth, type, interlace;
  png_get_IHDR(png, info, &w, &h, &depth, &type, &interlace, NULL, NULL);
  if (depth != 8 || interlace || (type != PNG_COLOR_TYPE_RGB && type != PNG_COLOR_TYPE_RGB_ALPHA)) {
    SDL_SetError("unexpected PNG kind in %s", file);
    fclose(f);
    return NULL;
  }
  int bytes = type == PNG_COLOR_TYPE_RGB ? 3 : 4;
  SDL_Surface *s = SDL_CreateRGBSurface(SDL_SWSURFACE, w, h, bytes * 8, 0x000000FF, 0x0000FF00, 0x00FF0000,
                                        bytes == 4 ? 0xFF000000 : 0);
  for (png_uint_32 y = 0; y < h; y++) png_read_row(png, (png_bytep)s->pixels + y * s->pitch, NULL);
  png_destroy_read_struct(&png, &info, NULL);
  fclose(f);
  return s;
}
