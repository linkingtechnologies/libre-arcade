/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * The smallest window manager. The original waits, after opening its window, for an event that
 * only arrives when a window manager is running; a bare virtual display has none.
 */
#include <X11/Xlib.h>
int main(void) {
    Display *d = XOpenDisplay(0);
    if (!d) return 1;
    XSelectInput(d, DefaultRootWindow(d), SubstructureRedirectMask);
    for (;;) {
        XEvent e;
        XNextEvent(d, &e);
        if (e.type == MapRequest) {
            XMapWindow(d, e.xmaprequest.window);
        } else if (e.type == ConfigureRequest) {
            XConfigureRequestEvent *c = &e.xconfigurerequest;
            XWindowChanges w = { c->x, c->y, c->width, c->height, c->border_width, c->above, c->detail };
            XConfigureWindow(d, c->window, c->value_mask, &w);
        }
    }
}
