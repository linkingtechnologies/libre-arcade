// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drives the unchanged game from a script and records what it does, by wrapping a few library calls at link time.
//
// TOYCARS_SCRIPT: lines "tick action [argument]". A tick is one picture shown, or one round of a screen that only waits.
//   down KEY | up KEY   a key event
//                       (a tick written rN counts pictures of the race instead: its first picture is r1)
//   dt MICROSECONDS     how long every picture from now on takes on the virtual clock
//   shot NAME           save the picture on the screen as NAME.ppm
//   quit
// TOYCARS_TRACE: file that receives one line per picture drawn while a race exists, and the keys handed to the race.
// TOYCARS_MATH:  file that receives every distinct sin, cos, atan, atan2 and exp the game asked for, with the result.
// TOYCARS_SOUND: file that receives the sound calls (through fmod/fmod.hpp), with a line after each race picture.

#include <GL/gl.h>
#include <SDL.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/time.h>
#include <time.h>
#include <deque>
#include <list>
#include <set>
#include <string>
#include <vector>

#define private public
#define protected public
#include "CarGame.h"
#include "HotPotatoGame.h"
#include "KnockOutGame.h"
#include "Player.h"
#include "PlayerBomb.h"
#include "ToyCar.h"
#include "Tileset.h"
#undef private
#undef protected

extern CarGame *gGameP;
extern int gGameModeValue();

// ---- the virtual clock: main.cpp is compiled with gettimeofday renamed to this -------------------------------------

static long long clock_us = 0, frame_us = 16667;

extern "C" int toycars_gettimeofday(struct timeval *t, void *) {
  t->tv_sec = 1133730000l + clock_us / 1000000;
  t->tv_usec = clock_us % 1000000;
  return 0;
}

extern "C" time_t __wrap_time(time_t *out) {
  if (out) *out = 0;
  return 0;
}
extern "C" clock_t __wrap_clock(void) { return 0; }

// ---- the mathematical library -------------------------------------------------------------------------------------

struct MathCall {
  unsigned long long fn, a, b;
  bool operator<(const MathCall &o) const { return fn != o.fn ? fn < o.fn : a != o.a ? a < o.a : b < o.b; }
};
static std::set<MathCall> *math_seen = NULL;
static std::vector<double> math_out;

static void note(int fn, double a, double b, double result) {
  if (!getenv("TOYCARS_MATH")) return;
  if (!math_seen) math_seen = new std::set<MathCall>;
  MathCall c;
  c.fn = fn;
  memcpy(&c.a, &a, 8);
  memcpy(&c.b, &b, 8);
  if (math_seen->insert(c).second) {
    math_out.push_back(fn);
    math_out.push_back(a);
    math_out.push_back(b);
    math_out.push_back(result);
  }
}

extern "C" {
double __real_sin(double);
double __real_cos(double);
double __real_atan(double);
double __real_atan2(double, double);
double __real_exp(double);
double __wrap_sin(double a) { double r = __real_sin(a); note(0, a, 0, r); return r; }
double __wrap_cos(double a) { double r = __real_cos(a); note(1, a, 0, r); return r; }
double __wrap_atan(double a) { double r = __real_atan(a); note(2, a, 0, r); return r; }
double __wrap_atan2(double a, double b) { double r = __real_atan2(a, b); note(3, a, b, r); return r; }
double __wrap_exp(double a) { double r = __real_exp(a); note(4, a, 0, r); return r; }
void __wrap_sincos(double a, double *s, double *c) { *s = __wrap_sin(a); *c = __wrap_cos(a); }
}

// ---- the script ----------------------------------------------------------------------------------------------------

struct Step {
  long tick;
  std::string action, argument;
};
static std::vector<Step> steps, race_steps;
static size_t next_race_step = 0;
static long race_frame = 0;
static std::deque<SDL_Event> queued;
static std::vector<std::string> shots;
static size_t next_step = 0;
static long tick = 0;
static Uint8 keys[SDLK_LAST];
static FILE *trace = NULL;
FILE *toycars_sound = NULL;

