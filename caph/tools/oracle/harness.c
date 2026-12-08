/*
 * SPDX-FileCopyrightText: 2026 Libre Arcade contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * Native reference harness around the ORIGINAL Caph 1.1 physics engine.
 *
 * This file is linked against reference/caph-1.1/src/phys.c and
 * reference/caph-1.1/src/maps.c, compiled unchanged (only the optional
 * instrumentation patch in instrument.patch adds counters, see README.md).
 * It drives the engine only through the functions and globals that phys.h
 * and maps.h export, exactly as caph.c does, and writes one JSON line per
 * command to a trace file.
 *
 * Usage: harness <data-dir> <scenario.txt> <trace.jsonl>
 *   data-dir  folder that contains maps/ (reference/caph-1.1/share/caph)
 *
 * Scenario commands (one per line, numbers in hexadecimal float32 bits where
 * a float is expected, so that C and JavaScript start from identical values):
 *   seed <u32>                    srand(seed)
 *   empty <w> <h>                 empty world, map_w = w, map_h = h
 *   load <name.map>               load one historical map (maps_load_this)
 *   reload                        maps_load_this() again (the R key)
 *   insert <flags-hex> <n> <x-bits> <y-bits> ...   phys_alloc + phys_insert
 *   remove_back                   phys_remove_back() (the D / Esc key)
 *   free_all                      phys_free_all() (the editor E key)
 *   pick <x-bits> <y-bits>        phys_pick()
 *   pick_move <x-bits> <y-bits>   phys_pick_move()
 *   pick_detach                   phys_pick_detach()
 *   step <k>                      k calls of phys_update(1/128 s), one trace line each
 *   frame <dt-bits>               one call of phys_update(dt)
 *   dump                          a full trace line
 *   rand_probe <k>                emits the next k values of rand() (consumes them)
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>

#include "caph.h"
#include "phys.h"
#include "maps.h"

/* Globals that caph.c defines in the game; phys.c and maps.c only see their
 * declarations through caph.h. */
int		screen_w = 1024;
int		screen_h = 768;
uint8_t		*screen_pixels;
SDL_Surface	*screen;

/* phys_draw_concave() calls draw_line(); nothing is drawn by the harness. */
void draw_line(const point_t *s, const point_t *e, color_t col)
{
	(void) s; (void) e; (void) col;
}

/* rand() is wrapped at link time (-Wl,--wrap=rand), the engine's code is
 * untouched: the wrapper only counts the calls. */
int __real_rand(void);
static unsigned long	rand_calls;
int __wrap_rand(void)
{
	++rand_calls;
	return __real_rand();
}

#ifdef HARNESS_INSTRUMENTED
extern int phys_trace_cd[];
extern int phys_trace_passes;
#endif

#define PHYS_DELTA	0.0078125f
#define TAB_MAX		8192

typedef struct {
	concave_t	*cx;
	int		id;
	int		ln_prev;
	uint8_t		*torn_prev;
} ent_t;

static ent_t	tab[TAB_MAX];
static int	ntab;
static int	next_id;
static FILE	*out;
static long	cmd_index;
static long	tick;
static char	ev[1 << 16];
static size_t	ev_len;
static char	list_path[512];

static uint32_t fbits(float f)
{
	uint32_t u;
	memcpy(&u, &f, 4);
	return u;
}

static float bitsf(uint32_t u)
{
	float f;
	memcpy(&f, &u, 4);
	return f;
}

static void ev_add(const char *fmt, int a, int b)
{
	char buf[96];
	int n = snprintf(buf, sizeof(buf), fmt, a, b);
	if (ev_len + n + 2 >= sizeof(ev)) return;
	if (ev_len) ev[ev_len++] = ',';
	memcpy(ev + ev_len, buf, n);
	ev_len += n;
	ev[ev_len] = 0;
}

static int link_torn(const link_t *l)
{
	return l->beg == l->end;
}

