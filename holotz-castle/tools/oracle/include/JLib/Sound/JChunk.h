/* Oracle stand-in for JLib's sound chunk: no sound. */
#ifndef _JCHUNK_INCLUDED
#define _JCHUNK_INCLUDED
#include <JLib/Util/JTypes.h>
class JChunk {
 public:
  bool LoadWave(const char *) { return false; }
  int Play(int = 0, int = -1, int = -1) { return -1; }
  int FadeIn(int, int = 0, int = -1, int = -1) { return -1; }
  int FadeOut(int) { return 0; }
  int Fading() { return 0; }
  void Halt() {}
  bool IsPlaying() { return false; }
  int Volume(int = -1) { return 0; }
  void Destroy() {}
};
#endif
