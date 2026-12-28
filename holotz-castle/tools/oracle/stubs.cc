// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The libraries the oracle does without. SDL itself is the real 1.2; here are
// SDL_image (a TGA loader of our own, the only format the game data uses),
// SDL_ttf (text is not compared), SDL_mixer (no sound), the unused zlib calls,
// and a clock and a random generator that both sides of the comparison share.

#include <SDL.h>
#include <SDL_image.h>
#include <SDL_mixer.h>
#include <SDL_ttf.h>
#include <zlib.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

Uint32 oracle_ticks = 0;
unsigned oracle_rand_state = 1;
unsigned oracle_rand_calls = 0;

extern "C" {
Uint32 __wrap_SDL_GetTicks(void) { return oracle_ticks; }
int __wrap_rand(void) {
  ++oracle_rand_calls;
  oracle_rand_state = oracle_rand_state * 1103515245u + 12345u;
  return (int)((oracle_rand_state >> 16) & 0x7fff);
}
void __wrap_srand(unsigned) {}
}

static SDL_Surface *tga(const char *file) {
  FILE *f = fopen(file, "rb");
  if (!f) return 0;
  unsigned char h[18];
  if (fread(h, 1, 18, f) != 18) { fclose(f); return 0; }
  int type = h[2], mapLength = h[5] | (h[6] << 8), mapBytes = h[1] ? h[7] >> 3 : 0;
  int width = h[12] | (h[13] << 8), height = h[14] | (h[15] << 8), bytes = h[16] >> 3;
  fseek(f, h[0], SEEK_CUR);
  unsigned char *palette = (unsigned char *)malloc(mapLength * mapBytes + 1);
  if (mapLength * mapBytes && fread(palette, mapBytes, mapLength, f) != (size_t)mapLength) { fclose(f); return 0; }
  size_t size = (size_t)width * height * bytes;
  unsigned char *data = (unsigned char *)malloc(size);
  size_t got = 0;
  if (type & 8) {
    while (got < size) {
      int c = fgetc(f);
      if (c == EOF) break;
      int run = (c & 127) + 1;
      if (c & 128) {
        unsigned char pixel[4];
        if (fread(pixel, 1, bytes, f) != (size_t)bytes) break;
        for (int i = 0; i < run && got < size; ++i, got += bytes) memcpy(data + got, pixel, bytes);
      } else {
        got += fread(data + got, 1, (size_t)run * bytes, f);
      }
    }
  } else {
    got = fread(data, 1, size, f);
  }
  fclose(f);
  if (got < size) return 0;
  SDL_Surface *s = SDL_CreateRGBSurface(SDL_SWSURFACE, width, height, 24, 0xff0000, 0x00ff00, 0x0000ff, 0);
  for (int y = 0; y < height; ++y) {
    int from = (h[17] & 0x20) ? y : height - 1 - y;
    unsigned char *out = (unsigned char *)s->pixels + y * s->pitch;
    for (int x = 0; x < width; ++x, out += 3) {
      const unsigned char *p = data + (size_t)(from * width + x) * bytes;
      if (h[1]) p = palette + p[0] * mapBytes;
      if (!h[1] && bytes == 1) { out[0] = out[1] = out[2] = p[0]; }
      else { out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; }
    }
  }
  free(data);
  free(palette);
  return s;
}

