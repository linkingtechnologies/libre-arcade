# SPDX-FileCopyrightText: 2026 Libre Arcade contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Pictures of the original board: the xawele script, run by the Tcl/Tk of Python, in one fully transparent window
without a taskbar entry, copied with PrintWindow (Windows only).

    py -3.12 -I tools/oracle/picture.py OUT_FOLDER POSITION..."""
import ctypes
import pathlib
import sys
import tkinter
from ctypes import wintypes

SCRIPT = pathlib.Path(__file__).resolve().parents[2] / 'reference' / 'awele-1.0' / 'xawele'
user32, gdi32 = ctypes.windll.user32, ctypes.windll.gdi32
for function, result in ((user32.GetDC, wintypes.HDC), (gdi32.CreateCompatibleDC, wintypes.HDC),
                         (gdi32.CreateCompatibleBitmap, wintypes.HBITMAP), (gdi32.SelectObject, wintypes.HGDIOBJ)):
    function.restype = result
user32.GetDC.argtypes = [wintypes.HWND]
user32.PrintWindow.argtypes = [wintypes.HWND, wintypes.HDC, wintypes.UINT]
user32.ReleaseDC.argtypes = [wintypes.HWND, wintypes.HDC]
gdi32.CreateCompatibleDC.argtypes = [wintypes.HDC]
gdi32.CreateCompatibleBitmap.argtypes = [wintypes.HDC, ctypes.c_int, ctypes.c_int]
gdi32.SelectObject.argtypes = [wintypes.HDC, wintypes.HGDIOBJ]
gdi32.GetDIBits.argtypes = [wintypes.HDC, wintypes.HBITMAP, wintypes.UINT, wintypes.UINT, ctypes.c_void_p, ctypes.c_void_p, wintypes.UINT]
gdi32.DeleteObject.argtypes = [wintypes.HGDIOBJ]
gdi32.DeleteDC.argtypes = [wintypes.HDC]


class Header(ctypes.Structure):
    _fields_ = [('size', wintypes.DWORD), ('width', wintypes.LONG), ('height', wintypes.LONG), ('planes', wintypes.WORD),
                ('bits', wintypes.WORD), ('rest', wintypes.DWORD * 6)]


def copy(hwnd, width, height):
    """The window as raw BGRX rows, top first."""
    screen = user32.GetDC(None)
    memory = gdi32.CreateCompatibleDC(screen)
    bitmap = gdi32.CreateCompatibleBitmap(screen, width, height)
    gdi32.SelectObject(memory, bitmap)
    user32.PrintWindow(hwnd, memory, 2)
    header = Header(size=40, width=width, height=-height, planes=1, bits=32)
    pixels = ctypes.create_string_buffer(width * height * 4)
    gdi32.GetDIBits(memory, bitmap, 0, height, pixels, ctypes.byref(header), 0)
    gdi32.DeleteObject(bitmap)
    gdi32.DeleteDC(memory)
    user32.ReleaseDC(None, screen)
    return pixels.raw


def main():
    out = pathlib.Path(sys.argv[1])
    root = tkinter.Tk()
    root.withdraw()
    root.overrideredirect(True)  # no frame and no taskbar entry
    root.geometry('+0+0')
    root.attributes('-alpha', 0.0)  # fully transparent: painted like any window, seen by nobody
    tk = root.tk
    tk.createcommand('setlevel', lambda name, awcur: tk.globalsetvar('awcur', awcur))
    tk.call('source', '-encoding', 'iso8859-1', str(SCRIPT))
    tk.eval('.c configure -highlightthickness 0 -borderwidth 0')
    root.deiconify()
    root.update()
    for number, position in enumerate(sys.argv[2:]):
        tk.globalsetvar('awbak', position)
        tk.eval('.status.undo invoke')
        root.update()
        number_of = lambda command: int(tk.eval(command))
        width, height = number_of('winfo width .c'), number_of('winfo height .c')
        left, top = number_of('winfo rootx .c') - number_of('winfo rootx .'), number_of('winfo rooty .c') - number_of('winfo rooty .')
        whole_width, whole_height = number_of('winfo width .'), number_of('winfo height .')
        # the toplevel window holds the picture of its children; the canvas is cut out of it
        raw = copy(int(tk.eval('wm frame .'), 0), whole_width, whole_height)
        rows = b''.join(raw[(y * whole_width + left) * 4:(y * whole_width + left + width) * 4] for y in range(top, top + height))
        rgb = bytearray(width * height * 3)
        rgb[0::3], rgb[1::3], rgb[2::3] = rows[2::4], rows[1::4], rows[0::4]
        (out / f'original-{number}.ppm').write_bytes(b'P6 %d %d 255\n' % (width, height) + bytes(rgb))
        print(number, width, height)
    root.destroy()


if __name__ == '__main__':
    main()
