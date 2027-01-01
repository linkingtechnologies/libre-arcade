/* SPDX-License-Identifier: GPL-3.0-or-later
 * Stands in for the header the original's Configure script generated. */
void InitBoard(int); BlockType GetBlock(int, int, int); void SetBlock(int, int, int, BlockType);
int RefreshBoard(int); void PlotShape(Shape *, int, int, int, int); void EraseShape(Shape *, int, int, int);
int ShapeFits(Shape *, int, int, int); int ShapeVisible(Shape *, int, int, int);
int MovePiece(int, int, int); int RotatePiece(int); int DropPiece(int);
int LineIsFull(int, int); void CopyLine(int, int, int); int ClearFullLines(int); void FreezePiece(int);
void InsertJunk(int, int, int); void MoveInDir(Dir, int, int *, int *); Dir RotateDir(Dir, int);
int ShapeIterate(Shape *, int, int, int, int, ShapeDrawFunc, void *); Shape *ChooseOption(ShapeOption *);
short ShapeToNetNum(Shape *); Shape *NetNumToShape(short);
void MapKeys(char *); int StartNewPiece(int, Shape *); void OneGame(int, int);
void SRandom(int); int Random(int, int); long SetITimer(long, long); MyEventType WaitMyEvent(MyEvent *, int);
void InitScreens(void); void CleanupScreens(void); void GetTermcapInfo(void); void OutputTermStr(char *, int);
void InitScreen(int); void CleanupScreen(int); void PlotBlock(int, int, int, BlockType);
void PlotUnderline(int, int, int); void ShowDisplayInfo(void); void UpdateOpponentDisplay(void);
void ShowPause(int, int); void Message(char *); void RefreshScreen(void); void ScheduleFullRedraw(void);
