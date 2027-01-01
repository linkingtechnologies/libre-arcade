/*
 * Senken M0 oracle. Runs the unmodified server rules with a fixed random seed,
 * no network and no clock. Study tool, not part of a port.
 *
 * Copyright (C) 2026 Libre Arcade. GPL-2.0-only, like the folder it is in.
 *
 *   harness SEED TRANSCRIPT < script
 *
 * A script line is a protocol command (see server/PROTOCOL), or:
 *   !days N   advance the game by N days
 *   !dump     ask for the board and every report
 */
#include <fcntl.h>
#include <malloc.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/time.h>
#include <time.h>
#include <unistd.h>

#include "connections.h"
#include "protocol.h"
#include "utils.h"

extern time_t CurrentGameTime;

#ifdef ZERO_HEAP
/*
 * The original reads heap memory that it never wrote, so a game depends on what
 * the allocator left there. Linked with --wrap, every block starts as zeros.
 */
void *__real_malloc(size_t size);

void *__wrap_malloc(size_t size)
{
    void *p = __real_malloc(size);

    if (p) memset(p, 0, malloc_usable_size(p));
    return p;
}

void *__wrap_realloc(void *old, size_t size)
{
    void *p = __wrap_malloc(size);

    if (p && old) {
	size_t keep = malloc_usable_size(old);

	memcpy(p, old, keep < size ? keep : size);
	free(old);
    }
    return p;
}
#endif

static connection_t *conn;

static void grab(connection_t *c, player_t *player, void *rock)
{
    conn = c;
}

static void send_command(const char *text)
{
    char line[1024];

    snprintf(line, sizeof(line), "%s\n", text);
    protocol_handle_line(conn, line);
    connections_flush_all();
}

int main(int argc, char **argv)
{
    char line[1024];
    int days, i, fd;

    if (argc != 3) {
	fprintf(stderr, "usage: harness SEED TRANSCRIPT < script\n");
	return 2;
    }
    setenv("TZ", "UTC0", 1);
    tzset();
    srand(strtoul(argv[1], NULL, 10));

    /* the server writes its replies to a "connection": give it a file */
    fd = open(argv[2], O_RDWR | O_CREAT | O_TRUNC, 0644);
    if (fd < 0 || connections_add(fd)) {
	perror(argv[2]);
	return 1;
    }
    connections_enumerate(&grab, NULL);

    while (fgets(line, sizeof(line), stdin)) {
	line[strcspn(line, "\r\n")] = '\0';
	if (line[0] == '#' || line[0] == '\0') continue;

	if (sscanf(line, "!days %d", &days) == 1) {
	    for (i = 0; i < days; i++) {
		/* what give_time() does in server/main.c, without waiting */
		CurrentGameTime += SECS_IN_DAY;
		pass_time(CurrentGameTime, 0);
		connections_send_to_all("* CURTIME %d\r\n", (int)CurrentGameTime);
	    }
	    connections_flush_all();
	} else if (strcmp(line, "!dump") == 0) {
	    send_command("refreshboard");
	    send_command("stats");
	    send_command("finances");
	    send_command("populationstats");
	    send_command("gethappiness");
	} else {
	    send_command(line);
	}
    }
    return 0;
}