static void ent_track_links(ent_t *e, int emit)
{
	concave_t *cx = e->cx;
	int i;

	if (cx->ln != e->ln_prev) {
		free(e->torn_prev);
		e->torn_prev = calloc(cx->ln > 0 ? cx->ln : 1, 1);
		for (i = 0; i < cx->ln; ++i)
			e->torn_prev[i] = link_torn(cx->lns + i);
		e->ln_prev = cx->ln;
		return;
	}
	for (i = 0; i < cx->ln; ++i) {
		int t = link_torn(cx->lns + i);
		if (t && !e->torn_prev[i] && emit)
			ev_add("[\"tear\",%d,%d]", e->id, i);
		e->torn_prev[i] = t;
	}
}

static void tab_add(concave_t *cx)
{
	ent_t *e = tab + ntab++;
	e->cx = cx;
	e->id = next_id++;
	e->ln_prev = -1;
	e->torn_prev = NULL;
	ent_track_links(e, 0);
}

static void tab_reset(void)
{
	int i;
	for (i = 0; i < ntab; ++i) free(tab[i].torn_prev);
	ntab = 0;
	next_id = 0;
}

static ent_t *tab_find(const concave_t *cx)
{
	int i;
	for (i = 0; i < ntab; ++i)
		if (tab[i].cx == cx) return tab + i;
	return NULL;
}

/* Objects deleted by the engine (fly-away removal, remove_back) disappear
 * from the list: forget them before any new allocation can reuse the address. */
static void tab_sync(int emit)
{
	concave_t *all = phys_get_all(), *curr;
	int i, j, found;

	for (i = 0; i < ntab; ) {
		found = 0;
		if (all) {
			curr = all;
			do {
				if (curr == tab[i].cx) { found = 1; break; }
				curr = curr->next;
			} while (curr != all);
		}
		if (!found) {
			if (emit) ev_add("[\"del\",%d%.0d]", tab[i].id, 0);
			free(tab[i].torn_prev);
			for (j = i; j < ntab - 1; ++j) tab[j] = tab[j + 1];
			--ntab;
		}
		else ++i;
	}
	for (i = 0; i < ntab; ++i) ent_track_links(tab + i, emit);
}

static void point_ref(const point_t *p, int *obj, int *ptn)
{
	int i;
	for (i = 0; i < ntab; ++i) {
		concave_t *cx = tab[i].cx;
		if (p >= cx->pts && p < cx->pts + cx->pt) {
			*obj = tab[i].id;
			*ptn = (int) (p - cx->pts);
			return;
		}
	}
	*obj = -1;
	*ptn = -1;
}

/* FNV-1a over 32-bit words; the JavaScript side computes the same hash. */
static uint32_t fnv(uint32_t h, uint32_t w)
{
	int k;
	for (k = 0; k < 4; ++k) {
		h ^= (w >> (8 * k)) & 0xff;
		h *= 16777619u;
	}
	return h;
}

static uint32_t state_hash(void)
{
	concave_t *all = phys_get_all(), *curr;
	uint32_t h = 2166136261u;
	int i;

	h = fnv(h, (uint32_t) phys_play_cond);
	h = fnv(h, (uint32_t) phys_fail_cond);
	if (!all) return h;
	curr = all;
	do {
		ent_t *e = tab_find(curr);
		h = fnv(h, (uint32_t) (e ? e->id : -1));
		h = fnv(h, (uint32_t) curr->flags);
		h = fnv(h, (uint32_t) curr->pt);
		h = fnv(h, (uint32_t) curr->ln);
		for (i = 0; i < curr->pt; ++i) {
			h = fnv(h, fbits(curr->pts[i].x));
			h = fnv(h, fbits(curr->pts[i].y));
			h = fnv(h, fbits(curr->last[i].x));
			h = fnv(h, fbits(curr->last[i].y));
		}
		for (i = 0; i < curr->ln; ++i) {
			h = fnv(h, fbits(curr->lns[i].dist));
			h = fnv(h, fbits(curr->lns[i].wght));
			h = fnv(h, (uint32_t) link_torn(curr->lns + i));
		}
		curr = curr->next;
	} while (curr != all);
	return h;
}

