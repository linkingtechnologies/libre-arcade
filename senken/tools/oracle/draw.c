/*
 * Senken drawing oracle: the unmodified server rules and the unmodified drawing
 * and mouse code of the client in one program, painting into memory. Study tool,
 * not part of a port.
 *
 * Copyright (C) 2026 Libre Arcade. GPL-2.0-only, like the folder it is in.
 *
 *   draw SEED TRANSCRIPT < script
 *
 * The script is the harness's, plus
 *   !draw FILE W H DIRVIEW ZOOM X Y   the server's map, centred on square X,Y
 *   !loaded FILE W H DIRVIEW ZOOM X Y the same map rebuilt as the client builds
 *                                     it from "refreshboard"
 * ZOOM counts steps from the size the client starts with. FILE is a PPM.
 *
 *   !new SX SY             an empty map of our own
 *   !put OBJECT X Y        an object on it, by number
 *   !corner X Y HEIGHT     the height of a corner
 *   !own X Y PLAYER        the owner of a square
 *   !show FILE W H DIRVIEW ZOOM X Y   draw that map
 *   !pick FILE             the squares under a grid of points of the last picture
 *
 * The client's own mouse handlers (src/callbacks.c) work on the server's map,
 * their commands going to the server as the client writes them:
 *
 *   !view W H DIRVIEW ZOOM X Y   what the next pictures show
 *   !shot FILE             draw it, with what the tool has highlighted
 *   !tool N                the tool in hand, as a number or an object's name
 *   !press SX SY           the button, on a point of the last picture
 *   !move SX SY HELD
 *   !release SX SY
 *   !state FILE            add the money, the cost shown and the commands sent
 *   !board FILE            every square of the map, and the money
 *
 * The report windows of the client (src/gtkhelp_reports.c) get their figures from
 * the server as they would, and write them here instead of into GTK lists:
 *   !report FILE           add the finances, statistics, population, goal and mood
 *   !alerts FILE           from now on, add what the client's alert is given, and when
 *   !spot FILE X Y         add the window about a square
 * and the orders of the loan and tax windows, as src/client.c writes them:
 *   !borrow AMOUNT         !payback NUMBER        !tax NAME RATE
 */
#define _GNU_SOURCE
#include <SDL.h>
#include <gtk/gtk.h>

#define main harness_main
#include "harness.c"
#undef main

#include "client.c"

#include "callbacks.h"
#include "map.h"
#include "map_item.h"
#include "screen.h"
#include "sdlwin.h"
#include "sdl.h"
#include "tiles.h"

extern map_t *map;
extern tiles_t *tiles;
extern SDL_Surface *sdlscreen;

void *sdlwin_loadimage(char *filename, int width, int height, int *extra, void *rock);
void sdlwin_clearscreen(void);

int __real_tiles_init(tiles_t **ret, char *spec, tiles_loadimage_func_t *load, void *rock);

/* The server loads no pictures; here it gets the client's loader. */
int __wrap_tiles_init(tiles_t **ret, char *spec, tiles_loadimage_func_t *load, void *rock)
{
    return __real_tiles_init(ret, spec, sdlwin_loadimage, NULL);
}

/* src/callbacks.c's own, renamed where the server has the name too */
extern map_t *client_map;
extern tiles_t *client_tiles;
extern screen_t *screen;
extern client_t *client;
extern player_t *me;
extern display_t display;
extern SDLFont *myfont;
extern int mousepressed;

int debug;

/*
 * The lists of the report windows: each row is written out as it is filled, the
 * money through the original's prettyprint_money() as its columns render it.
 */
static FILE *report_to;
enum { NOTHING, ACCOUNT_ROWS, STAT_ROWS, PEOPLE_ROWS };
static int rows;

