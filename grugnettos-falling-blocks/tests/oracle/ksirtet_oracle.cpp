// SPDX-License-Identifier: GPL-3.0-or-later
//
// Frame for KSirtet's own code: just enough of its classes, without Qt and KDE,
// for the functions of its sources, which ksirtet.mjs pastes unchanged where
// the markers are. Reads "form board" lines (board: 22 rows of 10, floor first)
// and prints the score of every try of the AI and the one it keeps.
#include <cstdio>
#include <cstring>
#include <vector>

typedef unsigned int uint;
#define TRUE true
#define FALSE false
#define ASSERT(x) ((void)0)
#define QMIN(a, b) ((a) < (b) ? (a) : (b))
#define QMAX(a, b) ((a) > (b) ? (a) : (b))

template <class T> struct QArray {
	std::vector<T> a;
	QArray() {}
	QArray(uint n) : a(n) {}
	T &operator[](uint i) { return a[i]; }
	const T &operator[](uint i) const { return a[i]; }
	uint size() const { return a.size(); }
	void resize(uint n) { a.resize(n); }
	void fill(const T &v) { a.assign(a.size(), v); }
	QArray<T> copy() const { return *this; }
};

/*MATRIX*/

struct Block {
	uint value;
	Block(uint v = 0) : value(v) {}
	void move(int, int) {}
};

struct Piece {
	struct BlockData { Block *b; int i, j; };
	std::vector<BlockData> blocks;
	uint form = 0, configs = 1;
	void *binfo = 0;
	void moveBlock(uint, int, int) {}
	uint nbBlocks() const { return blocks.size(); }
	uint nbConfigurations() const { return configs; }
/*PIECE_INLINE*/
	int minX() const;
	int maxX() const;
	int minY() const;
	int maxY() const;
	void rotate(bool left, int x, int y);
	void show(bool) {}
	void move(int, int) {}
	void copy(const Piece *p, bool) { blocks = p->blocks; form = p->form; configs = p->configs; }
	Block *takeBlock(uint) { return new Block(1); }
	void generateNext() {}
	void moveCenter() {}
};

struct GenericTetris {
	uint _score = 0, _level = 1, _nbRemoved = 0, _nbClearLines = 0, _currentCol = 0;
	int _currentLine = 0;
	Piece *_nextPiece = new Piece, *_currentPiece = new Piece;
	bool _graphic = false;
	Matrix<Block *> _matrix{10, 22};
	virtual ~GenericTetris() {}
	uint score() const { return _score; }
	uint level() const { return _level; }
	uint nbClearLines() const { return _nbClearLines; }
	uint nbRemoved() const { return _nbRemoved; }
	bool graphic() const { return _graphic; }
	uint firstClearLine() const { return _matrix.height() - _nbClearLines; }
	uint currentCol() const { return _currentCol; }
	int currentLine() const { return _currentLine; }
	Piece *currentPiece() const { return _currentPiece; }
	const Matrix<Block *> &matrix() const { return _matrix; }
	virtual void pieceDropped(uint dropHeight) = 0;
	virtual void gameOver() {}
	virtual void updateRemoved(uint n) { _nbRemoved = n; }
	virtual void updateScore(uint n) { _score = n; }
	virtual void updateLevel(uint n) { _level = n; }
	virtual void updateNextPiece() {}
	virtual void updatePieceConfig() {}
	void addToClearLines(int nb) { _nbClearLines += nb; }
	int toX(uint i) const { return i; }
	int toY(uint j) const { return j; }
	void newPiece();
	bool canPosition(uint newCol, uint newLine, const Piece *newPiece) const;
	int moveTo(int decX, int decY);
	void rotate(bool left);
	void rotateLeft() { rotate(TRUE); }
	void rotateRight() { rotate(FALSE); }
	virtual void dropDown();
	virtual void gluePiece();
	void computeClearLines();
	void setBlock(uint i, uint j, Block *b);
	void removeBlock(uint i, uint j);
	void moveBlock(uint srcI, uint srcJ, uint destI, uint destJ);
	const Block *block(uint i, uint j) const { return _matrix(i, j); }
	Block *block(uint i, uint j) { return _matrix(i, j); }
};

