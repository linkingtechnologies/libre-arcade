/* Oracle stand-in for SDL_image: see stubs.cc. */
#ifndef ORACLE_SDL_IMAGE_H
#define ORACLE_SDL_IMAGE_H
#include <SDL.h>
extern "C" {
SDL_Surface *IMG_Load(const char *);
SDL_Surface *IMG_Load_RW(SDL_RWops *, int);
}
#define IMG_GetError SDL_GetError
#endif
