/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Link-time shim for running the ORIGINAL Caph 1.1 game program headless and
 * reproducibly. The game's own sources are compiled unchanged; the linker
 * redirects five SDL calls here (-Wl,--wrap=...):
 *
 *   SDL_GetTicks   a virtual clock in milliseconds, starting at 1000
 *   SDL_Delay      advances the virtual clock instead of sleeping
 *   SDL_PollEvent  returns the input events of a script, frame by frame
 *   SDL_Flip       saves the requested screenshots, counts frames
 *   SDL_Init       forces the "dummy" video driver (no display needed)
 *
 * Built with -DSHIM_GL (the OpenGL build of the game, the release's default), two more calls are wrapped:
 *
 *   SDL_SetVideoMode    asks SDL for a plain surface and makes an OSMesa (Mesa, software) context current on a
 *                       memory buffer of the same size, so the game's own OpenGL calls render off screen
 *   SDL_GL_SwapBuffers  finishes the frame; screenshots are read from the OSMesa buffer
 *   glTexImage2D        see below: generic compressed formats are stored uncompressed (CAPH_GL_COMPRESS=1: not)
 *
 * Because caph.c waits with SDL_Delay(1) until 16 ms have passed, every frame
 * is exactly 16 virtual milliseconds and srand(SDL_GetTicks()) always seeds
 * rand() with the same value.
 *
 * Environment:
 *   CAPH_SCRIPT  input script, one event per line:
 *                  <frame> key <sdl-keysym-number>
 *                  <frame> down|up <x> <y> <button>      (1 = left, 3 = right)
 *                  <frame> move <x> <y>
 *                  <frame> shot <file.bmp>
 *                  <frame> dump                          (full physics dump)
 *                  <frame> quit
 *   CAPH_TRACE   optional JSON-lines file: one summary line per frame
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

#include <SDL/SDL.h>
#undef main

#include "phys.h"
#include "maps.h"

#ifdef SHIM_GL
#include <GL/gl.h>
#include <GL/osmesa.h>

SDL_Surface *__real_SDL_SetVideoMode(int w, int h, int bpp, Uint32 flags);
void __real_SDL_GL_SwapBuffers(void);
static OSMesaContext	gl_ctx;
static uint8_t		*gl_buf;
static int		gl_w, gl_h;
#endif

Uint32 __real_SDL_GetTicks(void);
void __real_SDL_Delay(Uint32 ms);
int __real_SDL_PollEvent(SDL_Event *event);
int __real_SDL_Flip(SDL_Surface *s);
int __real_SDL_Init(Uint32 flags);

typedef struct {
	long	frame;
	char	kind[8];
	int	a, b, c;
	char	path[256];
} sev_t;

static sev_t	*sev;
static int	nsev, psev;
static long	frame;
static Uint32	vclock = 1000;
static FILE	*trace;

static void load_script(void)
{
	const char *p = getenv("CAPH_SCRIPT");
	FILE *f;
	char line[512];
	int cap = 0;

	if (!p) return;
	f = fopen(p, "r");
	if (!f) { perror(p); exit(2); }
	while (fgets(line, sizeof(line), f)) {
		sev_t e;
		memset(&e, 0, sizeof(e));
		if (line[0] == '#' || line[0] == '\n') continue;
		if (sscanf(line, "%ld %7s", &e.frame, e.kind) != 2) continue;
		if (!strcmp(e.kind, "shot"))
			sscanf(line, "%*ld %*s %255s", e.path);
		else
			sscanf(line, "%*ld %*s %d %d %d", &e.a, &e.b, &e.c);
		if (nsev == cap) {
			cap = cap ? cap * 2 : 64;
			sev = realloc(sev, sizeof(sev_t) * cap);
		}
		sev[nsev++] = e;
	}
	fclose(f);
}

int __wrap_SDL_Init(Uint32 flags)
{
	setenv("SDL_VIDEODRIVER", "dummy", 1);
	load_script();
	if (getenv("CAPH_TRACE")) trace = fopen(getenv("CAPH_TRACE"), "w");
	return __real_SDL_Init(flags);
}

Uint32 __wrap_SDL_GetTicks(void)
{
	return vclock;
}

void __wrap_SDL_Delay(Uint32 ms)
{
	vclock += ms;
}

int __wrap_SDL_PollEvent(SDL_Event *ev)
{
	while (psev < nsev && sev[psev].frame < frame) ++psev;	/* missed: skip */
	while (psev < nsev && sev[psev].frame == frame) {
		sev_t *e = sev + psev++;
		memset(ev, 0, sizeof(*ev));
		if (!strcmp(e->kind, "key")) {
			ev->type = SDL_KEYDOWN;
			ev->key.keysym.sym = (SDLKey) e->a;
			return 1;
		}
		if (!strcmp(e->kind, "down") || !strcmp(e->kind, "up")) {
			ev->type = e->kind[0] == 'd' ? SDL_MOUSEBUTTONDOWN : SDL_MOUSEBUTTONUP;
			ev->button.x = (Uint16) e->a;
			ev->button.y = (Uint16) e->b;
			ev->button.button = (Uint8) e->c;
			return 1;
		}
		if (!strcmp(e->kind, "move")) {
			ev->type = SDL_MOUSEMOTION;
			ev->motion.x = (Uint16) e->a;
			ev->motion.y = (Uint16) e->b;
			return 1;
		}
		if (!strcmp(e->kind, "quit")) {
			ev->type = SDL_QUIT;
			return 1;
		}
		/* "shot" and "dump" are handled in SDL_Flip. */
	}
	return 0;
}

static uint32_t fnv(uint32_t h, uint32_t w)
{
	int k;
	for (k = 0; k < 4; ++k) { h ^= (w >> (8 * k)) & 0xff; h *= 16777619u; }
	return h;
}

static void trace_frame(int full)
{
	concave_t *all = phys_get_all(), *c;
	uint32_t h = 2166136261u, u;
	int n = 0, i, first = 1;

	if (!trace) return;
	if (all) {
		c = all;
		do {
			++n;
			h = fnv(h, (uint32_t) c->flags);
			for (i = 0; i < c->pt; ++i) {
				memcpy(&u, &c->pts[i].x, 4); h = fnv(h, u);
				memcpy(&u, &c->pts[i].y, 4); h = fnv(h, u);
			}
			c = c->next;
		} while (c != all);
	}
	fprintf(trace, "{\"frame\":%ld,\"ms\":%u,\"map\":[%d,%d],\"play\":%d,\"fail\":%d,\"objects\":%d,\"h\":\"%08x\"",
		frame, vclock, map_w, map_h, phys_play_cond, phys_fail_cond, n, h);
	if (full && all) {
		fprintf(trace, ",\"o\":[");
		c = all;
		do {
			fprintf(trace, "%s{\"f\":\"%08x\",\"n\":%d,\"ln\":%d,\"p\":\"", first ? "" : ",", c->flags, c->pt, c->ln);
			for (i = 0; i < c->pt; ++i) {
				memcpy(&u, &c->pts[i].x, 4); fprintf(trace, "%08x", u);
				memcpy(&u, &c->pts[i].y, 4); fprintf(trace, "%08x", u);
			}
			fprintf(trace, "\"}");
			first = 0;
			c = c->next;
		} while (c != all);
		fprintf(trace, "]");
	}
	fprintf(trace, "}\n");
	fflush(trace);
}

static void end_frame(SDL_Surface *s)
{
	int i, full = 0;

	for (i = 0; i < nsev; ++i) {
		if (sev[i].frame != frame) continue;
		if (!strcmp(sev[i].kind, "shot")) {
			if (SDL_SaveBMP(s, sev[i].path) != 0)
				fprintf(stderr, "shot %s failed: %s\n", sev[i].path, SDL_GetError());
		}
		if (!strcmp(sev[i].kind, "dump")) full = 1;
	}
	trace_frame(full);
	++frame;
}

int __wrap_SDL_Flip(SDL_Surface *s)
{
	int r = __real_SDL_Flip(s);

	end_frame(s);
	return r;
}

#ifdef SHIM_GL
SDL_Surface *__wrap_SDL_SetVideoMode(int w, int h, int bpp, Uint32 flags)
{
	SDL_Surface *s = __real_SDL_SetVideoMode(w, h, bpp, flags & ~SDL_OPENGL);

	if (!s || !(flags & SDL_OPENGL)) return s;
	gl_w = w;
	gl_h = h;
	gl_buf = calloc((size_t) w * h, 4);
	gl_ctx = OSMesaCreateContextExt(OSMESA_RGBA, 0, 0, 0, NULL);
	if (!gl_ctx || !OSMesaMakeCurrent(gl_ctx, gl_buf, GL_UNSIGNED_BYTE, w, h)) {
		fprintf(stderr, "OSMesa context failed\n");
		exit(3);
	}
	fprintf(stderr, "GL_RENDERER: %s\nGL_VERSION: %s\n",
		(const char *) glGetString(GL_RENDERER), (const char *) glGetString(GL_VERSION));
	return s;
}

/*
 * draw.c uploads both images with a *generic* compressed internal format (GL_COMPRESSED_RGB, GL_COMPRESSED_RGBA).
 * OpenGL lets an implementation store such a texture compressed or not; Mesa's llvmpipe chooses DXT1/DXT5, whose
 * lossy blocks then show on the paper. The port draws the images as they are in the files, so by default the oracle
 * asks for the matching uncompressed format, which is the other conformant choice. CAPH_GL_COMPRESS=1 keeps Mesa's.
 */
void __real_glTexImage2D(GLenum target, GLint level, GLint internal, GLsizei w, GLsizei h, GLint border,
	GLenum format, GLenum type, const GLvoid *pixels);

void __wrap_glTexImage2D(GLenum target, GLint level, GLint internal, GLsizei w, GLsizei h, GLint border,
	GLenum format, GLenum type, const GLvoid *pixels)
{
	const char *keep = getenv("CAPH_GL_COMPRESS");

	if (!(keep && keep[0] == '1')) {
		if (internal == GL_COMPRESSED_RGB) internal = GL_RGB8;
		else if (internal == GL_COMPRESSED_RGBA) internal = GL_RGBA8;
	}
	__real_glTexImage2D(target, level, internal, w, h, border, format, type, pixels);
}

void __wrap_SDL_GL_SwapBuffers(void)
{
	/* OSMesa's rows run bottom-up; the screenshot surface is top-down, RGBA bytes in memory. */
	SDL_Surface *shot;
	int y;

	glFinish();
	shot = SDL_CreateRGBSurface(SDL_SWSURFACE, gl_w, gl_h, 32, 0x000000ff, 0x0000ff00, 0x00ff0000, 0);
	for (y = 0; y < gl_h; ++y)
		memcpy((uint8_t *) shot->pixels + (size_t) y * shot->pitch,
			gl_buf + (size_t) (gl_h - 1 - y) * gl_w * 4, (size_t) gl_w * 4);
	end_frame(shot);
	SDL_FreeSurface(shot);
}
#endif
