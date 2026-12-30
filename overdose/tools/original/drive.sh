#!/bin/sh
# drive.sh GAME_DIR OUT_DIR STEPS
#
# Boot the original Overdose in FS-UAE (A1200, the AROS ROM built into FS-UAE) on a
# virtual display, run the STEPS file and stop what was started. See README.md.
#
# GAME_DIR  holds Overdose and Overdose.Scores, from reference/overdose.lha
# OUT_DIR   receives the screen dumps (XWD), times.txt and the emulator's output
# STEPS     shell lines using: home, goto X Y, click [seconds], press KEY,
#           shot NAME, sleep
# AUDIO=1   also writes what the emulator plays to OUT_DIR/audio.wav
set -u
game=$1 out=$2 steps=$3
emu=${EMU_ROOT:-$HOME/overdose-m0/root}
work=$(mktemp -d)
mkdir -p "$work/hd/s" "$work/base" "$out"
cp "$game/Overdose" "$game/Overdose.Scores" "$work/hd/"
printf 'Overdose\n' > "$work/hd/s/startup-sequence"
export LD_LIBRARY_PATH="$emu/usr/lib/x86_64-linux-gnu:$emu/lib/x86_64-linux-gnu:$emu/usr/lib/x86_64-linux-gnu/pulseaudio"
export DISPLAY=:77 LIBGL_ALWAYS_SOFTWARE=1 SDL_AUDIODRIVER=dummy ALSOFT_DRIVERS=null
if [ -n "${AUDIO:-}" ]; then
  printf '[wave]\nfile = %s\n' "$out/audio.wav" >"$work/alsoft.conf"
  export ALSOFT_DRIVERS=wave ALSOFT_CONF="$work/alsoft.conf"
fi
Xvfb :77 -screen 0 800x600x24 -nolisten tcp >/dev/null 2>&1 &
xpid=$!
sleep 1
"$emu/usr/bin/fs-uae" --base_dir="$work/base" --kickstart_file=internal --amiga_model=A1200 \
  --hard_drive_0="$work/hd" --fullscreen=0 --window_width=752 --window_height=572 \
  --initial_input_grab=1 --zoom=full --texture_filter=nearest >"$out/fs-uae.txt" 2>&1 &
upid=$!

shot() { echo "$1 $(date +%s.%N)" >>"$out/times.txt"; xwd -root -silent >"$out/$1.xwd"; }

# one mouse report is clipped at about 120 counts, so long moves go in steps of 80
clip() { if [ "$1" -gt 80 ]; then echo 80; elif [ "$1" -lt -80 ]; then echo -80; else echo "$1"; fi; }
move() {
  mx=$1 my=$2
  while [ "$mx" -ne 0 ] || [ "$my" -ne 0 ]; do
    sx=$(clip "$mx") sy=$(clip "$my")
    xdotool mousemove_relative -- "$sx" "$sy"
    sleep 0.08
    mx=$((mx - sx)) my=$((my - sy))
  done
  sleep 0.3
}
# home pushes the pointer into the top left limit, (8, 8); one count is one Amiga pixel
home() { for i in 1 2 3 4 5 6 7 8; do xdotool mousemove_relative -- -200 -200; sleep 0.08; done; sleep 0.3; px=8 py=8; }
goto() { move $(($1 - px)) $(($2 - py)); px=$1 py=$2; }
click() { xdotool mousedown 1; sleep "${1:-0.12}"; xdotool mouseup 1; sleep 0.5; }
press() { xdotool keydown "$1"; sleep 0.2; xdotool keyup "$1"; sleep 0.5; }

sleep 11
win=$(xdotool search --pid "$upid" 2>/dev/null | tail -1)
[ -n "$win" ] && xdotool mousemove --window "$win" 376 286
. "$steps"

kill "$upid" 2>/dev/null
sleep 1
kill "$xpid" 2>/dev/null
rm -rf "$work"
