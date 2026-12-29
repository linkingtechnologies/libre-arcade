// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Runs the whole original application on a virtual clock and prints one line of
// JSON per frame.
//
//   appharness <res-dir> <input-file> [pictures-dir frame]
//
// HOME must be an empty folder: preferences and saved games go there. The input
// holds one command a line: "h mask" (keys held: HCCA_ bits), "k name" (a key
// let go: the next frame sees it), "n count" (run that many frames).

#define private public
#define protected public
#define main holotz_main
#include <HolotzCastle.cpp>
#undef main
#undef private
#undef protected
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <new>

// The chaser enemy reads counters and a path it never initialises, and can read
// past the end of that path. Zeroed, padded memory makes a run repeatable, and
// is what the port assumes.
void *operator new(size_t n) throw(std::bad_alloc) { return calloc(1, n + 4096); }
void *operator new[](size_t n) throw(std::bad_alloc) { return calloc(1, n + 4096); }
void operator delete(void *p) throw() { free(p); }
void operator delete[](void *p) throw() { free(p); }

#include <string>
extern "C" const char *oracleSounds();
extern Uint32 oracle_ticks;
extern unsigned oracle_rand_calls;

static unsigned hashScreen() {
  SDL_Surface *s = SDL_GetVideoSurface();
  unsigned h = 2166136261u;
  for (int y = 0; y < s->h; ++y) {
    const Uint16 *p = (const Uint16 *)((const char *)s->pixels + y * s->pitch);
    for (int x = 0; x < s->w; ++x) h = (h ^ p[x]) * 16777619u;
  }
  return h;
}

static SDLKey keyNamed(const char *name) {
  static const struct { const char *name; SDLKey key; } keys[] = {
    {"ArrowUp", SDLK_UP}, {"ArrowDown", SDLK_DOWN}, {"ArrowLeft", SDLK_LEFT}, {"ArrowRight", SDLK_RIGHT},
    {"Space", SDLK_SPACE}, {"Enter", SDLK_RETURN}, {"Escape", SDLK_ESCAPE}, {"KeyP", SDLK_p}, {"F1", SDLK_F1}, {"Tab", SDLK_TAB}};
  for (unsigned i = 0; i < sizeof(keys) / sizeof(*keys); ++i)
    if (!strcmp(name, keys[i].name)) return keys[i].key;
  fprintf(stderr, "no such key: %s\n", name);
  exit(2);
}

int main(int argc, char **argv) {
  // appharness --wav file...: what SDL reads from each file, for the decoder's test.
  if (argc > 1 && !strcmp(argv[1], "--wav")) {
    for (int i = 2; i < argc; ++i) {
      SDL_AudioSpec spec;
      Uint8 *buffer;
      Uint32 length;
      if (!SDL_LoadWAV(argv[i], &spec, &buffer, &length)) return 1;
      unsigned h = 2166136261u;
      for (Uint32 k = 0; k < length; ++k) h = (h ^ buffer[k]) * 16777619u;
      printf("%s %d %d %u %08x\n", strrchr(argv[i], '/') + 1, spec.freq, spec.channels, length, h);
      SDL_FreeWAV(buffer);
    }
    return 0;
  }
  if (argc < 3) { fprintf(stderr, "usage: appharness res input [pictures]\n"); return 2; }
  FILE *input = fopen(argv[2], "r");
  if (!input) { perror(argv[2]); return 2; }
  const char *pictures = argc > 4 ? argv[3] : 0;
  int wanted = pictures ? atoi(argv[4]) : 0;
  if (chdir(argv[1])) { perror(argv[1]); return 2; }
  putenv((char *)"SDL_VIDEODRIVER=dummy");

  static HCApp app;
  if (!app.Init(1, argv)) return 1;

  // What the port's menu needs to show the same entries.
  printf("{\"video\":[");
  for (int i = 0; i < app.preferences.NumVideoModes(); ++i)
    printf("%s\"%dx%d\"", i ? "," : "", app.preferences.VideoModes()[i].w, app.preferences.VideoModes()[i].h);
  printf("],\"stories\":[");
  for (int i = 0; i < app.playlist.Size(); ++i) printf("%s\"%s\"", i ? "," : "", app.playlist[i]);
  printf("]}\n");

  char command[16], argument[64];
  int frame = 0;
  while (fscanf(input, "%15s %63s", command, argument) == 2) {
    if (command[0] == 'h') {
      int count, mask = atoi(argument);
      Uint8 *keys = SDL_GetKeyState(&count);
      keys[SDLK_UP] = !!(mask & 1);
      keys[SDLK_DOWN] = !!(mask & 2);
      keys[SDLK_LEFT] = !!(mask & 4);
      keys[SDLK_RIGHT] = !!(mask & 8);
      keys[SDLK_SPACE] = !!(mask & 16);
    } else if (command[0] == 'k') {
      SDL_Event e;
      memset(&e, 0, sizeof(e));
      e.type = SDL_KEYUP;
      e.key.state = SDL_RELEASED;
      e.key.keysym.sym = keyNamed(argument);
      SDL_PushEvent(&e);
    } else {
      for (int i = atoi(argument); i > 0; --i) {
        oracle_ticks += 40;
        app.Update();
        app.Draw();
        ++frame;
        printf("{\"f\":%d,\"s\":%d,\"w\":%d,\"l\":%d,\"n\":%u,\"h\":\"%08x\",\"a\":[%s]}\n", frame, (int)app.state,
               app.playlist.curStory, app.levelNumber, oracle_rand_calls, hashScreen(), oracleSounds());
        if (frame == wanted) {
          char name[1024];
          snprintf(name, sizeof(name), "%s/%05d.rgb565", pictures, frame);
          FILE *f = fopen(name, "wb");
          SDL_Surface *s = SDL_GetVideoSurface();
          for (int y = 0; y < s->h; ++y) fwrite((const char *)s->pixels + y * s->pitch, 2, s->w, f);
          fclose(f);
        }
      }
    }
  }
  fclose(input);
  return 0;
}