static void put_hex_floats(const point_t *p, int n)
{
	int i;
	fputc('"', out);
	for (i = 0; i < n; ++i)
		fprintf(out, "%08x%08x", fbits(p[i].x), fbits(p[i].y));
	fputc('"', out);
}

static void record(const char *cmd, int full)
{
	concave_t *all = phys_get_all(), *curr;
	int first = 1, i;

	tab_sync(1);

	fprintf(out, "{\"i\":%ld,\"c\":\"%s\",\"t\":%ld,\"play\":%d,\"fail\":%d,\"rand\":%lu,\"map\":[%d,%d],\"h\":\"%08x\",\"ev\":[%s]",
		cmd_index, cmd, tick, phys_play_cond, phys_fail_cond, rand_calls,
		map_w, map_h, state_hash(), ev);
#ifdef HARNESS_INSTRUMENTED
	fprintf(out, ",\"cd\":[");
	for (i = 0; i < phys_trace_passes; ++i)
		fprintf(out, "%s%d", i ? "," : "", phys_trace_cd[i]);
	fprintf(out, "]");
#endif
	fprintf(out, ",\"o\":[");
	if (all) {
		curr = all;
		do {
			ent_t *e = tab_find(curr);
			int dyn = !(curr->flags & (CONCAVE_CONST | CONCAVE_PHANTOM));
			fprintf(out, "%s{\"id\":%d,\"f\":\"%08x\",\"n\":%d,\"ln\":%d",
				first ? "" : ",", e ? e->id : -1, curr->flags, curr->pt, curr->ln);
			if (dyn || full) {
				fprintf(out, ",\"p\":");
				put_hex_floats(curr->pts, curr->pt);
				fprintf(out, ",\"l\":");
				put_hex_floats(curr->last, curr->pt);
			}
			if (full) {
				fprintf(out, ",\"k\":[");
				for (i = 0; i < curr->ln; ++i) {
					int bo, bp, eo, ep;
					point_ref(curr->lns[i].beg, &bo, &bp);
					point_ref(curr->lns[i].end, &eo, &ep);
					fprintf(out, "%s[%d,%d,%d,%d,\"%08x\",\"%08x\"]", i ? "," : "",
						bo, bp, eo, ep, fbits(curr->lns[i].dist), fbits(curr->lns[i].wght));
				}
				fprintf(out, "]");
			}
			fprintf(out, "}");
			first = 0;
			curr = curr->next;
		} while (curr != all);
	}
	fprintf(out, "]}\n");
	ev_len = 0;
	ev[0] = 0;
}

static void rebuild_after_load(void)
{
	concave_t *all = phys_get_all(), *curr;

	tab_reset();
	if (!all) return;
	/* File order: the first object read is <all>, the next ones follow
	 * through ->prev (see maps.c, load_map and maps_save). */
	curr = all;
	do {
		tab_add(curr);
		curr = curr->prev;
	} while (curr != all);
}

static void load_map_named(const char *name)
{
	FILE *ls = fopen(list_path, "w");
	if (!ls) { perror(list_path); exit(2); }
	fprintf(ls, "%s\n", name);
	fclose(ls);
	maps_list_load(list_path);
	maps_load_this();
	rebuild_after_load();
}

