/* SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * M0 reference-execution aid (not game code). SDL Asylum 0.3.2 always links -lGL -lGLU, but with the config file's
 * "OpenGL 0" it takes its software (SDL_BlitSurface) path and never calls these functions. The headless harness has no
 * OpenGL, so it links these empty definitions instead. If any of them were ever reached, the run would print it.
 */
#include <stdio.h>
#include <stdlib.h>

#define STUB(name) void name(void) { fprintf(stderr, "gl-stub: %s called\n", #name); abort(); }
STUB(glBegin) STUB(glBindTexture) STUB(glBlendFunc) STUB(glClipPlane) STUB(glColor4f) STUB(glDisable)
STUB(glEnable) STUB(glEnd) STUB(glFrustum) STUB(glGenTextures) STUB(glLoadIdentity) STUB(glMatrixMode)
STUB(glRectf) STUB(glTexCoord2f) STUB(glTexImage2D) STUB(glTexParameteri) STUB(gluBuild2DMipmaps) STUB(gluLookAt)
STUB(glVertex3f) STUB(glViewport)
