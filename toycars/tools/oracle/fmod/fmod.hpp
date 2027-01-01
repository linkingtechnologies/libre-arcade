// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// A stand-in for FMOD, written from the calls Toy Cars makes. It plays nothing: it writes each call, with its
// arguments, to the file TOYCARS_SOUND (opened by hook.cpp), so that the port's sounds can be compared with them.
// It is not FMOD and holds none of it.
#ifndef TOYCARS_FMOD_STAND_IN
#define TOYCARS_FMOD_STAND_IN

#include <stdio.h>

extern FILE *toycars_sound;

enum FMOD_RESULT { FMOD_OK, FMOD_ERR_INVALID_HANDLE };
enum FMOD_MODE { FMOD_LOOP_NORMAL = 2, FMOD_2D = 8, FMOD_3D = 16, FMOD_CREATESTREAM = 128, FMOD_SOFTWARE = 64 };
enum { FMOD_CHANNEL_FREE = -1, FMOD_INIT_NORMAL = 0, FMOD_VERSION = 0x00040000 };
struct FMOD_VECTOR { float x, y, z; };
inline int operator|(FMOD_MODE a, FMOD_MODE b) { return (int)a | (int)b; }

#define TOYCARS_SOUND_LOG(...) do { if (toycars_sound) fprintf(toycars_sound, __VA_ARGS__); } while (0)

namespace FMOD {

class Sound {
 public:
  char name[64];
  FMOD_RESULT set3DMinMaxDistance(float min, float max) {
    TOYCARS_SOUND_LOG("[\"distance\",\"%s\",%.9g,%.9g]\n", name, min, max);
    return FMOD_OK;
  }
  FMOD_RESULT setMode(int mode) {
    TOYCARS_SOUND_LOG("[\"mode\",\"%s\",%d]\n", name, mode);
    return FMOD_OK;
  }
  FMOD_RESULT setVariations(float frequency, float volume, float pan) {
    TOYCARS_SOUND_LOG("[\"variations\",\"%s\",%.9g,%.9g,%.9g]\n", name, frequency, volume, pan);
    return FMOD_OK;
  }
  FMOD_RESULT release() { return FMOD_OK; }
};

class Channel {
 public:
  int id;
  FMOD_RESULT set3DAttributes(const FMOD_VECTOR *p, const FMOD_VECTOR *v) {
    TOYCARS_SOUND_LOG("[\"at\",%d,%.9g,%.9g,%.9g,%.9g]\n", id, p->x, p->y, v->x, v->y);
    return FMOD_OK;
  }
  FMOD_RESULT setFrequency(float hz) {
    TOYCARS_SOUND_LOG("[\"frequency\",%d,%.9g]\n", id, hz);
    return FMOD_OK;
  }
  FMOD_RESULT setVolume(float volume) {
    TOYCARS_SOUND_LOG("[\"volume\",%d,%.9g]\n", id, volume);
    return FMOD_OK;
  }
  FMOD_RESULT setPaused(bool paused) {
    TOYCARS_SOUND_LOG("[\"paused\",%d,%d]\n", id, paused ? 1 : 0);
    return FMOD_OK;
  }
  FMOD_RESULT setPriority(int) { return FMOD_OK; }
  FMOD_RESULT getIndex(int *index) { *index = id; return FMOD_OK; }
  FMOD_RESULT isPlaying(bool *playing) { *playing = false; return FMOD_OK; }
  FMOD_RESULT stop() { return FMOD_OK; }
};

class System {
 public:
  int channels;
  System() : channels(0) {}
  FMOD_RESULT getVersion(unsigned int *version) { *version = FMOD_VERSION; return FMOD_OK; }
  FMOD_RESULT init(int, int, void *) { return FMOD_OK; }
  FMOD_RESULT createSound(const char *file, int mode, void *, Sound **sound) {
    *sound = new Sound;
    snprintf((*sound)->name, sizeof (*sound)->name, "%s", file);
    TOYCARS_SOUND_LOG("[\"sound\",\"%s\",%d]\n", file, mode);
    return FMOD_OK;
  }
  FMOD_RESULT playSound(int, Sound *sound, bool paused, Channel **channel) {
    *channel = new Channel;  // never freed: a channel outlives nothing in a recording
    (*channel)->id = channels++;
    TOYCARS_SOUND_LOG("[\"play\",%d,\"%s\",%d]\n", (*channel)->id, sound->name, paused ? 1 : 0);
    return FMOD_OK;
  }
  FMOD_RESULT set3DListenerAttributes(int, const FMOD_VECTOR *p, const FMOD_VECTOR *v, const FMOD_VECTOR *forward,
                                      const FMOD_VECTOR *) {
    TOYCARS_SOUND_LOG("[\"ear\",%.9g,%.9g,%.9g,%.9g,%.9g,%.9g]\n", p->x, p->y, v->x, v->y, forward->x, forward->y);
    return FMOD_OK;
  }
  FMOD_RESULT update() { return FMOD_OK; }
  FMOD_RESULT close() { return FMOD_OK; }
  FMOD_RESULT release() { return FMOD_OK; }
};

inline FMOD_RESULT System_Create(System **system) { *system = new System; return FMOD_OK; }

}  // namespace FMOD
#endif