int main(int argc, char *argv[])
{
	FILE *sc;
	char op[64];
	int had_dump = 0;

	if (argc != 4) {
		fprintf(stderr, "usage: harness <data-dir> <scenario.txt> <trace.jsonl>\n");
		return 2;
	}
	sc = fopen(argv[2], "r");
	if (!sc) { perror(argv[2]); return 2; }
	out = fopen(argv[3], "w");
	if (!out) { perror(argv[3]); return 2; }
	snprintf(list_path, sizeof(list_path), "%s.list", argv[3]);
	if (chdir(argv[1]) != 0) { perror(argv[1]); return 2; }

	/* load_map() prints "Loaded from ..." on stdout: keep it off the trace. */
	setvbuf(stdout, NULL, _IONBF, 0);

	phys_open();
	map_w = 1024;
	map_h = 768;
	/* Prime the accumulator: with no objects this call cannot simulate and
	 * leaves adt == PHYS_DELTA, so that every later phys_update(PHYS_DELTA)
	 * runs exactly one phys_update_all(). */
	phys_update(PHYS_DELTA);

	while (fscanf(sc, "%63s", op) == 1) {
		if (op[0] == '#') {
			int ch;
			while ((ch = fgetc(sc)) != EOF && ch != '\n') ;
			continue;
		}
		++cmd_index;
		if (!strcmp(op, "seed")) {
			unsigned s;
			if (fscanf(sc, "%u", &s) != 1) return 3;
			srand(s);
			continue;
		}
		if (!strcmp(op, "empty")) {
			int w, h;
			if (fscanf(sc, "%d %d", &w, &h) != 2) return 3;
			phys_free_all();
			tab_reset();
			map_w = w;
			map_h = h;
			record("empty", 1);
			continue;
		}
		if (!strcmp(op, "load")) {
			char name[128];
			if (fscanf(sc, "%127s", name) != 1) return 3;
			load_map_named(name);
			record("load", 1);
			continue;
		}
		if (!strcmp(op, "reload")) {
			maps_load_this();
			rebuild_after_load();
			record("reload", 1);
			continue;
		}
		if (!strcmp(op, "insert")) {
			unsigned flags, xb, yb;
			int n, i;
			concave_t *cx;
			if (fscanf(sc, "%x %d", &flags, &n) != 2) return 3;
			tab_sync(1);
			cx = phys_alloc(n);
			cx->flags = (int) flags;
			for (i = 0; i < n; ++i) {
				if (fscanf(sc, "%x %x", &xb, &yb) != 2) return 3;
				cx->pts[i].x = bitsf(xb);
				cx->pts[i].y = bitsf(yb);
			}
			phys_insert(cx);
			tab_add(cx);
			ev_add("[\"ins\",%d%.0d]", tab[ntab - 1].id, 0);
			record("insert", 1);
			continue;
		}
		if (!strcmp(op, "remove_back")) {
			phys_remove_back();
			record("remove_back", 1);
			continue;
		}
		if (!strcmp(op, "free_all")) {
			phys_free_all();
			record("free_all", 1);
			continue;
		}
		if (!strcmp(op, "pick") || !strcmp(op, "pick_move")) {
			unsigned xb, yb;
			if (fscanf(sc, "%x %x", &xb, &yb) != 2) return 3;
			if (op[4] == 0) phys_pick(bitsf(xb), bitsf(yb));
			else phys_pick_move(bitsf(xb), bitsf(yb));
			record(op, 0);
			continue;
		}
		if (!strcmp(op, "pick_detach")) {
			phys_pick_detach();
			record(op, 0);
			continue;
		}
		if (!strcmp(op, "step")) {
			long k, j;
			if (fscanf(sc, "%ld", &k) != 1) return 3;
			for (j = 0; j < k; ++j) {
				phys_update(PHYS_DELTA);
				++tick;
				record("step", 0);
			}
			continue;
		}
		if (!strcmp(op, "frame")) {
			unsigned b;
			if (fscanf(sc, "%x", &b) != 1) return 3;
			phys_update(bitsf(b));
			++tick;
			record("frame", 0);
			continue;
		}
		if (!strcmp(op, "dump")) {
			record("dump", 1);
			had_dump = 1;
			continue;
		}
		if (!strcmp(op, "rand_probe")) {
			int k, j;
			if (fscanf(sc, "%d", &k) != 1) return 3;
			fprintf(out, "{\"i\":%ld,\"c\":\"rand_probe\",\"v\":[", cmd_index);
			for (j = 0; j < k; ++j)
				fprintf(out, "%s%d", j ? "," : "", rand());
			fprintf(out, "]}\n");
			continue;
		}
		fprintf(stderr, "unknown command %s\n", op);
		return 3;
	}
	(void) had_dump;
	fclose(out);
	unlink(list_path);
	return 0;
}