static void rec_row(void *list, void *iter, ...)
{
    va_list args;
    char *name = "", *value = "";
    int cell[8] = { 0 };
    int column, i;

    va_start(args, iter);
    /* only the loans have a list of their own here: a number and its words */
    if (list) {
	va_arg(args, int);
	i = va_arg(args, int);
	va_arg(args, int);
	value = va_arg(args, char *);
	va_end(args);
	fprintf(report_to, "loan %d | %s\n", i, value);
	return;
    }
    while ((column = va_arg(args, int)) >= 0) {
	if (column == 0) name = va_arg(args, char *);
	else if (rows == STAT_ROWS) value = va_arg(args, char *);
	else cell[column] = va_arg(args, int);
    }
    va_end(args);
    if (rows == STAT_ROWS) {
	fprintf(report_to, "%s = %s\n", name, value);
	return;
    }
    if (strncmp(name, "---", 3) == 0) return;
    fprintf(report_to, "%s", name);
    for (i = 1; i <= (rows == ACCOUNT_ROWS ? 4 : 5); i++) {
	char money[32];

	if (rows == ACCOUNT_ROWS || i == 2) {
	    fprintf(report_to, " | %s", prettyprint_money(cell[i], money, sizeof(money) - 1));
	} else {
	    fprintf(report_to, " | %d%s", cell[i], (i == 3 || i == 4) ? "%" : "");
	}
    }
    fprintf(report_to, "\n");
}

#define lookup_widget(window, name) ((GtkWidget *)NULL)
#define gtk_list_store_new(...) ((GtkListStore *)NULL)
#define gtk_list_store_append(list, iter) ((void)0)
#define gtk_list_store_set rec_row
#define gtk_tree_view_set_model(view, model) ((void)0)
#define g_object_unref(object) ((void)0)
#define gtk_widget_show(widget) ((void)0)
#include "gtkhelp_reports.c"
#undef gtk_widget_show

static void report(const char *file)
{
    static popreport_data_t people;
    char *goal, *mood;
    int i;

    report_to = fopen(file, "a");
    if (!report_to) {
	perror(file);
	exit(1);
    }
    fprintf(report_to, "finances\n");
    rows = ACCOUNT_ROWS;
    client_getfinances(client, &finances_fillin, NULL, &finances_loan_fillin, report_to);
    fprintf(report_to, "statistics\n");
    rows = STAT_ROWS;
    client_getstats(client, &stats_fillin, NULL);
    fprintf(report_to, "population\n");
    rows = PEOPLE_ROWS;
    memset(&people, 0, sizeof(people));
    client_getpopreport(client, &popreport_fillin, &people);
    for (i = 0; i < 20; i++) display_group(&people.groups[i], i * 5, i * 5 + 5, NULL);
    display_group(&people.totalgroup, -1, -1, NULL);
    goal = client_getgoal(client);
    fprintf(report_to, "goal\n%s\n", goal);
    mood = client_gethappiness(client);
    fprintf(report_to, "mood\n%s\n", mood);
    fprintf(report_to, "taxes\n");
    for (i = 0; i < NUM_TAX_TYPES; i++) {
	fprintf(report_to, "%s = %d\n", tax_types[i], client_gettaxrate(client, tax_types[i]));
    }
    fclose(report_to);
}

static char alerts_file[512];

static void alert(char *message, void *rock)
{
    FILE *out = fopen(alerts_file, "a");

    fprintf(out, "%d %s\n", (int)CurrentGameTime, message);
    fclose(out);
}

/* The server's "* GAMEOVER" lines since `seen`, handed to the client's parser. */
static void read_alerts(int fd, off_t seen)
{
    off_t end = lseek(fd, 0, SEEK_END);
    char *said = malloc(end - seen + 1);
    char *line;

    if (pread(fd, said, end - seen, seen) != end - seen) exit(1);
    said[end - seen] = '\0';
    for (line = strtok(said, "\r\n"); line; line = strtok(NULL, "\r\n")) {
	if (strncmp(line, "* GAMEOVER ", 11) == 0) parse_data(client, line + 2, NULL);
    }
    free(said);
}

static map_t *shown;
static screen_t *view;

static map_t *made;

/* One property of a square of our own map, set the way the client sets it. */
static void make(int x, int y, int height, int owner)
{
    mapspot_t s;

    s.mapobj = 255;
    s.height = height;
    s.owner = owner;
    s.extra = 255;
    map_set_spot(made, NULL, x, y, 0, 1, &s);
}

static void pick(const char *file)
{
    FILE *out = fopen(file, "w");
    int sx, sy, x, y;

    if (!out) {
	perror(file);
	exit(1);
    }
    for (sy = 3; sy < sdlscreen->h; sy += 29) {
	for (sx = 5; sx < sdlscreen->w; sx += 37) {
	    screen_to_mapcoord(view, sx, sy, &x, &y);
	    fprintf(out, "%d %d %d %d\n", sx, sy, x, y);
	}
    }
    fclose(out);
}