struct Board : GenericTetris {
	enum AfterRemoveResult { Done, NeedAfterRemove, NeedRemoving };
	enum BoardState { Normal, DropDown, BeforeGlue, AfterGlue, BeforeRemove, AfterRemove, AfterGift };
	BoardState state = Normal;
	uint _dropHeight = 0, loop = 0;
	bool _animations = false;
	void startTimer() {}
	bool beforeGlue(bool, bool) { return false; }
	bool afterGlue(bool) { return false; }
	bool beforeRemove(bool) { return false; }
	void checkGift() {}
	void _afterAfterRemove() { checkGift(); }
	float blockHeight() const { return 1; }
	virtual bool needRemoving() = 0;
	virtual void remove() = 0;
	virtual AfterRemoveResult afterRemove(bool doAll, bool first) = 0;
	int firstColumnBlock(uint column) const;
	void pieceDropped(uint dropHeight);
	void _beforeGlue(bool first);
	void gluePiece();
	void _afterGlue();
	void _beforeRemove(bool first);
	void _afterRemove(bool first);
};

struct TLBoard : Board {
	QArray<uint> filled{22};
	uint addRemoved = 0;
	bool needRemoving();
	void gluePiece();
	void removeLine(uint line);
	void moveLine(uint srcLine, uint destLine);
	void remove();
	AfterRemoveResult afterRemove(bool doAll, bool first);
	void partialMoveLine(uint, uint, int) {}
};

struct AIElementInfo {
	const char *key;
	double cdef, cmin, cmax;
	bool triggered;
	int tdef, tmin, tmax;
	bool negative;
};

struct AIElement {
	const AIElementInfo &info;
	int (*func)(const Board &, const Board &);
	double coeff;
	int trigger;
	double points(const Board &main, const Board &current) const;
};

struct AIPiece {
	uint nbPos, nbRot, curPos, curRot, betterRot;
	int curDec, betterDec;
	double betterPoints;
	const Piece *piece;
	AIPiece(const Piece *, const Board *);
	void reset();
	void place(Board *);
	void setPoints(double);
	bool increment();
};

struct AI {
	std::vector<AIElement> elts;
	std::vector<AIPiece> pieces;
	TLBoard *board;
	const TLBoard *main;
	void initThink();
	bool think();
	double points() const;
	static int nbOccupiedLines(const Board &, const Board &);
	static int nbHoles(const Board &, const Board &);
	static int nbRemoved(const Board &, const Board &);
};

/*FUNCTIONS*/

/*ELEMENTS*/

// AI::points(), with std::vector in place of Qt's list.
double AI::points() const {
	double pts = 0;
	for (uint k = 0; k < elts.size(); k++) pts += elts[k].points(*main, *board);
	return pts;
}

// What Board::copy() leaves in the AI's board: its own pieces and blocks.
void AI::initThink() {
	Piece *current = board->_currentPiece, *next = board->_nextPiece;
	*board = *main;
	board->_currentPiece = current;
	board->_nextPiece = next;
	current->copy(main->_currentPiece, TRUE);
	next->copy(main->_nextPiece, TRUE);
	for (uint i = 0; i < 10; i++)
		for (uint j = 0; j < 22; j++)
			if (main->_matrix(i, j)) board->_matrix(i, j) = new Block(1);
}

/*FORMS*/

int main(int argc, char **argv) {
	FILE *in = std::fopen(argv[1], "r");
	int form;
	char cells[256];
	while (std::fscanf(in, "%d %255s", &form, cells) == 2) {
		TLBoard *m = new TLBoard;
		m->_matrix.fill(0);
		m->filled.fill(0);
		for (uint j = 0; j < 22; j++)
			for (uint i = 0; i < 10; i++)
				if (cells[j * 10 + i] == '#') {
					m->_matrix(i, j) = new Block(1);
					m->filled[j]++;
				}
		m->computeClearLines();
		m->_nextPiece->configs = TL_FORMS[form].nbConfigs;
		for (int k = 0; k < 4; k++)
			m->_nextPiece->blocks.push_back({new Block(1), TL_FORMS[form].i[k], TL_FORMS[form].j[k]});
		m->newPiece();

		AI ai;
		ai.main = m;
		ai.board = new TLBoard;
		ai.board->_matrix.fill(0);
		ai.elts.push_back({OCC_LINES, AI::nbOccupiedLines, OCC_LINES.cdef, OCC_LINES.tdef});
		ai.elts.push_back({HOLES, AI::nbHoles, HOLES.cdef, HOLES.tdef});
		ai.elts.push_back({FULL_LINES, AI::nbRemoved, FULL_LINES.cdef, FULL_LINES.tdef});
		ai.pieces.push_back(AIPiece(m->currentPiece(), m));
		ai.pieces[0].reset();
		for (bool done = false; !done;) {
			done = ai.think();
			std::printf("%g ", ai.points());
		}
		std::printf("| %u %d %g\n", ai.pieces[0].betterRot, ai.pieces[0].betterDec, ai.pieces[0].betterPoints);
	}
	return 0;
}
