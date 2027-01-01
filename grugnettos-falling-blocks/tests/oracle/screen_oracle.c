/* SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Runs the original game loop (game.c, board.c, shapes.c) and its own drawing
 * code (curses.c) on scripted input, and prints the screen before each input.
 * The timer is game.c's own calls on a clock that the input moves; the network
 * and the robot process are stubbed out. In a game for two the packets from the
 * other player come from the input too ("O type a b"), and the junk sent to
 * them is printed as "SENT n".
 *
 * usage: netris_screen <seed> [2] < inputs     (inputs: see ../replay.mjs)
 */
#include "netris.h"
#include <stdarg.h>
#include <stdlib.h>
#include <string.h>
#include <netinet/in.h>

char *version_string = "0.52"; /* reference/netris/VERSION */
int stdscr;

static char cells[24][81], colors[24][81];
static int cursorY, cursorX, attribute;

int move(int y, int x) { cursorY = y; cursorX = x; return 0; }
int attrset(int a) { attribute = a; return 0; }
int addch(int c)
{
	if (cursorY >= 0 && cursorY < 24 && cursorX >= 0 && cursorX < 80) {
		cells[cursorY][cursorX] = c;
		colors[cursorY][cursorX] = '0' + attribute;
	}
	cursorX++;
	return 0;
}
int addstr(const char *s) { while (*s) addch(*s++); return 0; }
int printw(const char *format, ...)
{
	char text[200];
	va_list args;

	va_start(args, format);
	vsnprintf(text, sizeof text, format, args);
	va_end(args);
	return addstr(text);
}
int clrtoeol(void)
{
	int x;

	for (x = cursorX; x < 80; x++) {
		cells[cursorY][x] = ' ';
		colors[cursorY][x] = '0';
	}
	return 0;
}

/* A virtual clock in microseconds, and util.c SetITimer on top of it. */
static long long now_, due, until;
static long period;
static int armed;

long SetITimer(long interval, long value)
{
	long left = armed ? due - now_ : 0;

	period = interval;
	armed = value > 0;
	due = now_ + value;
	return left;
}

static void dump(void)
{
	int y;

	printf("SCREEN\n@%lld\n", now_);
	for (y = 0; y < 24; y++)
		puts(cells[y]);
	for (y = 0; y < 24; y++)
		puts(colors[y]);
}

/* curses.c is compiled with -Dtime=fake_time, so its clock never moves. */
time_t fake_time(time_t *t) { if (t) *t = 0; return 0; }

MyEventType WaitMyEvent(MyEvent *event, int mask)
{
	char line[128];

	dump();
	for (;;) {
		if (armed && due <= until) {
			now_ = due;
			if (period > 0)
				due += period;
			else
				armed = 0;
			return E_alarm;
		}
		if (now_ < until)
			now_ = until;
		if (!fgets(line, sizeof line, stdin))
			exit(0);
		line[strcspn(line, "\n")] = 0;
		if (line[0] == 'W') {
			until = now_ + atoll(line + 1);
		} else if (line[0] == 'M') {
			Message(line + 1);
		} else if (line[0] == 'O') {
			static netint2 data[2];
			int type, a = 0, b = 0;

			sscanf(line + 1, "%d %d %d", &type, &a, &b);
			data[0] = hton2(a);
			data[1] = hton2(b);
			event->u.net.type = type;
			event->u.net.size = sizeof data;
			event->u.net.data = (void *)data;
			return E_net;
		} else if (line[0] == 'R') {
			robotEnable = 1;
			ShowDisplayInfo();
			robotEnable = 0;
		} else {
			event->u.key = line[1];
			return E_key;
		}
	}
}

void ResetBaseTime(void) {}
void AtExit(void (*handler)(void)) {}
void AddEventGen(EventGenRec *gen) {}
void RemoveEventGen(EventGenRec *gen) {}
void BlockSignals(MySigSet *saved, ...) {}
void RestoreSignals(MySigSet *saved, MySigSet *set) {}
int MyRead(int fd, void *data, int len) { return 0; }
void CheckNetConn(void) {}
void SendPacket(NetPacketType type, int size, void *data)
{
	if (type == NP_giveJunk)
		printf("SENT %d\n", ntoh2(*(netint2 *)data));
}
void RobotCmd(int flush, char *format, ...) {}
void RobotTimeStamp(void) {}
void InitRobot(char *program) {}
void InitNet(void) {}
void InitiateConnection(char *host, char *port) {}
void WaitForConnection(char *port) {}
void InitUtil(void) {}
void Usage(void) {}
void Rules(void) {}
void DistInfo(void) {}
void fatal(char *message) { exit(1); }

int main(int argc, char **argv)
{
	int y;

	for (y = 0; y < 24; y++) {
		memset(cells[y], ' ', 80);
		memset(colors[y], '0', 80);
	}
	setenv("TERM", "dumb", 1);
	setenv("TZ", "UTC", 1);
	colorEnable = standoutEnable = 1;
	MapKeys(DEFAULT_KEYS);
	initSeed = atoi(argv[1]);
	SRandom(initSeed);
	stepDownInterval = DEFAULT_INTERVAL;
	game = argc > 2 ? GT_classicTwo : GT_onePlayer;
	if (game == GT_classicTwo) {
		strcpy(opponentName, "bcts");
		strcpy(opponentHost, "localhost");
		opponentFlags = SCF_usingRobot;
	}
	InitScreens();
	OneGame(0, game == GT_classicTwo ? 1 : -1);
	return 0;
}
