/* SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The drawing half of the stand-in, for the pixel comparison: 32-bit software
 * surfaces. Images come as raw RGBA files written by tools/pixels.mjs, and the
 * alpha channel is dropped, as SDL_DisplayFormat() does in SDL 1.2. Colour keys
 * are honoured. Surface alpha (only used to fade) is not.
 */
static SDL_PixelFormat fmt = {32, 4, 0xff0000, 0xff00, 0xff, 0};

static SDL_Surface *new_surface(int w, int h) {
    SDL_Surface *s = calloc(1, sizeof(*s));
    s->format = &fmt;
    s->w = w;
    s->h = h;
    s->pitch = (Uint16)(w * 4);
    s->pixels = calloc((size_t)w * h, 4);
    return s;
}

SDL_Surface *IMG_Load(const char *file) {
    char path[512];
    const char *base = strrchr(file, '/');
    unsigned int size[2];
    unsigned char p[4];
    SDL_Surface *s;
    FILE *f;
    int i;
    snprintf(path, sizeof(path), "%s/%s.raw", getenv("ORACLE_IMAGES"), base ? base + 1 : file);
    f = fopen(path, "rb");
    if (!f || fread(size, 4, 2, f) != 2)
        return NULL;
    s = new_surface((int)size[0], (int)size[1]);
    for (i = 0; i < s->w * s->h; i++) {
        if (fread(p, 1, 4, f) != 4)
            return NULL;
        ((Uint32 *)s->pixels)[i] = (Uint32)p[0] << 16 | (Uint32)p[1] << 8 | p[2];
    }
    fclose(f);
    return s;
}

SDL_Surface *SDL_SetVideoMode(int w, int h, int bpp, Uint32 f) {
    static SDL_Surface *screen;
    (void)bpp; (void)f;
    if (!screen)
        screen = new_surface(w, h);
    return screen;
}
SDL_Surface *SDL_DisplayFormat(SDL_Surface *s) {
    SDL_Surface *copy = new_surface(s->w, s->h);
    memcpy(copy->pixels, s->pixels, (size_t)s->w * s->h * 4);
    return copy;
}
SDL_Surface *SDL_DisplayFormatAlpha(SDL_Surface *s) { return SDL_DisplayFormat(s); }
SDL_Surface *SDL_CreateRGBSurface(Uint32 f, int w, int h, int bpp, Uint32 r, Uint32 g, Uint32 b, Uint32 a) {
    (void)f; (void)bpp; (void)r; (void)g; (void)b; (void)a; return new_surface(w, h);
}
void SDL_FreeSurface(SDL_Surface *s) { (void)s; }

int SDL_BlitSurface(SDL_Surface *src, SDL_Rect *area, SDL_Surface *dst, SDL_Rect *to) {
    int sx = area ? area->x : 0, sy = area ? area->y : 0;
    int w = area ? area->w : src->w, h = area ? area->h : src->h;
    int dx = to ? to->x : 0, dy = to ? to->y : 0, x, y;
    for (y = 0; y < h; y++)
        for (x = 0; x < w; x++) {
            int fx = sx + x, fy = sy + y, tx = dx + x, ty = dy + y;
            Uint32 p;
            if (fx < 0 || fy < 0 || fx >= src->w || fy >= src->h || tx < 0 || ty < 0 || tx >= dst->w || ty >= dst->h)
                continue;
            p = ((Uint32 *)src->pixels)[fy * src->w + fx];
            /* the flags field holds the colour key, plus one so zero means none */
            if (src->flags && p == src->flags - 1)
                continue;
            ((Uint32 *)dst->pixels)[ty * dst->w + tx] = p;
        }
    return 0;
}
int SDL_FillRect(SDL_Surface *s, SDL_Rect *r, Uint32 c) {
    int x, y;
    int x0 = r ? r->x : 0, y0 = r ? r->y : 0, w = r ? r->w : s->w, h = r ? r->h : s->h;
    for (y = y0; y < y0 + h; y++)
        for (x = x0; x < x0 + w; x++)
            if (x >= 0 && y >= 0 && x < s->w && y < s->h)
                ((Uint32 *)s->pixels)[y * s->w + x] = c;
    return 0;
}
Uint32 SDL_MapRGB(SDL_PixelFormat *f, Uint8 r, Uint8 g, Uint8 b) { (void)f; return (Uint32)r << 16 | (Uint32)g << 8 | b; }
void SDL_GetRGB(Uint32 p, SDL_PixelFormat *f, Uint8 *r, Uint8 *g, Uint8 *b) {
    (void)f; *r = (Uint8)(p >> 16); *g = (Uint8)(p >> 8); *b = (Uint8)p;
}
int SDL_SetColorKey(SDL_Surface *s, Uint32 f, Uint32 k) { s->flags = f ? k + 1 : 0; return 0; }

int SDL_SetAlpha(SDL_Surface *s, Uint32 f, Uint8 a) { (void)s; (void)f; (void)a; return 0; }

/* writes the screen as a raw RGBA file */
static void save_screen(const char *file) {
    SDL_Surface *s = SDL_SetVideoMode(800, 600, 0, 0);
    FILE *f = fopen(file, "wb");
    int i;
    for (i = 0; i < s->w * s->h; i++) {
        Uint32 p = ((Uint32 *)s->pixels)[i];
        unsigned char out[4] = {(unsigned char)(p >> 16), (unsigned char)(p >> 8), (unsigned char)p, 255};
        fwrite(out, 1, 4, f);
    }
    fclose(f);
}
