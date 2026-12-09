/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * M1 reference-execution harness for SDL Asylum 0.3.2 (not game code): the M0 harness (tools/m0/oracle/shim.c), with
 * the same behaviour and the same trace.tsv, plus the M1 trace fields. Linked into an unmodified build of the original
 * sources with -Wl,--wrap=SDL_Flip,--wrap=SDL_PollEvent,--wrap=SDL_Delay,--wrap=random. Unless ASYLUM_RNG=d2 it never
 * changes game logic:
 *
 *  - SDL_Delay on the game's (main) thread advances a virtual millisecond clock instead of sleeping (a zero delay
 *    counts as 1 ms), so a run is repeatable and as fast as the CPU allows. The audio thread keeps the real SDL_Delay.
 *  - SDL_PollEvent first returns the scripted key events that are due at the current virtual time
 *    (ASYLUM_SCRIPT: lines "<ms> <sdlk> down|up", '#' comments), then whatever SDL itself has.
 *  - SDL_Flip counts presented frames, saves the screen as BMP when the frame number is listed in ASYLUM_SHOTS
 *    ("<frame>:<name>" comma list, written to ASYLUM_OUT), appends one line of player state per frame to
 *    ASYLUM_OUT/trace.tsv, and ends the run after ASYLUM_MAX_MS of virtual time.
 *
 * The game's globals are read, never written. glibc random() is left alone by default: the 0.3.2 code never seeds it,
 * so it starts from glibc's fixed default state and a run with the same script is deterministic.
 *
 * Added for M1 (written to ASYLUM_OUT when it is set):
 *  - objects.tsv: on every presented frame, one line per occupied slot of the alien table (aladr[512]), the player
 *    projectiles (projofs[32]) and the alien bullets (bulofs[64]): table, slot, type, x, y, dx, dy, and r5/r6 or flags.
 *  - board.tsv: on every presented frame, every cell of the current board that changed since the previous frame
 *    (offset, column, row, old, new). A board switch (brain/neuron) is logged as one "switch" line, not as cell writes.
 *  - rng.tsv: on every presented frame, how many times random() was called since the previous one.
 *  - ASYLUM_RNG=d2 (opt-in) replaces glibc random() with one D2 generator step, x = (x EOR (x ROR 13)) + 137 from
 *    ASYLUM_RNG_SEED (default 0), returning the low 31 bits. This is NOT step parity with D2: D2 has 15 different
 *    generator steps and 10 read-only sites, and SDL draws at other places and other counts (docs/m1/RANDOM-SITES.md). It only
 *    makes SDL use D2-style bits, for distribution checks.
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

/* SDL 0.3.2 structures (asylum.h), declared here because the shim is C and asylum.h needs the GL headers */
typedef struct { int first_int, width, height, fourth, fifth, sixth, seventh, eighth; char contents[65536]; } board;
typedef struct { int type, x, y, dx, dy, r5, r6; char colchecktype, downpress, falling, pluphit, lefthit, righthit,
                 uphit, downhit; } alent;
typedef struct { int type, x, y, dx, dy, flags; } ent6;
extern board *boardadr;
extern alent aladr[0x200];
extern ent6 projofs[], bulofs[];
long __real_random(void);

int __real_SDL_Flip(SDL_Surface *s);
int __real_SDL_PollEvent(SDL_Event *e);
void __real_SDL_Delay(Uint32 ms);

static pthread_t main_thread;
static unsigned long vms;      /* virtual milliseconds */
static unsigned long flips;
static FILE *trace;
static const char *outdir;
static unsigned long max_ms;
static FILE *objects, *boardlog, *rnglog;
static unsigned long rngcalls;
static int rng_d2;
static unsigned int rnseed;
static board *lastboard;
static unsigned char shadow[65536];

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
    const char *rng = getenv("ASYLUM_RNG");
    rng_d2 = rng && !strcmp(rng, "d2");
    const char *seed = getenv("ASYLUM_RNG_SEED");
    rnseed = seed ? (unsigned int)strtoul(seed, NULL, 0) : 0;
    if (outdir) {
        char p[1024];
        snprintf(p, sizeof p, "%s/objects.tsv", outdir);
        objects = fopen(p, "w");
        if (objects) fprintf(objects, "flip\ttable\tslot\ttype\tx\ty\tdx\tdy\tr5_or_flags\tr6\n");
        snprintf(p, sizeof p, "%s/board.tsv", outdir);
        boardlog = fopen(p, "w");
        if (boardlog) fprintf(boardlog, "flip\tevent\toffset\tcol\trow\told\tnew\n");
        snprintf(p, sizeof p, "%s/rng.tsv", outdir);
        rnglog = fopen(p, "w");
        if (rnglog) fprintf(rnglog, "flip\trandom_calls\tmode\n");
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
        if (objects) fclose(objects);
        if (boardlog) fclose(boardlog);
        if (rnglog) fclose(rnglog);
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

long __wrap_random(void)
{
    rngcalls++;
    if (!rng_d2) return __real_random();
    rnseed = (rnseed ^ ((rnseed >> 13) | (rnseed << 19))) + 137; /* D2:4985-4990 */
    return (long)(rnseed & 0x7fffffffu);
}

static void trace_m1(void)
{
    if (objects) {
        for (int i = 0; i < 0x200; i++)
            if (aladr[i].type)
                fprintf(objects, "%lu\tal\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t%d\n", flips, i, aladr[i].type, aladr[i].x,
                        aladr[i].y, aladr[i].dx, aladr[i].dy, aladr[i].r5, aladr[i].r6);
        for (int i = 0; i < 32; i++)
            if (projofs[i].type)
                fprintf(objects, "%lu\tproj\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t\n", flips, i, projofs[i].type, projofs[i].x,
                        projofs[i].y, projofs[i].dx, projofs[i].dy, projofs[i].flags);
        for (int i = 0; i < 64; i++)
            if (bulofs[i].type)
                fprintf(objects, "%lu\tbul\t%d\t%d\t%d\t%d\t%d\t%d\t%d\t\n", flips, i, bulofs[i].type, bulofs[i].x,
                        bulofs[i].y, bulofs[i].dx, bulofs[i].dy, bulofs[i].flags);
    }
    if (boardlog && boardadr) {
        int w = boardadr->width, h = boardadr->height, n = w * h;
        if (w > 0 && h > 0 && n <= 65536) {
            if (boardadr != lastboard) {
                fprintf(boardlog, "%lu\tswitch\t\t%d\t%d\t\t\n", flips, w, h);
                lastboard = boardadr;
            } else
                for (int k = 0; k < n; k++)
                    if ((unsigned char)boardadr->contents[k] != shadow[k])
                        fprintf(boardlog, "%lu\twrite\t%d\t%d\t%d\t%u\t%u\n", flips, k, k % w, k / w, shadow[k],
                                (unsigned char)boardadr->contents[k]);
            memcpy(shadow, boardadr->contents, n);
        }
    }
    if (rnglog) fprintf(rnglog, "%lu\t%lu\t%s\n", flips, rngcalls, rng_d2 ? "d2" : "glibc");
    rngcalls = 0;
}

int __wrap_SDL_Flip(SDL_Surface *s)
{
    flips++;
    trace_m1();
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
