// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The libraries the oracle does without. SDL itself is the real 1.2; here are
// SDL_image (a TGA loader of our own, the only format the game data uses),
// SDL_ttf (a stand-in that draws patterned blocks, the same the comparison draws:
// glyphs cannot match a browser's, everything around them can), SDL_mixer (a silent mixer
// that keeps time and notes every change), the unused zlib calls,
// and a clock and a random generator that both sides of the comparison share.

#include <SDL.h>
#include <SDL_image.h>
#include <SDL_mixer.h>
#include <SDL_ttf.h>
#include <zlib.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>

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
// The "font" is its size. A line is half that wide per byte and that tall; its
// pixels are opaque, half covered or clear along diagonals.
TTF_Font *TTF_OpenFont(const char *, int size) { return (TTF_Font *)(long)size; }
TTF_Font *TTF_OpenFontIndex(const char *, int size, long) { return (TTF_Font *)(long)size; }
void TTF_CloseFont(TTF_Font *) {}
static SDL_Surface *textLine(TTF_Font *font, const char *text, SDL_Color fg, const SDL_Color *bg) {
  int size = (int)(long)font, width = (int)strlen(text) * (size / 2);
  if (width <= 0) return 0;
  SDL_Surface *s = bg ? SDL_CreateRGBSurface(SDL_SWSURFACE, width, size, 16, 0xf800, 0x07e0, 0x001f, 0)
                      : SDL_CreateRGBSurface(SDL_SWSURFACE, width, size, 32, 0x00ff0000, 0x0000ff00, 0x000000ff, 0xff000000);
  for (int y = 0; y < size; ++y) {
    char *row = (char *)s->pixels + y * s->pitch;
    for (int x = 0; x < width; ++x) {
      int k = (x + y) & 3;
      if (bg) {
        const SDL_Color &c = k < 2 ? fg : *bg;
        ((Uint16 *)row)[x] = (Uint16)(((c.r >> 3) << 11) | ((c.g >> 2) << 5) | (c.b >> 3));
      } else {
        Uint32 a = k == 0 ? 255 : k == 1 ? 128 : 0;
        ((Uint32 *)row)[x] = (a << 24) | (fg.r << 16) | (fg.g << 8) | fg.b;
      }
    }
  }
  return s;
}
SDL_Surface *TTF_RenderText_Blended(TTF_Font *f, const char *t, SDL_Color c) { return textLine(f, t, c, 0); }
SDL_Surface *TTF_RenderText_Solid(TTF_Font *f, const char *t, SDL_Color c) { return textLine(f, t, c, 0); }
SDL_Surface *TTF_RenderText_Shaded(TTF_Font *f, const char *t, SDL_Color c, SDL_Color b) { return textLine(f, t, c, &b); }
SDL_Surface *TTF_RenderUTF8_Blended(TTF_Font *f, const char *t, SDL_Color c) { return textLine(f, t, c, 0); }
SDL_Surface *TTF_RenderUTF8_Solid(TTF_Font *f, const char *t, SDL_Color c) { return textLine(f, t, c, 0); }
SDL_Surface *TTF_RenderUTF8_Shaded(TTF_Font *f, const char *t, SDL_Color c, SDL_Color b) { return textLine(f, t, c, &b); }
static SDL_Surface *blank(void) { return SDL_CreateRGBSurface(SDL_SWSURFACE, 1, 1, 16, 0xf800, 0x07e0, 0x001f, 0); }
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
int TTF_FontHeight(const TTF_Font *f) { return (int)(long)f; }
int TTF_FontAscent(const TTF_Font *) { return 1; }
int TTF_FontDescent(const TTF_Font *) { return 0; }
int TTF_FontLineSkip(const TTF_Font *f) { return (int)(long)f + 3; }
int TTF_GetFontStyle(const TTF_Font *) { return 0; }
void TTF_SetFontStyle(TTF_Font *, int) {}

