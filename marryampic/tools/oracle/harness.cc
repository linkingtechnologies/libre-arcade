// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs the original marryampic2.cpp and SFont.c, compiled unchanged, on a virtual clock with scripted input.
// The pixels are made by the real SDL 1.2 on its "dummy" video driver. Replaced here: the clock and the event
// queue (--wrap), SDL_image (stubs/SDL_image.h reads decoded .rgba files) and sound output (the Mix_ calls
// only report which file was played).
//
// Script (argv[1]), one directive per line, times in virtual milliseconds:
//   T move X Y | T down X Y BUTTON | T key SYM UNICODE | T quit | end T
// Output: "T U hash" for every screen update, "T P file" for every sound played.

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>
#include <deque>
#include <string>
#include <SDL.h>
#include <SDL_mixer.h>

struct Ev { uint32_t t; char kind; int a, b, c; };
static std::deque<Ev> script;
static uint32_t now = 0, endTime = 0, timerNext = 0, timerInterval = 0;
static SDL_TimerCallback timerCb = NULL;
static int mouseX = 0, mouseY = 0;
static SDL_Surface *screen = NULL;
static const char *dumpPath = NULL;
static long dumpAt = -1, updates = 0;

static void finish() { printf("%u END\n", now); fflush(stdout); _exit(0); }

static void advance(uint32_t to) {
  while (timerCb && timerNext <= to) {
    now = timerNext;
    timerNext += timerInterval;
    timerCb(timerInterval);
  }
  now = to;
  if (now > endTime) finish();
}

static bool take(SDL_Event *e) {
  if (script.empty() || script.front().t > now) return false;
  Ev v = script.front();
  script.pop_front();
  memset(e, 0, sizeof *e);
  if (v.kind == 'm') { e->type = SDL_MOUSEMOTION; mouseX = v.a; mouseY = v.b; }
  else if (v.kind == 'd') { e->type = SDL_MOUSEBUTTONDOWN; e->button.button = v.c; e->button.x = v.a; e->button.y = v.b; mouseX = v.a; mouseY = v.b; }
  else if (v.kind == 'k') { e->type = SDL_KEYDOWN; e->key.keysym.sym = (SDLKey)v.a; e->key.keysym.unicode = v.b; }
  else e->type = SDL_QUIT;
  return true;
}