extern "C" {
SDL_Surface *IMG_Load(const char *file) { return tga(file); }
SDL_Surface *IMG_Load_RW(SDL_RWops *, int) { return 0; }

int TTF_Init(void) { return 0; }
void TTF_Quit(void) {}
int TTF_WasInit(void) { return 1; }
const SDL_version *TTF_Linked_Version(void) { static SDL_version v = {2, 0, 11}; return &v; }
TTF_Font *TTF_OpenFont(const char *, int) { return (TTF_Font *)1; }
TTF_Font *TTF_OpenFontIndex(const char *, int, long) { return (TTF_Font *)1; }
void TTF_CloseFont(TTF_Font *) {}
static SDL_Surface *blank(void) {
  SDL_Surface *s = SDL_CreateRGBSurface(SDL_SWSURFACE, 1, 1, 16, 0xf800, 0x07e0, 0x001f, 0);
  SDL_SetColorKey(s, SDL_SRCCOLORKEY, 0);
  return s;
}
SDL_Surface *TTF_RenderText_Blended(TTF_Font *, const char *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderText_Solid(TTF_Font *, const char *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderText_Shaded(TTF_Font *, const char *, SDL_Color, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUTF8_Blended(TTF_Font *, const char *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUTF8_Solid(TTF_Font *, const char *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUTF8_Shaded(TTF_Font *, const char *, SDL_Color, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUNICODE_Blended(TTF_Font *, const Uint16 *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUNICODE_Solid(TTF_Font *, const Uint16 *, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderUNICODE_Shaded(TTF_Font *, const Uint16 *, SDL_Color, SDL_Color) { return blank(); }
int TTF_GlyphMetrics(TTF_Font *, Uint16, int *, int *, int *, int *, int *) { return -1; }
SDL_Surface *TTF_RenderGlyph_Solid(TTF_Font *, Uint16, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderGlyph_Shaded(TTF_Font *, Uint16, SDL_Color, SDL_Color) { return blank(); }
SDL_Surface *TTF_RenderGlyph_Blended(TTF_Font *, Uint16, SDL_Color) { return blank(); }
long TTF_FontFaces(const TTF_Font *) { return 1; }
int TTF_FontFaceIsFixedWidth(const TTF_Font *) { return 0; }
char *TTF_FontFaceFamilyName(const TTF_Font *) { static char n[] = "stub"; return n; }
char *TTF_FontFaceStyleName(const TTF_Font *) { static char n[] = "stub"; return n; }
int TTF_SizeText(TTF_Font *, const char *, int *w, int *h) { if (w) *w = 1; if (h) *h = 1; return 0; }
int TTF_SizeUTF8(TTF_Font *, const char *, int *w, int *h) { if (w) *w = 1; if (h) *h = 1; return 0; }
int TTF_SizeUNICODE(TTF_Font *, const Uint16 *, int *w, int *h) { if (w) *w = 1; if (h) *h = 1; return 0; }
int TTF_FontHeight(const TTF_Font *) { return 1; }
int TTF_FontAscent(const TTF_Font *) { return 1; }
int TTF_FontDescent(const TTF_Font *) { return 0; }
int TTF_FontLineSkip(const TTF_Font *) { return 1; }
int TTF_GetFontStyle(const TTF_Font *) { return 0; }
void TTF_SetFontStyle(TTF_Font *, int) {}

int Mix_OpenAudio(int, Uint16, int, int) { return -1; }
void Mix_CloseAudio(void) {}
int Mix_AllocateChannels(int n) { return n; }
int Mix_QuerySpec(int *, Uint16 *, int *) { return 0; }
Mix_Chunk *Mix_LoadWAV_RW(SDL_RWops *, int) { return 0; }
void Mix_FreeChunk(Mix_Chunk *) {}
int Mix_PlayChannelTimed(int, Mix_Chunk *, int, int) { return -1; }
int Mix_FadeInChannelTimed(int, Mix_Chunk *, int, int, int) { return -1; }
int Mix_FadeOutChannel(int, int) { return 0; }
int Mix_HaltChannel(int) { return 0; }
void Mix_Pause(int) {}
void Mix_Resume(int) {}
int Mix_Paused(int) { return 0; }
int Mix_Playing(int) { return 0; }
int Mix_Volume(int, int) { return 0; }
int Mix_VolumeChunk(Mix_Chunk *, int) { return 0; }
int Mix_ExpireChannel(int, int) { return 0; }
int SDL_NumJoysticks(void) { return 0; }
int SDL_JoystickEventState(int) { return 0; }
SDL_Joystick *SDL_JoystickOpen(int) { return 0; }
int uncompress(Bytef *, uLongf *, const Bytef *, uLong) { return -1; }
int compress2(Bytef *, uLongf *, const Bytef *, uLong, int) { return -1; }
uLong compressBound(uLong n) { return n + 64; }
}
