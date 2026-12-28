/* Oracle stand-in for SDL_ttf: see stubs.cc. */
#ifndef ORACLE_SDL_TTF_H
#define ORACLE_SDL_TTF_H
#include <SDL.h>
typedef struct _TTF_Font TTF_Font;
#define TTF_STYLE_NORMAL 0
#define TTF_STYLE_BOLD 1
#define TTF_STYLE_ITALIC 2
#define TTF_STYLE_UNDERLINE 4
#define TTF_GetError SDL_GetError
#define TTF_MAJOR_VERSION 2
#define TTF_MINOR_VERSION 0
#define TTF_PATCHLEVEL 11
#define TTF_VERSION(x) do { (x)->major = 2; (x)->minor = 0; (x)->patch = 11; } while (0)
extern "C" {
int TTF_Init(void); void TTF_Quit(void); int TTF_WasInit(void); const SDL_version *TTF_Linked_Version(void);
int TTF_GlyphMetrics(TTF_Font *, Uint16, int *, int *, int *, int *, int *);
SDL_Surface *TTF_RenderGlyph_Solid(TTF_Font *, Uint16, SDL_Color);
SDL_Surface *TTF_RenderGlyph_Shaded(TTF_Font *, Uint16, SDL_Color, SDL_Color);
SDL_Surface *TTF_RenderGlyph_Blended(TTF_Font *, Uint16, SDL_Color);
long TTF_FontFaces(const TTF_Font *); int TTF_FontFaceIsFixedWidth(const TTF_Font *);
char *TTF_FontFaceFamilyName(const TTF_Font *); char *TTF_FontFaceStyleName(const TTF_Font *);
TTF_Font *TTF_OpenFont(const char *, int); TTF_Font *TTF_OpenFontIndex(const char *, int, long); void TTF_CloseFont(TTF_Font *);
SDL_Surface *TTF_RenderText_Blended(TTF_Font *, const char *, SDL_Color);
SDL_Surface *TTF_RenderText_Solid(TTF_Font *, const char *, SDL_Color);
SDL_Surface *TTF_RenderText_Shaded(TTF_Font *, const char *, SDL_Color, SDL_Color);
SDL_Surface *TTF_RenderUTF8_Blended(TTF_Font *, const char *, SDL_Color);
SDL_Surface *TTF_RenderUTF8_Solid(TTF_Font *, const char *, SDL_Color);
SDL_Surface *TTF_RenderUTF8_Shaded(TTF_Font *, const char *, SDL_Color, SDL_Color);
SDL_Surface *TTF_RenderUNICODE_Blended(TTF_Font *, const Uint16 *, SDL_Color);
SDL_Surface *TTF_RenderUNICODE_Solid(TTF_Font *, const Uint16 *, SDL_Color);
SDL_Surface *TTF_RenderUNICODE_Shaded(TTF_Font *, const Uint16 *, SDL_Color, SDL_Color);
int TTF_SizeText(TTF_Font *, const char *, int *, int *); int TTF_SizeUTF8(TTF_Font *, const char *, int *, int *);
int TTF_SizeUNICODE(TTF_Font *, const Uint16 *, int *, int *);
int TTF_FontHeight(const TTF_Font *); int TTF_FontAscent(const TTF_Font *); int TTF_FontDescent(const TTF_Font *); int TTF_FontLineSkip(const TTF_Font *);
int TTF_GetFontStyle(const TTF_Font *); void TTF_SetFontStyle(TTF_Font *, int);
}
#endif