extern "C" {
Uint32 __wrap_SDL_GetTicks(void) { return now; }
void __wrap_SDL_Delay(Uint32 ms) { advance(now + ms); }
int __wrap_SDL_PollEvent(SDL_Event *e) { return take(e) ? 1 : 0; }
int __wrap_SDL_WaitEvent(SDL_Event *e) {
  for (;;) {
    if (take(e)) return 1;
    uint32_t next = script.empty() ? endTime + 1 : script.front().t;
    if (timerCb && timerNext < next) next = timerNext;
    advance(next);
  }
}
int __wrap_SDL_SetTimer(Uint32 interval, SDL_TimerCallback cb) {
  timerCb = interval ? cb : NULL;
  timerInterval = interval;
  timerNext = now + interval;
  return 0;
}
Uint8 __wrap_SDL_GetMouseState(int *x, int *y) { if (x) *x = mouseX; if (y) *y = mouseY; return 0; }
SDL_Surface *__real_SDL_SetVideoMode(int, int, int, Uint32);
SDL_Surface *__wrap_SDL_SetVideoMode(int w, int h, int bpp, Uint32 flags) {
  screen = __real_SDL_SetVideoMode(w, h, bpp, flags & ~SDL_FULLSCREEN);
  return screen;
}

static void snapshot() {
  uint64_t h = 0xcbf29ce484222325ULL;
  for (int y = 0; y < screen->h; y++) {
    const Uint8 *row = (const Uint8 *)screen->pixels + y * screen->pitch;
    for (int x = 0; x < screen->w; x++) {
      Uint8 rgb[3];
      Uint32 p = row[x * 3] | (row[x * 3 + 1] << 8) | (row[x * 3 + 2] << 16);
      SDL_GetRGB(p, screen->format, &rgb[0], &rgb[1], &rgb[2]);
      for (int i = 0; i < 3; i++) h = (h ^ rgb[i]) * 1099511628211ULL;
    }
  }
  printf("%u U %016llx\n", now, (unsigned long long)h);
  if (updates++ == dumpAt) {
    FILE *f = fopen(dumpPath, "wb");
    for (int y = 0; y < screen->h; y++)
      for (int x = 0; x < screen->w; x++) {
        const Uint8 *s = (const Uint8 *)screen->pixels + y * screen->pitch + x * 3;
        Uint8 rgb[3];
        SDL_GetRGB(s[0] | (s[1] << 8) | (s[2] << 16), screen->format, &rgb[0], &rgb[1], &rgb[2]);
        fwrite(rgb, 1, 3, f);
      }
    fclose(f);
  }
}
void __wrap_SDL_UpdateRects(SDL_Surface *, int, SDL_Rect *) { snapshot(); }
void __wrap_SDL_UpdateRect(SDL_Surface *, Sint32, Sint32, Uint32, Uint32) { snapshot(); }

SDL_Surface *IMG_Load(const char *file) {
  std::string path = std::string(file) + ".rgba";
  FILE *f = fopen(path.c_str(), "rb");
  if (!f) return NULL;
  uint32_t head[3];  // width, height, has alpha
  if (fread(head, 4, 3, f) != 3) { fclose(f); return NULL; }
  SDL_Surface *s = SDL_CreateRGBSurface(SDL_SWSURFACE, head[0], head[1], 32, 0xff, 0xff00, 0xff0000, head[2] ? 0xff000000u : 0);
  for (uint32_t y = 0; y < head[1]; y++)
    if (fread((Uint8 *)s->pixels + y * s->pitch, 4, head[0], f) != head[0]) break;
  fclose(f);
  return s;
}

static Mix_Chunk chunk;
static std::string chunkName;
Mix_Chunk *My_LoadWAV_RW(SDL_RWops *src, int freesrc) {
  if (!src) return NULL;
  if (freesrc) SDL_RWclose(src);
  return &chunk;
}
SDL_RWops *__real_SDL_RWFromFile(const char *, const char *);
SDL_RWops *__wrap_SDL_RWFromFile(const char *file, const char *mode) {
  SDL_RWops *r = __real_SDL_RWFromFile(file, mode);
  if (r) chunkName = file;
  return r;
}
int Mix_OpenAudio(int, Uint16, int, int) { return 0; }
void Mix_CloseAudio(void) {}
void Mix_FreeChunk(Mix_Chunk *) {}
int Mix_HaltChannel(int) { return 0; }
int Mix_PlayChannelTimed(int, Mix_Chunk *, int, int) { printf("%u P %s\n", now, chunkName.c_str()); return 0; }
}

int original_main(int argc, char **argv);

int main(int argc, char **argv) {
  if (argc < 2) return 2;
  FILE *f = fopen(argv[1], "r");
  if (!f) return 2;
  char line[200], kind[16];
  while (fgets(line, sizeof line, f)) {
    Ev v = {0, 0, 0, 0, 0};
    unsigned t;
    if (sscanf(line, "end %u", &t) == 1) { endTime = t; continue; }
    if (sscanf(line, "%u %15s %d %d %d", &t, kind, &v.a, &v.b, &v.c) < 2) continue;
    v.t = t;
    v.kind = kind[0] == 'd' ? 'd' : kind[0];
    script.push_back(v);
  }
  fclose(f);
  if (argc > 3) { dumpAt = atol(argv[2]); dumpPath = argv[3]; }
  setenv("SDL_VIDEODRIVER", "dummy", 1);
  setenv("SDL_AUDIODRIVER", "dummy", 1);
  char *args[] = { argv[0], NULL };
  return original_main(1, args);
}
