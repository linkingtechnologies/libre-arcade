/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * M0 reference-execution harness for SDL Asylum 0.3.2 (not game code). Linked into an unmodified build of the
 * original sources with -Wl,--wrap=SDL_Flip,--wrap=SDL_PollEvent,--wrap=SDL_Delay. It never changes game logic:
 *
 *  - SDL_Delay on the game's (main) thread advances a virtual millisecond clock instead of sleeping (a zero delay
 *    counts as 1 ms), so a run is repeatable and as fast as the CPU allows. The audio thread keeps the real SDL_Delay.
 *  - SDL_PollEvent first returns the scripted key events that are due at the current virtual time
 *    (ASYLUM_SCRIPT: lines "<ms> <sdlk> down|up", '#' comments), then whatever SDL itself has.
 *  - SDL_Flip counts presented frames, saves the screen as BMP when the frame number is listed in ASYLUM_SHOTS
 *    ("<frame>:<name>" comma list, written to ASYLUM_OUT), appends one line of player state per frame to
 *    ASYLUM_OUT/trace.tsv, and ends the run after ASYLUM_MAX_MS of virtual time.
 *
 * The game's globals are read, never written. glibc random() is left alone: the 0.3.2 code never seeds it, so it
 * starts from glibc's fixed default state and a run with the same script is deterministic.
 */
#include <SDL/SDL.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

extern int xpos, ypos, hvec, vvec, framectr, plzone, currentzone, plstrength, lives, neuronctr, snuffctr;
extern char falling, plface, plweapontype, bonusctr;
extern char frameinc, rate50;

int __real_SDL_Flip(SDL_Surface *s);
int __real_SDL_PollEvent(SDL_Event *e);
void __real_SDL_Delay(Uint32 ms);

static pthread_t main_thread;
static unsigned long vms;      /* virtual milliseconds */
static unsigned long flips;
static FILE *trace;
static const char *outdir;
static unsigned long max_ms;

typedef struct { unsigned long ms; int sym; int down; } ev_t;
static ev_t evs[4096];
static int nev, nextev;

typedef struct { unsigned long frame; char name[64]; } shot_t;
static shot_t shots[256];
static int nshots;

__attribute__((constructor)) static void shim_init(void)
{
    main_thread = pthread_self();
    outdir = getenv("ASYLUM_OUT");
    const char *m = getenv("ASYLUM_MAX_MS");
    max_ms = m ? strtoul(m, NULL, 10) : 0;
    const char *sp = getenv("ASYLUM_SCRIPT");
    if (sp) {
        FILE *f = fopen(sp, "r");
        char line[256];
        while (f && fgets(line, sizeof line, f) && nev < 4096) {
            char dir[16];
            if (line[0] == '#') continue;
            if (sscanf(line, "%lu %d %15s", &evs[nev].ms, &evs[nev].sym, dir) == 3) {
                evs[nev].down = !strcmp(dir, "down");
                nev++;
            }
        }
        if (f) fclose(f);
    }
    const char *sh = getenv("ASYLUM_SHOTS");
    if (sh) {
        char *copy = strdup(sh), *tok, *save;
        for (tok = strtok_r(copy, ",", &save); tok && nshots < 256; tok = strtok_r(NULL, ",", &save)) {
            char *colon = strchr(tok, ':');
            if (!colon) continue;
            *colon = 0;
            shots[nshots].frame = strtoul(tok, NULL, 10);
            snprintf(shots[nshots].name, sizeof shots[nshots].name, "%s", colon + 1);
            nshots++;
        }
        free(copy);
    }
    if (outdir) {
        char p[1024];
        snprintf(p, sizeof p, "%s/trace.tsv", outdir);
        trace = fopen(p, "w");
        if (trace) fprintf(trace, "flip\tvms\tframectr\tframeinc\tplzone\txpos\typos\thvec\tvvec\tfalling\tplface\t"
                                  "plstrength\tlives\tneuronctr\tsnuffctr\tweapon\tbonusctr\n");
    }
}

void __wrap_SDL_Delay(Uint32 ms)
{
    if (!pthread_equal(pthread_self(), main_thread)) { __real_SDL_Delay(ms); return; }
    /* SDL_Delay(0) (escapehandler, tunesound and other menu loops) only yields in real time; count it as 1 ms so
     * virtual time keeps moving and scripted keys can arrive. */
    vms += ms ? ms : 1;
    if (max_ms && vms > max_ms) {
        if (trace) fclose(trace);
        fprintf(stderr, "shim: virtual time limit reached at %lu ms, %lu flips\n", vms, flips);
        _exit(0);
    }
}

int __wrap_SDL_PollEvent(SDL_Event *e)
{
    if (pthread_equal(pthread_self(), main_thread) && nextev < nev && evs[nextev].ms <= vms) {
        ev_t *v = &evs[nextev++];
        memset(e, 0, sizeof *e);
        e->type = v->down ? SDL_KEYDOWN : SDL_KEYUP;
        e->key.state = v->down ? SDL_PRESSED : SDL_RELEASED;
        e->key.keysym.sym = (SDLKey)v->sym;
        e->key.keysym.unicode = (v->down && v->sym > 0 && v->sym < 128) ? v->sym : 0;
        return 1;
    }
    return __real_SDL_PollEvent(e);
}

int __wrap_SDL_Flip(SDL_Surface *s)
{
    flips++;
    if (trace)
        fprintf(trace, "%lu\t%lu\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%u\t%u\t%d\t%d\t%d\t%d\t%u\t%u\n", flips, vms, framectr,
                frameinc, plzone, xpos, ypos, hvec, vvec, (unsigned char)falling, (unsigned char)plface, plstrength,
                lives, neuronctr, snuffctr, (unsigned char)plweapontype, (unsigned char)bonusctr);
    for (int i = 0; i < nshots; i++)
        if (shots[i].frame == flips && outdir) {
            char p[1024];
            snprintf(p, sizeof p, "%s/%s.bmp", outdir, shots[i].name);
            SDL_SaveBMP(s, p);
        }
    return __real_SDL_Flip(s);
}
