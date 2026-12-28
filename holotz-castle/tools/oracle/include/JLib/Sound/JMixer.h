/* Oracle stand-in for JLib's mixer: no sound. */
#ifndef _JMIXER_INCLUDED
#define _JMIXER_INCLUDED
#include <JLib/Util/JTypes.h>
class JMixer {
 public:
  bool Init(int = 0, int = 0, int = 0, int = 0) { return false; }
  void Destroy() {}
  bool Valid() { return false; }
};
#endif
