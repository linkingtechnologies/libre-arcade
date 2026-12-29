/* SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Runs the original game loop of twind.c on a virtual clock.
 *
 *   oracle SKILL GRAVITY SEED < script
 *
 * Script commands, one per line:
 *   C x y button   click the block in column x, row y (1..10; 0 and 11 are off grid)
 *   W n            run n loop iterations with no input
 *   J ms           jump the clock forward without running the loop
 *   P              press the pause key
 *
 * After each command one line with the whole game state is printed. The game
 * code itself is not modified: the build only renames game_over() and
 * display_high_scores() (see tools/compare.mjs), which wait for the player.
 */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static unsigned int rng_state = 1;
static int oracle_rand(void) {
    /* mulberry32, the same generator the JavaScript tests use; 31 bits */
    unsigned int t;
    rng_state += 0x6D2B79F5u;
    t = rng_state;
    t = (t ^ (t >> 15)) * (t | 1u);
    t ^= t + (t ^ (t >> 7)) * (t | 61u);
    return (int)((t ^ (t >> 14)) >> 1);
}
static void oracle_srand(unsigned int seed) { (void)seed; }

#define rand oracle_rand
#define srand oracle_srand
#define main twind_main
#include "twind_oracle.c"
#undef main

static Uint32 clock_ms = 100000;
static int wait_left = 0;
static int pending_dump = 0;
static char sounds[256];

static void dump(const char *tag) {
    int x, y, i;
    printf("%s|", tag);
    for (y = 1; y < 11; y++)
        for (x = 1; x < 11; x++)
            printf("%d%d%d,", game.grid[x][y].status, game.grid[x][y].color / 32, game.grid[x][y].left_or_right);
    printf("|hi=%d,%d score=%d bonus=%d blocks=%d erased=%d paths=%d", game.highx, game.highy,
           game.score, game.bonus_score, game.block_num, game.erased, game.path_count);
    printf(" since=%u paused=%d pt=%u skip=%u add=%u stop=%u rnd=%u", game.level_start ? clock_ms - game.start_timer : 0u,
           game.paused, game.paused_time, game.skipped_time, game.added_time, game.stop_timer, game.random_block_time);
    printf(" nowrong=%d combo=%d sets=%d nomatch=%d last=%d", game.no_wrong_moves, game.current_combos_removed,
           game.current_sets_removed, game.no_matching_colors,
           game.last_color_removed < 0 ? -1 : game.last_color_removed / 32);
    printf(" level=%d ltime=%d best=%u turns=%d started=%d", game.current_level, game.level_time,
           game.best_time, game.turns, game.level_start);
    printf("|elim=");
    if (game.skill_level >= HARD)
        for (i = 0; i < game.erased; i++)
            printf("%d.%d.%d.%d;", game.eliminated[i].x, game.eliminated[i].y, game.eliminated[i].x2, game.eliminated[i].y2);
    printf("|snd=%s\n", sounds);
    sounds[0] = '\0';
}

#ifdef ORACLE_PIXELS
#include "surface.h"
#endif

int SDL_PollEvent(SDL_Event *event) {
    char cmd;
    int a, b, c;
    if (wait_left > 0) {
        wait_left--;
        return 0;
    }
#ifndef ORACLE_PIXELS
    if (pending_dump)
        dump("S");
    pending_dump = 1;
#endif
    if (scanf(" %c", &cmd) != 1)
        exit(0);
    memset(event, 0, sizeof(*event));
    switch (cmd) {
        case 'C':
            if (scanf("%d %d %d", &a, &b, &c) != 3) exit(3);
            event->type = SDL_MOUSEBUTTONDOWN;
            event->button.button = (Uint8)c;
            event->button.x = (Uint16)(GRIDSTARTX + (a - 1) * 32 + 16);
            event->button.y = (Uint16)(GRIDSTARTY + (b - 1) * 32 + 16);
            return 1;
        case 'W':
            if (scanf("%d", &a) != 1) exit(3);
            wait_left = a - 1;
            return 0;
        case 'J':
            if (scanf("%d", &a) != 1) exit(3);
            clock_ms += (Uint32)a;
            return 0;
        case 'P':
            event->type = SDL_KEYDOWN;
            event->key.keysym.sym = SDLK_p;
            return 1;
#ifdef ORACLE_PIXELS
        case 'M': /* a click anywhere on the screen */
            if (scanf("%d %d %d", &a, &b, &c) != 3) exit(3);
            event->type = SDL_MOUSEBUTTONDOWN;
            event->button.button = (Uint8)c;
            event->button.x = (Uint16)a;
            event->button.y = (Uint16)b;
            return 1;
        case 'K':
            if (scanf("%d", &a) != 1) exit(3);
            event->type = SDL_KEYDOWN;
            event->key.keysym.sym = a;
            return 1;
        case 'D': {
            char file[400];
            if (scanf("%399s", file) != 1) exit(3);
            save_screen(file);
            wait_left = 0;
            return 0;
        }
#endif
        default:
            exit(3);
    }
}

