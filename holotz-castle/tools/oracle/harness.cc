// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Runs one level of the original game on a virtual clock. It does what
// HCApp::LoadWorld, HCApp::UpdatePlaying and HCApp::DrawPlaying do, with the
// keys read from a script, and prints one line of JSON per frame.
//
//   harness <res-dir> <story> <level> <input-file> [pictures-dir]
//
// The input file holds "frames actions" pairs (actions: the HCCA_ bit mask).

#define private public
#define protected public
#include <HCLevel.h>
#include <HCPreferences.h>
#include <HCEnemyRandom.h>
#include <JLib/Util/JApp.h>
#undef private
#undef protected
#include <stdio.h>
#include <stdlib.h>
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

class OracleApp : public JApp {
 public:
  OracleApp() : JApp("oracle", 640, 480, false, 16, SDL_SWSURFACE) {}
  bool Update() { return true; }
  bool Draw() { return true; }
};

// FNV-1a over the 16-bit pixels, as tools/compare.mjs does.
static unsigned hashScreen() {
  SDL_Surface *s = SDL_GetVideoSurface();
  unsigned h = 2166136261u;
  for (int y = 0; y < s->h; ++y) {
    const Uint16 *p = (const Uint16 *)((const char *)s->pixels + y * s->pitch);
    for (int x = 0; x < s->w; ++x) h = (h ^ p[x]) * 16777619u;
  }
  return h;
}

static void savePicture(const char *dir, int frame) {
  char name[1024];
  snprintf(name, sizeof(name), "%s/%05d.rgb565", dir, frame);
  FILE *f = fopen(name, "wb");
  SDL_Surface *s = SDL_GetVideoSurface();
  for (int y = 0; y < s->h; ++y) fwrite((const char *)s->pixels + y * s->pitch, 2, s->w, f);
  fclose(f);
}

static void printCharacter(HCCharacter &c) {
  printf("[%d,%.9g,%.9g,%.9g,%.9g,%d]", (int)c.state, c.pos.x, c.pos.y, c.v.x, c.v.y, (int)c.states[c.state].curFrame);
}

int main(int argc, char **argv) {
  if (argc < 5) { fprintf(stderr, "usage: harness res story level input [pictures]\n"); return 2; }
  FILE *input = fopen(argv[4], "r");
  if (!input) { perror(argv[4]); return 2; }
  const char *pictures = argc > 5 ? argv[5] : 0;
  if (chdir(argv[1])) { perror(argv[1]); return 2; }

  putenv((char *)"SDL_VIDEODRIVER=dummy");
  if (SDL_Init(SDL_INIT_VIDEO)) { fprintf(stderr, "%s\n", SDL_GetError()); return 1; }
  OracleApp app;
  app.screen = SDL_SetVideoMode(640, 480, 16, SDL_SWSURFACE);
  app.soundEnabled = true;
  static HCPreferences prefs;  // default difficulty: normal
  HCPreferences::instance = &prefs;
  prefs.difficulty = HCPREFERENCES_NORMAL;

  char path[256];
  snprintf(path, sizeof(path), "stories/%s/level%03d.hlv", argv[2], atoi(argv[3]));
  JRW file;
  HCLevel level;
  level.timerFont = new JFont;
  level.timerFont->Open("font/font.ttf", 19);
  if (!file.Create(path, "rb") || level.Load(file, path) != 0) { fprintf(stderr, "cannot load %s\n", path); return 1; }
  level.Pos((640 - level.Map().Width()) / 2, (480 - level.Map().Height()) / 2);
  level.Scripted(false);
  level.Start();

  int frame = 0, count, actions, result = 0;
  while (result == 0 && fscanf(input, "%d %d", &count, &actions) == 2) {
    for (int i = 0; i < count && result == 0; ++i) {
      ++frame;
      oracle_ticks += 40;
      if (level.LevelExit()->State() < HCEXITSTATE_SWALLOWING) level.ProcessInput((u32)actions);
      result = level.Update();
      SDL_FillRect(SDL_GetVideoSurface(), 0, 0);
      level.Draw();

      printf("{\"f\":%d,\"r\":%d,\"c\":", frame, result);
      printCharacter(*level.Character());
      printf(",\"e\":[");
      for (int e = 0; e < level.NumEnemies(); ++e) {
        if (e) printf(",");
        printCharacter(*level.Enemies()[e]);
      }
      printf("],\"o\":\"");
      for (int o = 0; o < level.numObjects; ++o) printf("%d", (int)level.objects[o]->State());
      printf("\",\"x\":%d,\"t\":%d,\"n\":%u,\"h\":\"%08x\",\"a\":[%s]}\n", (int)level.LevelExit()->State(), (int)level.levelTimer.TimeRemaining(),
             oracle_rand_calls, hashScreen(), oracleSounds());
      if (pictures) savePicture(pictures, frame);
    }
  }
  fclose(input);
  return 0;
}
