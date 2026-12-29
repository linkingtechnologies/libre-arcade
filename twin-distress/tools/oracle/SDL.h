/* SPDX-License-Identifier: GPL-2.0-or-later
 *
 * A stand-in for SDL 1.2, just large enough to compile the original twind.c
 * without a display. Drawing does nothing. The clock and the event queue are
 * in oracle.c.
 */
#ifndef ORACLE_SDL_H
#define ORACLE_SDL_H

#include <stdint.h>

typedef uint8_t Uint8;
typedef uint16_t Uint16;
typedef int16_t Sint16;
typedef uint32_t Uint32;

typedef struct SDL_PixelFormat {
    Uint8 BitsPerPixel, BytesPerPixel;
    Uint32 Rmask, Gmask, Bmask, Amask;
} SDL_PixelFormat;

typedef struct SDL_Surface {
    Uint32 flags;
    SDL_PixelFormat *format;
    int w, h;
    Uint16 pitch;
    void *pixels;
} SDL_Surface;

typedef struct SDL_Rect {
    Sint16 x, y;
    Uint16 w, h;
} SDL_Rect;

typedef struct SDL_keysym {
    int sym, mod;
    Uint16 unicode;
} SDL_keysym;

typedef struct SDL_Event {
    Uint8 type;
    struct { Uint8 type, button, state; Uint16 x, y; } button;
    struct { Uint8 type, state; Uint16 x, y; } motion;
    struct { Uint8 type; SDL_keysym keysym; } key;
} SDL_Event;

enum { SDL_QUIT = 1, SDL_KEYDOWN, SDL_MOUSEBUTTONDOWN, SDL_MOUSEMOTION };
enum { SDL_BUTTON_LEFT = 1, SDL_BUTTON_MIDDLE, SDL_BUTTON_RIGHT, SDL_BUTTON_WHEELUP, SDL_BUTTON_WHEELDOWN };
#define SDL_BUTTON(n) (1 << ((n) - 1))
#define KMOD_SHIFT 3
#define KMOD_ALT 768
enum {
    SDLK_BACKSPACE = 8, SDLK_TAB = 9, SDLK_RETURN = 13, SDLK_PAUSE = 19, SDLK_ESCAPE = 27,
    SDLK_0 = 48, SDLK_9 = 57, SDLK_b = 98, SDLK_c = 99, SDLK_f = 102, SDLK_h = 104,
    SDLK_m = 109, SDLK_n = 110, SDLK_p = 112, SDLK_q = 113, SDLK_s = 115, SDLK_y = 121,
    SDLK_KP2 = 258, SDLK_KP8 = 264, SDLK_KP_ENTER = 271, SDLK_UP, SDLK_DOWN, SDLK_RIGHT, SDLK_LEFT,
    SDLK_F1 = 282, SDLK_F2, SDLK_F3, SDLK_F4
};
#define SDL_INIT_VIDEO 1
#define SDL_INIT_AUDIO 2
#define SDL_SWSURFACE 0
#define SDL_FULLSCREEN 1
#define SDL_SRCALPHA 1
#define SDL_RLEACCEL 2
#define SDL_SRCCOLORKEY 4
#define SDL_ENABLE 1
#define SDL_IGNORE 0
#define SDL_BIG_ENDIAN 4321
#define SDL_BYTEORDER 1234

int SDL_Init(Uint32 flags);
int SDL_InitSubSystem(Uint32 flags);
void SDL_Quit(void);
char *SDL_GetError(void);
Uint32 SDL_GetTicks(void);
void SDL_Delay(Uint32 ms);
int SDL_PollEvent(SDL_Event *event);
void SDL_PumpEvents(void);
Uint8 SDL_EventState(Uint8 type, int state);
int SDL_EnableUNICODE(int enable);
SDL_Surface *SDL_SetVideoMode(int w, int h, int bpp, Uint32 flags);
SDL_Surface *SDL_DisplayFormat(SDL_Surface *s);
SDL_Surface *SDL_DisplayFormatAlpha(SDL_Surface *s);
SDL_Surface *SDL_CreateRGBSurface(Uint32 flags, int w, int h, int bpp, Uint32 r, Uint32 g, Uint32 b, Uint32 a);
void SDL_FreeSurface(SDL_Surface *s);
int SDL_BlitSurface(SDL_Surface *src, SDL_Rect *srcrect, SDL_Surface *dst, SDL_Rect *dstrect);
int SDL_FillRect(SDL_Surface *s, SDL_Rect *rect, Uint32 color);
Uint32 SDL_MapRGB(SDL_PixelFormat *format, Uint8 r, Uint8 g, Uint8 b);
void SDL_GetRGB(Uint32 pixel, SDL_PixelFormat *format, Uint8 *r, Uint8 *g, Uint8 *b);
int SDL_SetAlpha(SDL_Surface *s, Uint32 flags, Uint8 alpha);
int SDL_SetColorKey(SDL_Surface *s, Uint32 flags, Uint32 key);
int SDL_LockSurface(SDL_Surface *s);
void SDL_UnlockSurface(SDL_Surface *s);
void SDL_UpdateRect(SDL_Surface *s, int x, int y, Uint32 w, Uint32 h);
int SDL_WM_IconifyWindow(void);
void SDL_WM_SetCaption(const char *title, const char *icon);
void SDL_WM_SetIcon(SDL_Surface *icon, Uint8 *mask);

#endif