static int spot(int x, int y, void *rock)
{
    int sx, sy;

    if (screen_is_square_viewable(view, x, y, &sx, &sy)) {
	sdlwin_draw_spot(&display, shown, me, view, tiles, 1, x, y, sx, sy);
    }
    return 0;
}

static void draw(const char *file, int w, int h, int dirview, int zoom, int x, int y)
{
    FILE *out;
    int i, sx, sy;
    int sizex = map_get_sizex(shown);
    int sizey = map_get_sizey(shown);

    display.view = GAMEVIEW_NORMAL;
    display.grid = 1;
    display.showbuildings = 1;

    if (sdlscreen) SDL_FreeSurface(sdlscreen);
    sdlscreen = SDL_CreateRGBSurface(SDL_SWSURFACE, w, h, 32, 0xff0000, 0xff00, 0xff, 0);

    screen_init(&view);
    screen_setmap(view, shown);
    screen_setsize(view, w, h);
    screen_rotate(view, dirview);
    for (i = 0; i < zoom; i++) screen_zoom(view, 1);
    for (i = 0; i > zoom; i--) screen_zoom(view, -1);

    /* recenter_screen() of src/callbacks.c */
    mapcoord_to_screen(view, sizex, sizey, x, y, &sx, &sy);
    sy -= screen_tileheight(view) * map_get_height(shown, x, y);
    sx -= w / 2;
    sy -= h / 2;
    screen_keep_in_bounds(view, sizex, sizey, &sx, &sy);
    screen_set_position(view, sx, sy);

    /* draw_grid() of src/callbacks.c */
    screen_viewarea_clear(view);
    sdlwin_clearscreen();
    screen_map_iterate(view, &spot, NULL);

    out = fopen(file, "wb");
    if (!out) {
	perror(file);
	exit(1);
    }
    fprintf(out, "P6\n%d %d\n255\n", w, h);
    for (sy = 0; sy < h; sy++) {
	Uint32 *row = (Uint32 *)((Uint8 *)sdlscreen->pixels + sy * sdlscreen->pitch);

	for (sx = 0; sx < w; sx++) {
	    fputc((row[sx] >> 16) & 255, out);
	    fputc((row[sx] >> 8) & 255, out);
	    fputc(row[sx] & 255, out);
	}
    }
    fclose(out);
}

static FILE *sent_to_client;	/* the replies the client reads back */
static char replies[1 << 16];
static size_t replies_length;
static char sent[1 << 20];	/* every command since the last !state */

/* A question of a report window, whose whole answer the client reads. */
static int asks(const char *line)
{
    return strncmp(line, "FINANCES", 8) == 0 || strncmp(line, "STATS", 5) == 0
	|| strncmp(line, "SPOTINFO", 8) == 0
	|| strncmp(line, "POPULATIONSTATS", 15) == 0 || strncmp(line, "GET", 3) == 0;
}

/* One line from client_write(): give it to the server, keep its last answer. */
static ssize_t to_server(void *cookie, const char *bytes, size_t length)
{
    static char line[4096];
    static size_t used;
    static off_t seen;
    char answer[1 << 16];
    ssize_t got;
    size_t i;
    int fd = *(int *)cookie;

    for (i = 0; i < length; i++) {
	if (bytes[i] == '\r') continue;
	if (bytes[i] != '\n') {
	    line[used++] = bytes[i];
	    continue;
	}
	line[used] = '\0';
	used = 0;
	/* the orders, not the questions of the report windows */
	if (!asks(line)) {
	    strcat(sent, line);
	    strcat(sent, "\n");
	}
	seen = lseek(fd, 0, SEEK_END);
	send_command(line);
	/* the answer is the last line the server wrote */
	got = pread(fd, answer, sizeof(answer) - 1, seen);
	if (got < 0) got = 0;
	answer[got] = '\0';
	if (asks(line)) {
	    if ((size_t)got >= sizeof(replies)) exit(1);
	    memcpy(replies, answer, got);
	    replies_length = got;
	} else {
	    char *last = answer;
	    char *p;

	    for (p = answer; *p; p++) {
		if (*p == '\n' && p[1]) last = p + 1;
	    }
	    snprintf(replies, sizeof(replies), "%s", last);
	    replies_length = strlen(replies);
	}
    }
    return length;
}