// A mixer as SDL_mixer 1.2 behaves, without sound: a channel plays for as long
// as its file lasts, on the virtual clock. Each change is noted for the harness.
static struct Channel { Mix_Chunk *chunk; bool playing; Uint32 start, fadeStart; int loops, fading, fadeMs; } channels[16];
static std::string events;
extern "C" const char *oracleSounds() {
  static std::string out;
  out = events;
  events.clear();
  return out.c_str();
}
static void note(const char *verb, const Mix_Chunk *chunk, int a, int b, int count) {
  char line[128], numbers[32] = "";
  if (count == 1) snprintf(numbers, sizeof(numbers), " %d", a);
  if (count == 2) snprintf(numbers, sizeof(numbers), " %d %d", a, b);
  snprintf(line, sizeof(line), "%s\"%s %s%s\"", events.empty() ? "" : ",", verb, (const char *)chunk->abuf, numbers);
  events += line;
}
static bool playing(int c) {
  Channel &ch = channels[c];
  if (!ch.playing) return false;
  unsigned long long elapsed = oracle_ticks - ch.start;
  // alen holds the length in sample frames at 22050 Hz.
  if (ch.loops >= 0 && elapsed * 22050 >= (unsigned long long)ch.chunk->alen * (ch.loops + 1) * 1000) ch.playing = false;
  if (ch.fading && oracle_ticks - ch.fadeStart >= (Uint32)ch.fadeMs) {
    if (ch.fading == MIX_FADING_OUT) ch.playing = false;
    ch.fading = 0;
  }
  if (!ch.playing) ch.fading = 0;
  return ch.playing;
}
static void halt(int c) {
  if (!playing(c)) return;
  note("stop", channels[c].chunk, 0, 0, 0);
  channels[c].playing = false;
  channels[c].fading = 0;
}
int Mix_OpenAudio(int, Uint16, int, int) { return 0; }
void Mix_CloseAudio(void) {}
int Mix_AllocateChannels(int n) { return n; }
int Mix_QuerySpec(int *, Uint16 *, int *) { return 0; }
const SDL_version *Mix_Linked_Version(void) { static SDL_version v = {1, 2, 12}; return &v; }
Mix_Chunk *Oracle_LoadWAV(const char *file) {
  SDL_AudioSpec spec;
  Uint8 *buffer;
  Uint32 length;
  if (!SDL_LoadWAV(file, &spec, &buffer, &length)) return 0;
  SDL_FreeWAV(buffer);
  Mix_Chunk *chunk = new Mix_Chunk();
  chunk->alen = length / (2 * spec.channels);
  // The sample data is not needed: the buffer holds the name, without ".wav".
  const char *name = strrchr(file, '/');
  name = name ? name + 1 : file;
  chunk->abuf = (Uint8 *)strndup(name, strcspn(name, "."));
  return chunk;
}
void Mix_FreeChunk(Mix_Chunk *chunk) {
  if (!chunk) return;
  for (int c = 0; c < 16; ++c)
    if (channels[c].chunk == chunk) {
      halt(c);
      channels[c].chunk = 0;
    }
  delete chunk;
}
int Mix_FadeInChannelTimed(int c, Mix_Chunk *chunk, int loops, int ms, int) {
  if (!chunk) return -1;
  if (c < 0)
    for (c = 0; c < 16 && playing(c); ++c) {}
  if (c >= 16) return -1;
  halt(c);
  Channel &ch = channels[c];
  ch.chunk = chunk;
  ch.playing = true;
  ch.start = ch.fadeStart = oracle_ticks;
  ch.loops = loops;
  ch.fading = ms ? MIX_FADING_IN : 0;
  ch.fadeMs = ms;
  note("play", chunk, loops, ms, 2);
  return c;
}
int Mix_PlayChannelTimed(int c, Mix_Chunk *chunk, int loops, int ticks) { return Mix_FadeInChannelTimed(c, chunk, loops, 0, ticks); }
int Mix_FadeOutChannel(int c, int ms) {
  for (int i = 0; i < 16; ++i)
    if ((c < 0 || c == i) && playing(i) && channels[i].fading != MIX_FADING_OUT) {
      channels[i].fading = MIX_FADING_OUT;
      channels[i].fadeStart = oracle_ticks;
      channels[i].fadeMs = ms;
      note("fade", channels[i].chunk, ms, 0, 1);
    }
  return 0;
}
int Mix_HaltChannel(int c) {
  for (int i = 0; i < 16; ++i)
    if (c < 0 || c == i) halt(i);
  return 0;
}
void Mix_Pause(int) {}
void Mix_Resume(int) {}
int Mix_Paused(int) { return 0; }
int Mix_Playing(int c) { return c >= 0 && c < 16 && playing(c); }
int Mix_Fading(int c) { return c >= 0 && c < 16 && playing(c) ? channels[c].fading : 0; }
Mix_Chunk *Mix_GetChunk(int c) { return c >= 0 && c < 16 ? channels[c].chunk : 0; }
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

// The C library's single precision functions do not round alike everywhere
// (the rope swings with them). The port rounds the double result, so here too.
extern "C" float __wrap_asinf(float x) { return (float)asin((double)x); }
extern "C" float __wrap_cosf(float x) { return (float)cos((double)x); }

// The application asks for every subsystem; only the picture is wanted here.
extern "C" int __real_SDL_Init(Uint32);
extern "C" int __wrap_SDL_Init(Uint32) { return __real_SDL_Init(SDL_INIT_VIDEO); }