static void finish(int status) {
  if (getenv("TOYCARS_MATH")) {
    FILE *f = fopen(getenv("TOYCARS_MATH"), "wb");
    if (!math_out.empty()) fwrite(math_out.data(), 8, math_out.size(), f);
    fclose(f);
  }
  if (trace) fclose(trace);
  if (toycars_sound) fclose(toycars_sound);
  fflush(stdout);
  _Exit(status);
}

static void load() {
  static bool done = false;
  if (done) return;
  done = true;
  FILE *f = fopen(getenv("TOYCARS_SCRIPT"), "r");
  if (!f) {
    fprintf(stderr, "hook: no script\n");
    _Exit(2);
  }
  char when[32], action[32], argument[256], line[320];
  while (fgets(line, sizeof line, f)) {
    argument[0] = 0;
    if (sscanf(line, "%31s %31s %255s", when, action, argument) >= 2) {
      bool race = when[0] == 'r';
      Step s = {atol(when + race), action, argument};
      (race ? race_steps : steps).push_back(s);
    }
  }
  fclose(f);
  if (getenv("TOYCARS_TRACE")) trace = fopen(getenv("TOYCARS_TRACE"), "w");
  if (getenv("TOYCARS_SOUND")) toycars_sound = fopen(getenv("TOYCARS_SOUND"), "w");
}

static int key_of(const std::string &name) {
  if (name == "up") return SDLK_UP;
  if (name == "down") return SDLK_DOWN;
  if (name == "left") return SDLK_LEFT;
  if (name == "right") return SDLK_RIGHT;
  if (name == "return") return SDLK_RETURN;
  if (name == "escape") return SDLK_ESCAPE;
  if (name.size() == 3 && name.substr(0, 2) == "kp") return SDLK_KP0 + (name[2] - '0');
  return name.size() == 1 ? name[0] : 0;
}

static void apply(const Step &s) {
  if (s.action == "quit") {
    printf("hook: quit at tick %ld, race picture %ld\n", tick, race_frame);
    finish(0);
  }
  if (s.action == "dt") {
    frame_us = atoll(s.argument.c_str());
    return;
  }
  if (s.action == "shot") {
    shots.push_back(s.argument);
    return;
  }
  SDL_Event e;
  memset(&e, 0, sizeof e);
  bool press = s.action == "down";
  e.type = press ? SDL_KEYDOWN : SDL_KEYUP;
  e.key.state = press ? SDL_PRESSED : SDL_RELEASED;
  e.key.keysym.sym = (SDLKey)key_of(s.argument);
  keys[e.key.keysym.sym] = press;
  queued.push_back(e);
}

static void advance() {
  load();
  tick++;
  if (tick > 200000) finish(3);
  while (next_step < steps.size() && steps[next_step].tick <= tick) apply(steps[next_step++]);
}

// Steps of the race, split so that a shot shows picture N and a key is read before picture N + 1.
static void race(bool pictures) {
  for (size_t i = next_race_step; i < race_steps.size() && race_steps[i].tick <= race_frame; i++)
    if (pictures == (race_steps[i].action == "shot")) apply(race_steps[i]);
  if (!pictures)
    while (next_race_step < race_steps.size() && race_steps[next_race_step].tick <= race_frame) next_race_step++;
}

// ---- the record of a race ------------------------------------------------------------------------------------------

static void num(double v) {
  if (v != v) fputs("\"nan\"", trace);
  else if (v > 1.7e308) fputs("\"inf\"", trace);
  else if (v < -1.7e308) fputs("\"-inf\"", trace);
  else if (v == 0 && signbit(v)) fputs("-0.0", trace);
  else fprintf(trace, "%.17g", v);
}

static void list_of(const double *v, int n) {
  fputc('[', trace);
  for (int i = 0; i < n; i++) {
    if (i) fputc(',', trace);
    num(v[i]);
  }
  fputc(']', trace);
}

