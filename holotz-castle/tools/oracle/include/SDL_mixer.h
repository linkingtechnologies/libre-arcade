/* Oracle stand-in for SDL_mixer: channels on the virtual clock, every change
 * noted and nothing heard. See stubs.cc. */
#ifndef ORACLE_SDL_MIXER_H
#define ORACLE_SDL_MIXER_H
#include <SDL.h>
typedef struct Mix_Chunk { int allocated; Uint8 *abuf; Uint32 alen; Uint8 volume; } Mix_Chunk;
#define MIX_DEFAULT_FREQUENCY 22050
#define MIX_DEFAULT_FORMAT AUDIO_S16SYS
#define MIX_DEFAULT_CHANNELS 2
#define MIX_MAX_VOLUME 128
#define MIX_CHANNELS 8
typedef enum { MIX_NO_FADING, MIX_FADING_OUT, MIX_FADING_IN } Mix_Fading_State;
#define Mix_GetError SDL_GetError
#define Mix_LoadWAV(file) Oracle_LoadWAV(file)
#define Mix_PlayChannel(c, k, l) Mix_PlayChannelTimed(c, k, l, -1)
#define Mix_FadeInChannel(c, k, l, ms) Mix_FadeInChannelTimed(c, k, l, ms, -1)
extern "C" {
int Mix_OpenAudio(int, Uint16, int, int); void Mix_CloseAudio(void); int Mix_AllocateChannels(int); int Mix_QuerySpec(int *, Uint16 *, int *);
Mix_Chunk *Oracle_LoadWAV(const char *); void Mix_FreeChunk(Mix_Chunk *);
int Mix_PlayChannelTimed(int, Mix_Chunk *, int, int); int Mix_FadeInChannelTimed(int, Mix_Chunk *, int, int, int);
int Mix_FadeOutChannel(int, int); int Mix_HaltChannel(int); void Mix_Pause(int); void Mix_Resume(int); int Mix_Paused(int);
int Mix_Playing(int); int Mix_Fading(int); Mix_Chunk *Mix_GetChunk(int); const SDL_version *Mix_Linked_Version(void); int Mix_Volume(int, int); int Mix_VolumeChunk(Mix_Chunk *, int); int Mix_ExpireChannel(int, int);
}
#endif