static ssize_t from_server(void *cookie, char *bytes, size_t length)
{
    size_t n = replies_length < length ? replies_length : length;

    memcpy(bytes, replies, n);
    memmove(replies, replies + n, replies_length - n);
    replies_length -= n;
    return n;
}

static void grab_player(connection_t *c, player_t *player, void *rock)
{
    me = player;
}

/* Everything the handlers expect the client to have set up. */
static void start_client(int *fd)
{
    cookie_io_functions_t io = { from_server, to_server, NULL, NULL };

    connections_enumerate(&grab_player, NULL);
    client = calloc(1, sizeof(*client));
    client->stream = fopencookie(fd, "r+", io);
    setvbuf(client->stream, NULL, _IONBF, 0);
    client->alert_func = alert;
    client->me = me;
    client->map = map;
    client_map = map;
    client_tiles = tiles;
    myfont = load_fixed_font("../img/f_small_green.bmp", 32, 96, 8);
    if (!myfont) {
	fprintf(stderr, "no font\n");
	exit(1);
    }
}

static void button(int sx, int sy, int press)
{
    GdkEventButton event;

    memset(&event, 0, sizeof(event));
    event.button = 1;
    event.x = sx;
    event.y = sy;
    if (press) on_maindrawingarea_button_press_event(NULL, &event, NULL);
    else on_maindrawingarea_button_release_event(NULL, &event, NULL);
}

static void motion(int sx, int sy, int held)
{
    GdkEventMotion event;

    memset(&event, 0, sizeof(event));
    event.x = sx;
    event.y = sy;
    event.state = held ? GDK_BUTTON1_MASK : 0;
    on_maindrawingarea_motion_notify_event(NULL, &event, NULL);
}

static FILE *append(const char *file)
{
    FILE *out = fopen(file, "a");

    if (!out) {
	perror(file);
	exit(1);
    }
    return out;
}

static void state(const char *file)
{
    FILE *out = append(file);

    fprintf(out, "money %d cost %d\n%s", player_getmoney(me), display.selected_cost, sent);
    sent[0] = '\0';
    fclose(out);
}

static void board(const char *file)
{
    FILE *out = append(file);
    int x, y;

    fprintf(out, "money %d\n", player_getmoney(me));
    for (y = 0; y < map_get_sizey(map); y++) {
	for (x = 0; x < map_get_sizex(map); x++) {
	    mapspot_t spot;

	    map_get_spot(map, x, y, &spot);
	    fprintf(out, "%d %d %d %d\n", spot.mapobj, spot.height, spot.owner, spot.extra);
	}
    }
    fclose(out);
}

/* What parse_data() of src/client.c does with a whole board. */
static map_t *loaded_map(void)
{
    map_t *ret;
    int x, y;

    map_init(tiles, map_get_sizex(map), map_get_sizey(map), map_item_emptytype(), &ret);
    for (y = 0; y < map_get_sizey(map); y++) {
	for (x = 0; x < map_get_sizex(map); x++) {
	    mapspot_t sent, got;

	    /* showboard() of server/protocol.c, then src/client.c */
	    map_get_spot(map, x, y, &sent);
	    map_string2spot(map_spot2string(&sent), &got);
	    map_set_spot(ret, NULL, x, y, 0, 1, &got);
	}
    }
    return ret;
}