static void record_player(CarGame *g, Player *p) {
  ToyCar &c = p->car;
  bool in_game = false;
  for (std::list<Player *>::iterator i = g->playersInGame.begin(); i != g->playersInGame.end(); i++)
    if (*i == p) in_game = true;
  double body[] = {c.mLocation_wc.x,     c.mLocation_wc.y,     c.mOrientation_wc, c.mVelocity_wc.x, c.mVelocity_wc.y,
                   c.mAngularVelocity,   c.mAcceleration_wc.x, c.mAcceleration_wc.y,
                   c.mAngularAcceleration, c.mNorm.x,          c.mNorm.y,         c.mVelocity.x,    c.mVelocity.y,
                   c.mRPM,               c.mSteerWheelAngle,   c.mThrottle,       c.mBrake};
  fputs("{\"body\":", trace);
  list_of(body, 17);
  Wheel *w[] = {&c.mWheel_FL, &c.mWheel_FR, &c.mWheel_BL, &c.mWheel_BR};
  fputs(",\"wheels\":[", trace);
  for (int i = 0; i < 4; i++) {
    double v[] = {w[i]->mAngularVelocity, w[i]->mAngularAcceleration, w[i]->mSurfaceFactor,
                  w[i]->mVelocity.x,      w[i]->mVelocity.y,          w[i]->mLongtitudinalSlipVelocity};
    if (i) fputc(',', trace);
    list_of(v, 6);
  }
  ScRect b = c.getBounds();
  double bounds[] = {b.left, b.bottom, b.right, b.top};
  fputs("],\"bounds\":", trace);
  list_of(bounds, 4);
  fprintf(trace, ",\"frame\":%d,\"wheelFrames\":[%d,%d]", c.curFrame, c.leftWheelSprite->curFrame,
          c.rightWheelSprite->curFrame);
  double lap[] = {(double)p->laps, (double)p->lapFlag, (double)p->revolutions, p->bestLapTime, p->courseTime, p->curLap};
  fputs(",\"lap\":", trace);
  list_of(lap, 6);
  double path[] = {(double)p->pathIndex, p->pathSegmentDistance, p->pathClosestPoint.x, p->pathClosestPoint.y};
  fputs(",\"path\":", trace);
  list_of(path, 4);
  double sign[] = {p->signFade, p->nearestPathPos, (double)p->rightWay,
                   p->lastRoadSignInterval ? (double)p->lastRoadSignInterval->type : -1};
  fputs(",\"sign\":", trace);
  list_of(sign, 4);
  fprintf(trace, ",\"visible\":%d,\"inGame\":%d}", c.visible, in_game);
}

static void record() {
  if (!trace || !gGameP) return;
  CarGame *g = gGameP;
  fprintf(trace, "{\"us\":%lld,\"time\":", clock_us);
  num(g->runningTime);
  fputs(",\"players\":[", trace);
  for (int i = 0; i < g->numPlayers; i++) {
    if (i) fputc(',', trace);
    record_player(g, g->players[i]);
  }
  fputs("],\"order\":[", trace);
  for (std::list<Player *>::iterator i = g->playersInGame.begin(); i != g->playersInGame.end(); i++)
    fprintf(trace, "%s%d", i == g->playersInGame.begin() ? "" : ",", (*i)->playerNumber);
  fputs("],\"views\":[", trace);
  for (std::list<ViewFollow>::iterator i = g->views.begin(); i != g->views.end(); i++) {
    ScView *view = i->view;
    double v[] = {view->view.left, view->view.bottom, view->view.right, view->view.top, view->rotation, view->zoom};
    if (i != g->views.begin()) fputc(',', trace);
    list_of(v, 6);
  }
  ScParticles *particles = g->particles;
  double sums[4] = {0, 0, 0, 0};
  for (long i = 0; i < particles->maxParticles; i++) {
    const Particle &q = particles->particleArray[i];
    if (q.life > 0) {
      sums[0] += q.loc_x;
      sums[1] += q.loc_y;
      sums[2] += q.speed;
      sums[3] += q.colour[0];
    }
  }
  fprintf(trace, "],\"particles\":[%ld,", particles->numberOfParticlesActive);
  num(sums[0]);
  fputc(',', trace);
  num(sums[1]);
  fputc(',', trace);
  num(sums[2]);
  fputc(',', trace);
  num(sums[3]);
  fputc(']', trace);
  KnockOutGame *knock = dynamic_cast<KnockOutGame *>(g);
  if (knock) {
    fputs(",\"scores\":[", trace);
    for (int i = 0; i < g->numPlayers; i++) fprintf(trace, "%s%d", i ? "," : "", knock->scores[i]);
    fputc(']', trace);
  }
  HotPotatoGame *potato = dynamic_cast<HotPotatoGame *>(g);
  if (potato) {
    fprintf(trace, ",\"bomb\":{\"holder\":%d", potato->playerWithBomb->playerNumber);
    for (ScAnimation::iterator i = g->animation.begin(); i != g->animation.end(); i++) {
      PlayerBomb *bomb = dynamic_cast<PlayerBomb *>(*i);
      if (bomb) {
        double v[] = {bomb->fuse, (double)bomb->curFrame, bomb->getBounds().left, bomb->getBounds().bottom};
        fputs(",\"state\":", trace);
        list_of(v, 4);
      }
    }
    fputc('}', trace);
  }
  fputs("}\n", trace);
}

