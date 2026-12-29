/* SPDX-License-Identifier: GPL-2.0-or-later
 *
 * The oracle is built with audio on, because one line of twind.c reads
 * "if (game.audio_enabled)" followed by an #ifndef NOAUDIO block: building
 * with NOAUDIO would change which statement the "if" guards.
 */
typedef struct Mix_Music Mix_Music;
typedef struct Mix_Chunk Mix_Chunk;
#define AUDIO_S16 0x8010

int Mix_OpenAudio(int rate, Uint16 format, int channels, int buffers);
void Mix_CloseAudio(void);
char *Mix_GetError(void);
Mix_Music *Mix_LoadMUS(const char *file);
Mix_Chunk *Mix_LoadWAV(const char *file);
void Mix_FreeMusic(Mix_Music *music);
int Mix_PlayMusic(Mix_Music *music, int loops);
int Mix_FadeInMusic(Mix_Music *music, int loops, int ms);
int Mix_HaltMusic(void);
void Mix_PauseMusic(void);
void Mix_ResumeMusic(void);
int Mix_PlayChannel(int channel, Mix_Chunk *chunk, int loops);
int Mix_Volume(int channel, int volume);
int Mix_VolumeMusic(int volume);