int main(int argc, char **argv)
{
    char line[1024], file[512], name[64];
    int days, i, fd, w, h, dirview, zoom, x, y;
    int vw = 0, vh = 0, vdir = 0, vzoom = 0, vx = 0, vy = 0;

    if (argc != 3) {
	fprintf(stderr, "usage: draw SEED TRANSCRIPT < script\n");
	return 2;
    }
    setenv("TZ", "UTC0", 1);
    tzset();
    srand(strtoul(argv[1], NULL, 10));
    /* the font is converted to the format of a screen, so there must be one */
    setenv("SDL_VIDEODRIVER", "dummy", 1);
    if (SDL_Init(SDL_INIT_VIDEO) < 0 || !SDL_SetVideoMode(16, 16, 32, 0)) {
	fprintf(stderr, "SDL: %s\n", SDL_GetError());
	return 1;
    }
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
		off_t seen;

		connections_flush_all();
		seen = lseek(fd, 0, SEEK_END);
		CurrentGameTime += SECS_IN_DAY;
		pass_time(CurrentGameTime, 0);
		connections_send_to_all("* CURTIME %d\r\n", (int)CurrentGameTime);
		connections_flush_all();
		if (alerts_file[0]) read_alerts(fd, seen);
	    }
	} else if (sscanf(line, "!report %511s", file) == 1) {
	    if (!client) start_client(&fd);
	    report(file);
	} else if (sscanf(line, "!spot %511s %d %d", file, &x, &y) == 3) {
	    if (!client) start_client(&fd);
	    report_to = append(file);
	    fprintf(report_to, "spot %d %d\n", x, y);
	    /* two columns of words, written as the statistics are */
	    rows = STAT_ROWS;
	    update_info_window(NULL, client, x, y);
	    fclose(report_to);
	} else if (sscanf(line, "!borrow %d", &x) == 1) {
	    if (!client) start_client(&fd);
	    client_borrow(client, x);
	} else if (sscanf(line, "!payback %d", &x) == 1) {
	    if (!client) start_client(&fd);
	    client_payoff_loan(client, x);
	} else if (sscanf(line, "!tax %63s %d", name, &x) == 2) {
	    if (!client) start_client(&fd);
	    client_settaxrate(client, name, x);
	} else if (sscanf(line, "!alerts %511s", file) == 1) {
	    if (!client) start_client(&fd);
	    strcpy(alerts_file, file);
	} else if (sscanf(line, "!draw %511s %d %d %d %d %d %d",
			  file, &w, &h, &dirview, &zoom, &x, &y) == 7) {
	    shown = map;
	    draw(file, w, h, dirview, zoom, x, y);
	} else if (sscanf(line, "!loaded %511s %d %d %d %d %d %d",
			  file, &w, &h, &dirview, &zoom, &x, &y) == 7) {
	    shown = loaded_map();
	    draw(file, w, h, dirview, zoom, x, y);
	} else if (sscanf(line, "!new %d %d", &x, &y) == 2) {
	    map_init(tiles, x, y, map_item_emptytype(), &made);
	} else if (sscanf(line, "!put %63s %d %d", name, &x, &y) == 3) {
	    map_set_type(made, x, y, atoi(name), 1);
	} else if (sscanf(line, "!corner %d %d %d", &x, &y, &h) == 3) {
	    make(x, y, h, 7);
	} else if (sscanf(line, "!own %d %d %d", &x, &y, &h) == 3) {
	    make(x, y, 255, h);
	} else if (sscanf(line, "!show %511s %d %d %d %d %d %d",
			  file, &w, &h, &dirview, &zoom, &x, &y) == 7) {
	    shown = made;
	    draw(file, w, h, dirview, zoom, x, y);
	} else if (sscanf(line, "!pick %511s", file) == 1) {
	    pick(file);
	} else if (sscanf(line, "!view %d %d %d %d %d %d", &vw, &vh, &vdir, &vzoom, &vx, &vy) == 6) {
	    if (!client) start_client(&fd);
	} else if (sscanf(line, "!shot %511s", file) == 1) {
	    shown = map;
	    draw(file, vw, vh, vdir, vzoom, vx, vy);
	    screen = view;
	} else if (sscanf(line, "!tool %63s", name) == 1) {
	    /* picking another tool from the menu: the pointer has left the map,
	     * which releases the button; start from an unmarked map */
	    mousepressed = 0;
	    display.selected_cost = 0;
	    map_temporary_reset(map);
	    display.height_change_list = NULL;
	    display.activity = (name[0] == '-' || (name[0] >= '0' && name[0] <= '9'))
		? atoi(name) : map_item_name2obj(name);
	} else if (sscanf(line, "!press %d %d", &x, &y) == 2) {
	    button(x, y, 1);
	} else if (sscanf(line, "!move %d %d %d", &x, &y, &h) == 3) {
	    motion(x, y, h);
	} else if (sscanf(line, "!release %d %d", &x, &y) == 2) {
	    button(x, y, 0);
	} else if (sscanf(line, "!state %511s", file) == 1) {
	    state(file);
	} else if (sscanf(line, "!board %511s", file) == 1) {
	    board(file);
	} else {
	    send_command(line);
	}
    }
    return 0;
}