// ---- the wrapped calls ---------------------------------------------------------------------------------------------

static std::vector<unsigned char> picture;
static int picture_w = 0, picture_h = 0;

static void save_shots() {
  for (size_t n = 0; n < shots.size(); n++) {
    std::string file = shots[n] + ".ppm";
    const char *dir = getenv("TOYCARS_OUT");
    if (dir) file = std::string(dir) + "/" + file;
    FILE *f = fopen(file.c_str(), "wb");
    fprintf(f, "P6\n%d %d\n255\n", picture_w, picture_h);
    for (int y = picture_h - 1; y >= 0; y--) fwrite(&picture[y * picture_w * 3], 1, picture_w * 3, f);
    fclose(f);
    printf("hook: %s at tick %ld\n", shots[n].c_str(), tick);
    if (trace) fprintf(trace, "{\"shot\":\"%s\"}\n", shots[n].c_str());
  }
  shots.clear();
}

static int idle_polls = 0;  // empty polls since the last picture: a second one means a screen that only waits

extern "C" {
void __real_SDL_GL_SwapBuffers(void);
int __real_SDL_PollEvent(SDL_Event *);

void __wrap_SDL_GL_SwapBuffers(void) {
  load();
  idle_polls = 0;
  SDL_Surface *screen = SDL_GetVideoSurface();
  picture_w = screen->w;
  picture_h = screen->h;
  picture.resize(picture_w * picture_h * 3);
  glPixelStorei(GL_PACK_ALIGNMENT, 1);
  glReadBuffer(GL_BACK);
  glReadPixels(0, 0, picture_w, picture_h, GL_RGB, GL_UNSIGNED_BYTE, picture.data());
  if (gGameP) {
    race_frame++;
    race(true);
  }
  record();
  if (toycars_sound && gGameP) fputs("[\"picture\"]\n", toycars_sound);
  save_shots();
  __real_SDL_GL_SwapBuffers();
  if (gGameP) race(false);
  clock_us += frame_us;
  advance();
}

static bool take(SDL_Event *event) {
  SDL_Event ignored;
  while (__real_SDL_PollEvent(&ignored)) {}  // the window's own events play no part
  if (queued.empty()) return false;
  if (event) {
    *event = queued.front();
    queued.pop_front();
    if (trace && gGameP)
      fprintf(trace, "{\"key\":%d,\"down\":%d}\n", (int)event->key.keysym.sym, event->type == SDL_KEYDOWN);
  }
  return true;
}

int __wrap_SDL_PollEvent(SDL_Event *event) {
  load();
  if (take(event)) return 1;
  if (++idle_polls >= 2) {
    save_shots();
    advance();
    SDL_Delay(1);
  }
  return 0;
}

int __wrap_SDL_WaitEvent(SDL_Event *event) {
  for (;;) {
    if (take(event)) return 1;
    save_shots();
    advance();
    SDL_Delay(1);
  }
}

Uint8 *__wrap_SDL_GetKeyState(int *count) {
  if (count) *count = SDLK_LAST;
  return keys;
}
}