/* patched-out screens: the oracle stops when the game is lost */
#ifdef ORACLE_PIXELS
int original_game_over(void);
int game_over(void) { return original_game_over(); }
#else
int game_over(void) {
    dump("OVER");
    exit(0);
}
#endif
void display_high_scores(int skill_level) { (void)skill_level; }

Uint32 SDL_GetTicks(void) { return clock_ms; }
void SDL_Delay(Uint32 ms) { clock_ms += ms; }
void SDL_PumpEvents(void) { clock_ms += 1; }

int Mix_PlayChannel(int channel, Mix_Chunk *chunk, int loops) {
    size_t n = strlen(sounds);
    (void)chunk; (void)loops;
    /* one letter per kind of sound, repeats collapsed */
    if (n < sizeof(sounds) - 2 && channel >= 0 && channel < NUM_SOUNDS && (n == 0 || sounds[n - 1] != "mokewa"[channel])) {
        sounds[n] = "mokewa"[channel];
        sounds[n + 1] = '\0';
    }
    return 0;
}

#ifndef ORACLE_PIXELS
static SDL_PixelFormat fmt = {32, 4, 0, 0, 0, 0};
static SDL_Surface dummy = {0, &fmt, 800, 600, 3200, NULL};
#endif
int SDL_Init(Uint32 f) { (void)f; return 0; }
int SDL_InitSubSystem(Uint32 f) { (void)f; return 0; }
void SDL_Quit(void) {}
char *SDL_GetError(void) { return ""; }
Uint8 SDL_EventState(Uint8 t, int s) { (void)t; (void)s; return 0; }
int SDL_EnableUNICODE(int e) { (void)e; return 0; }
#ifndef ORACLE_PIXELS
SDL_Surface *SDL_SetVideoMode(int w, int h, int bpp, Uint32 f) { (void)w; (void)h; (void)bpp; (void)f; return &dummy; }
SDL_Surface *SDL_DisplayFormat(SDL_Surface *s) { return s; }
SDL_Surface *SDL_DisplayFormatAlpha(SDL_Surface *s) { return s; }
SDL_Surface *SDL_CreateRGBSurface(Uint32 f, int w, int h, int bpp, Uint32 r, Uint32 g, Uint32 b, Uint32 a) {
    (void)f; (void)w; (void)h; (void)bpp; (void)r; (void)g; (void)b; (void)a; return &dummy;
}
void SDL_FreeSurface(SDL_Surface *s) { (void)s; }
int SDL_BlitSurface(SDL_Surface *a, SDL_Rect *b, SDL_Surface *c, SDL_Rect *d) { (void)a; (void)b; (void)c; (void)d; return 0; }
int SDL_FillRect(SDL_Surface *s, SDL_Rect *r, Uint32 c) { (void)s; (void)r; (void)c; return 0; }
Uint32 SDL_MapRGB(SDL_PixelFormat *f, Uint8 r, Uint8 g, Uint8 b) { (void)f; (void)r; (void)g; (void)b; return 0; }
void SDL_GetRGB(Uint32 p, SDL_PixelFormat *f, Uint8 *r, Uint8 *g, Uint8 *b) { (void)p; (void)f; *r = 0; *g = 1; *b = 1; }
int SDL_SetAlpha(SDL_Surface *s, Uint32 f, Uint8 a) { (void)s; (void)f; (void)a; return 0; }
int SDL_SetColorKey(SDL_Surface *s, Uint32 f, Uint32 k) { (void)s; (void)f; (void)k; return 0; }
SDL_Surface *IMG_Load(const char *f) { (void)f; return &dummy; }
#endif
int SDL_LockSurface(SDL_Surface *s) { (void)s; return 0; }
void SDL_UnlockSurface(SDL_Surface *s) { (void)s; }
void SDL_UpdateRect(SDL_Surface *s, int x, int y, Uint32 w, Uint32 h) { (void)s; (void)x; (void)y; (void)w; (void)h; }
int SDL_WM_IconifyWindow(void) { return 0; }
void SDL_WM_SetCaption(const char *t, const char *i) { (void)t; (void)i; }
void SDL_WM_SetIcon(SDL_Surface *i, Uint8 *m) { (void)i; (void)m; }
int Mix_OpenAudio(int r, Uint16 f, int c, int b) { (void)r; (void)f; (void)c; (void)b; return 0; }
void Mix_CloseAudio(void) {}
char *Mix_GetError(void) { return ""; }
Mix_Music *Mix_LoadMUS(const char *f) { (void)f; return NULL; }
Mix_Chunk *Mix_LoadWAV(const char *f) { (void)f; return (Mix_Chunk *)1; }
void Mix_FreeMusic(Mix_Music *m) { (void)m; }
int Mix_PlayMusic(Mix_Music *m, int l) { (void)m; (void)l; return 0; }
int Mix_FadeInMusic(Mix_Music *m, int l, int ms) { (void)m; (void)l; (void)ms; return 0; }
int Mix_HaltMusic(void) { return 0; }
void Mix_PauseMusic(void) {}
void Mix_ResumeMusic(void) {}
int Mix_Volume(int c, int v) { (void)c; (void)v; return 0; }
int Mix_VolumeMusic(int v) { (void)v; return 0; }

