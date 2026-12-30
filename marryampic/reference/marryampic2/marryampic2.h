/* Marryampic II
 * Copyright (C) 2002-2009 Marc Le Douarain
 * http://membres.lycos.fr/mavati/marryampic2
 * December 2002
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA 02111-1307, USA.
*/

#define NBR_PLAYERS 4

#define NBR_CARDSETS 200

#define NBR_CARDS_X 50
#define NBR_CARDS_Y 50
#define NBR_PAIRS 250

#define LEN_PATH_AND_FILE 500

class ClSetup
{
	public:
	int NbrPlayers;
	char PlayerName[ NBR_PLAYERS ][ 20 ];
	int NumCardsetSelected;
	int NbrCardsetsInList;
	char * pCardsetList[ NBR_CARDSETS ];
	int OffsetDisplayCardsetNameList[ NBR_CARDSETS ];
	bool RuleOnlySoundListened;
	bool RuleKeepSameSound;
	int ShowCardsDuringSecs;
	private:
	SDL_Surface * Font;
	int CoordPlayersNamesX;
	int NumTextToDraw;
	int CurrentZone;
	int CurrentZoneBak;
	char PrefsPathAndFile[ LEN_PATH_AND_FILE ];

	public:
	ClSetup( );
	~ClSetup( );
	void DrawZone( int NumZone, int PosiX, int PosiY, char * Text, bool bDrawIt );
	void DrawScreen( bool bDrawAll );
	bool Click( int WhichMouseButton );
	void DrawOneText( bool bNextOne, bool bNoUpdate );
	void ScanCardsetsDirectory( const char * CardsetsPath );
	bool ReadCardsetsList( void );
	bool TheSetupPage( void );
	void LoadPreferences( void );
	void SavePreferences( void );
};

class ClBoard
{
	SDL_Surface * CardsImage;
	int CardWidth;
	int CardHeight;
	int NbrCardsX;
	int NbrCardsY;
	int SpacingX;
	int SpacingY;
	int DisplayWidth;
	int DisplayHeight;
	SDL_Surface * BackgroundImage;

	int BoardWidth;
	int BoardHeight;
	int BoardSpacingX;
	int BoardSpacingY;
	int BoardMessagesHeight;
	int NbrPairs;

	int CardNumber[ NBR_CARDS_X ][ NBR_CARDS_Y ];
	bool PairFound[ NBR_PAIRS ];
	int PrevCardX,PrevCardY;
	int FoundCardX[ 2 ],FoundCardY[ 2 ];
	bool bFinished;
	int PlayerNow;
	int NumPairListenedToFound;
	Mix_Chunk * SoundCard;
	public :
	char CardsetDirectory[ LEN_PATH_AND_FILE ];
	bool bMakeTheTest;
	
	int CleanEffect;
//	int CleanScanY;
	int CleanCardsList[ NBR_PAIRS*2 ];
	int CleanArrayIndex;


	public:
	ClBoard( );
	~ClBoard( );
	bool LoadCardpic( char * CardsetToLoad );
	bool LoadInfos( char * CardsetToLoad );
	bool ToLowerCase( char * text );
	void RenameLowerCase( char * CardsetToLoad );
	bool LoadDatas( );
	bool VerifyAbort( void );
	void DisplayMessage( char * text );
	void DisplayPlayerMessage( int NumPlayer, bool bWin );
	void CleanCard( int PosiX, int PosiY );
	void CleanCardPeriodic( void );
	void DrawCard( int NumCard, int PosiX, int PosiY );
	void DrawCards( bool bHideCards );
	void PlaySoundCard( int NumCard );
	void ListenASound( void );
	void ClearScreen( bool DrawBackground );
	void InitGame( void );
	void CardClicked( int PosiX, int PosiY );
	void ClickedAt( int ClickX, int ClickY );
	bool MouseWait( void );
	void TheGame( void );
	void TestMode( void );
};

class ClScores
{
	int Found[ NBR_PLAYERS ];
	int Played[ NBR_PLAYERS ];

	public:
	ClScores( );
	void InitScores( void );
	void AddFound( int NumPlayer );
	void AddPlayed( int NumPlayer );
	void DisplayImage( SDL_Surface * Image, int Width, int Height );
	void ShowScores( char * Path, int DispWidth, int DispHeight );
};
