// SPDX-License-Identifier: GPL-3.0-or-later
//
// Runs Bastet's own chooser on the wells of a file: "well n1 ... n8" lines (well:
// 22 rows of 10, top first; then the numbers random() is to answer) and prints
// the score of every piece and the one GetNext() picks.
#include <cstdio>
#include <cstdlib>
#include <algorithm>
#include <cassert>
#include <bitset>
#include <deque>
#include <string>
#define private public
#include "Well.hpp"
#include "BastetBlockChooser.hpp"
#undef private

// Answers instead of the C library's.
static long answers[8];
static int asked;
extern "C" long random(void) { return answers[asked++]; }

using namespace Bastet;

int main(int argc, char **argv) {
	std::FILE *in = std::fopen(argv[1], "r");
	char cells[256];
	(void) argc;
	while (std::fscanf(in, "%255s", cells) == 1) {
		for (int i = 0; i < 8; i++)
			if (std::fscanf(in, "%ld", &answers[i]) != 1) return 1;
		Well well;
		for (int y = 0; y < 22; y++)
			for (int x = 0; x < 10; x++)
				well._well[y][x] = cells[y * 10 + x] == '#';
		for (int t = 0; t < 7; t++) {
			BestScoreVisitor visitor;
			Searcher searcher(BlockType(t), &well, BlockPosition(), &visitor);
			std::printf("%ld ", visitor.GetScore());
		}
		asked = 0;
		NoPreviewBlockChooser chooser;
		std::printf("| %d\n", int(chooser.GetNext(&well, Queue())));
	}
	return 0;
}