#ifdef ORACLE_PIXELS
/* pixels SCREEN SKILL GRAVITY SEED < script, SCREEN being "menu" or "play" */
int main(int argc, char **argv) {
    static char *menu_items[3][MAX_IN_MENU] = {{"New Game","Options","High Scores","Help","Exit"},
        {"Start Game", "", "Skill Level:","Gravity:", "Player Name: ", "", "Back"},
        {"Block Set:", "Corner Style:", "Pause Mode:", "Display Mode:", "Fading Effect:", "Remember Options:", "Back"}};
    if (argc != 5)
        return 2;
    game.score_file = "/tmp/twind/home/scores";
    initialize_and_load();
    game.fading_effect = 0;
    strcpy(game.player_name, "Player");
    game.skill_level = atoi(argv[2]);
    game.gravity = atoi(argv[3]);
    game.max_turns = game.skill_level == EASY ? 3 : 2;
    rng_state = (unsigned int)strtoul(argv[4], NULL, 10);
    if (strcmp(argv[1], "menu") == 0)
        display_menu(menu_items, MAIN);
    else
        play_game();
    return 0;
}
#else
int main(int argc, char **argv) {
    static SDL_Surface surfaces[NUM_SURFACES];
    int i;
    if (argc != 4)
        return 2;
    for (i = 0; i < NUM_SURFACES; i++) {
        surfaces[i] = dummy;
        game.surface[i] = &surfaces[i];
    }
    for (i = 0; i < NUM_FONTS; i++)
        game.font[i].name = &dummy;
    game.screen = &dummy;
    game.skill_level = atoi(argv[1]);
    game.gravity = atoi(argv[2]);
    rng_state = (unsigned int)strtoul(argv[3], NULL, 10);
    /* what the "Skill Level" menu entry sets (twind.c, display_menu) */
    game.max_turns = game.skill_level == EASY ? 3 : 2;
    game.audio_enabled = 1;
    game.music_enabled = 0;
    game.fading_effect = 0;
    game.unpause_msg = 1;
    strcpy(game.color_l_and_r, "1111111110");
    strcpy(game.player_name, "oracle");
    play_game();
    return 0;
}
#endif
