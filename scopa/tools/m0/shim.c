/* LD_PRELOAD shim: drives sfrotz under SDL's dummy video driver from a script
 * and saves the frame as PPM. No window is opened. */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

typedef union { uint32_t type; uint8_t pad[56];
  struct { uint32_t type, ts, win, which; uint8_t button, state, clicks, p; int32_t x, y; } b;
  struct { uint32_t type, ts, win; uint8_t state, repeat, p2, p3; int32_t scancode, sym; uint16_t mod; } k;
} Ev;

static uint32_t *fb; static int fw, fh;

int SDL_UpdateTexture(void *t, const void *r, const void *pix, int pitch) {
  static int (*real)(void *, const void *, const void *, int);
  if (!real) real = dlsym(RTLD_NEXT, "SDL_UpdateTexture");
  if (!r) {
    int w = pitch / 4, h = 480;
    const char *e = getenv("SHIM_H"); if (e) h = atoi(e);
    if (w != fw || h != fh) { fw = w; fh = h; fb = realloc(fb, (size_t)w * h * 4); }
    memcpy(fb, pix, (size_t)w * h * 4);
  }
  return real(t, r, pix, pitch);
}

static void shot(const char *name) {
  FILE *f = fopen(name, "wb"); if (!f || !fb) return;
  fprintf(f, "P6 %d %d 255\n", fw, fh);
  for (int i = 0; i < fw * fh; i++) { uint32_t p = fb[i]; fputc(p & 255, f); fputc(p >> 8 & 255, f); fputc(p >> 16 & 255, f); }
  fclose(f);
}

static long now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000 + t.tv_nsec / 1000000; }

int SDL_PollEvent(Ev *ev) {
  static int (*real)(Ev *);
  static FILE *s; static long next; static int pend; static Ev up;
  if (!real) real = dlsym(RTLD_NEXT, "SDL_PollEvent");
  if (!s) { s = fopen(getenv("SHIM_SCRIPT"), "r"); next = now() + 1500; }
  int r = real(ev);
  if (r || !ev || !s || now() < next) return r;
  if (pend) { *ev = up; pend = 0; next = now() + 40; return 1; }
  char line[200], cmd[20], arg[150]; int a, b;
  if (!fgets(line, sizeof line, s)) exit(0);
  if (sscanf(line, "%19s", cmd) != 1) return 0;
  memset(ev, 0, sizeof *ev);
  if (!strcmp(cmd, "wait") && sscanf(line, "%*s %d", &a) == 1) { next = now() + a; return 0; }
  if (!strcmp(cmd, "shot") && sscanf(line, "%*s %149s", arg) == 1) { shot(arg); printf("shot %s\n", arg); return 0; }
  if (!strcmp(cmd, "quit")) exit(0);
  if (!strcmp(cmd, "click") && sscanf(line, "%*s %d %d", &a, &b) == 2) {
    ev->b.type = 0x401; ev->b.button = 1; ev->b.state = 1; ev->b.clicks = 1; ev->b.x = a; ev->b.y = b;
    up = *ev; up.b.type = 0x402; up.b.state = 0; pend = 1; next = now() + 40; return 1;
  }
  if (!strcmp(cmd, "key") && sscanf(line, "%*s %d", &a) == 1) {
    ev->k.type = 0x300; ev->k.state = 1; ev->k.sym = a;
    up = *ev; up.k.type = 0x301; up.k.state = 0; pend = 1; next = now() + 40; return 1;
  }
  return 0;
}
