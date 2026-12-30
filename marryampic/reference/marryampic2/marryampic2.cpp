/* Marryampic II
 * Copyright (C) 2002-2009 Marc Le Douarain
 * http://membres.lycos.fr/mavati/marryampic2
 * December 2002
 * Last update : 1st January 2009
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

#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <time.h>
#include <SDL.h>
#include <SDL_image.h>
#include <SDL_mixer.h>
#include "SFont.h"
#include <dirent.h>
#include <sys/types.h>
#include <sys/stat.h>
#include <libintl.h>
#include <locale.h>

#include "sound_params.h"

#include "marryampic2.h"

// temp defines only used during dev...
#define BUILD_PATH "" //"/Users/marc/devel/MarryampicII/"
//#define DEBUG_CHEAT


#define WIDTH 640
#define HEIGHT 480

#define CARD_BACKDROP 9999
#define CARD_BLANK 9998
#define SAMPLE_FOUND 9999
#define SAMPLE_FINISHED 9998


#define BASE_Y ((HEIGHT-480)/2)

void DisplayErrorAndExit( char * ErrorMsg );
void DisplayConstantErrorAndExit( const char * ErrorMsg );

// For the moment, use my function with IFF 8SVX support instead of one from SDL_mixer
#define My_LoadWAV(file) My_LoadWAV_RW( SDL_RWFromFile( file, "rb" ), 1 )
extern "C"
{
Mix_Chunk *My_LoadWAV_RW(SDL_RWops *src, int freesrc);
}


ClSetup ObjSetup;
ClBoard ObjBoard;
ClScores ObjScores;
SDL_Surface * GameScreen;
SDL_Surface * GameFont;
SDL_Surface * MenuFont;
#if defined( __MORPHOS__ ) || defined( __MACOSX__ )
bool bSetFullScreen = true;
#else
bool bSetFullScreen = false;
#endif

#define PREFS_FILENAME ".marryampic2_prefs"

ClSetup::ClSetup( )
{
	NbrCardsetsInList = 0;
	for( int iBalayCard=0; iBalayCard<NBR_CARDSETS; iBalayCard++)
	{
		pCardsetList[ iBalayCard ] = NULL;
		OffsetDisplayCardsetNameList[ iBalayCard ] = 0;
	}
	NumCardsetSelected = 0;
	NbrPlayers = 1;
	for( int Player=0; Player<NBR_PLAYERS; Player++ )
		sprintf( PlayerName[ Player ], "?" ); //will be replaced per default locale name when displayed
	RuleOnlySoundListened = false;
	RuleKeepSameSound = true;
	ShowCardsDuringSecs = 5;
	CurrentZone = 0;
	CurrentZoneBak = -1;
	strcpy( PrefsPathAndFile, "" );
	char *HomePath = getenv("HOME");
	if (HomePath)
	{
		strcpy( PrefsPathAndFile, HomePath );
		strcat( PrefsPathAndFile, "/" );
	}
	strcat( PrefsPathAndFile, PREFS_FILENAME );
}

ClSetup::~ClSetup( )
{
	for( int iBalayCard=0; iBalayCard<NBR_CARDSETS; iBalayCard++)
	{
		if ( pCardsetList[ iBalayCard ] )
		{
			free( pCardsetList[ iBalayCard ] );
			pCardsetList[ iBalayCard ] = NULL;
		}
	}
}

void ClSetup::DrawZone( int NumZone, int PosiX, int PosiY, char * Text, bool bDrawIt )
{
	int MouseX,MouseY;
	SDL_GetMouseState( &MouseX, &MouseY );
	// in the zone?
	if ( MouseY>=PosiY+5 && MouseY<PosiY+32 )
		CurrentZone = NumZone;
	if ( bDrawIt )
	{
		bool bBright = CurrentZone==NumZone;
		PutString( GameScreen, PosiX, PosiY, Text );
		if ( bBright )
			PutString( GameScreen, PosiX-1, PosiY-1, Text );
	}
}

#define SETUP_RGB_COLORS SDL_MapRGB(GameScreen->format, 50, 10, 80)

void ClSetup::DrawScreen( bool bDrawAll )
{
	char Buff[ 100 ];
	
	char * pStrNbrPlayers = gettext("Players Nbr.");
	char * pStrPlayerName = gettext("Player Name");
	char * pStrCardset = gettext("Cardset");

	SDL_Rect rect;
	rect.x = 0;
	rect.y = 0;
	rect.w = WIDTH;
	rect.h = HEIGHT;
	if ( bDrawAll )
	{
		SDL_FillRect(GameScreen, &rect, SETUP_RGB_COLORS);
		CurrentZoneBak = -1;
		InitFont( Font );
		strcpy( Buff, "MARRYAMPIC II" );
		PutString( GameScreen, (WIDTH-TextWidth(Buff))/2,BASE_Y+5, Buff );
		PutString( GameScreen, (WIDTH-TextWidth(Buff))/2+1,BASE_Y+5+1, Buff );
	}
	sprintf( Buff, "%s : %d", pStrNbrPlayers, NbrPlayers );
	DrawZone( 1, (WIDTH-TextWidth(Buff))/2,BASE_Y+72, Buff, bDrawAll );
	int CoordLinesX = (WIDTH-TextWidth((char*)"                             "))/2;
	sprintf( Buff, "%s #0 : ", pStrPlayerName );
	CoordPlayersNamesX = CoordLinesX + TextWidth( Buff );
	for( int Player=0; Player<NbrPlayers; Player++ )
	{
		sprintf( Buff, "%s #%d :", pStrPlayerName, Player+1 );
		DrawZone( 10+Player, CoordLinesX, BASE_Y+108+Player*30, Buff, bDrawAll );
		if ( bDrawAll )
		{
			if ( PlayerName[ Player ][ 0 ]=='?' )
				sprintf( PlayerName[ Player ], "%s#%d", gettext("Player"), Player+1 );
			strcpy( Buff, PlayerName[ Player ] );
			PutString( GameScreen, CoordPlayersNamesX, BASE_Y+108+Player*30, Buff );
		}
	}
	sprintf( Buff, "%s : ", pStrCardset );
	if ( NbrCardsetsInList>0 )
		strcat( Buff, &pCardsetList[ NumCardsetSelected ][ OffsetDisplayCardsetNameList[ NumCardsetSelected ] ] );
	DrawZone( 2, (WIDTH-TextWidth(Buff))/2,BASE_Y+240, Buff, bDrawAll );
	strcpy( Buff, RuleOnlySoundListened?(RuleKeepSameSound?gettext("Rule : Keep sound-pair listened"):gettext("Rule : Current sound-pair listened")):gettext("Rule : Classic memory") );
	DrawZone( 3, (WIDTH-TextWidth(Buff))/2,BASE_Y+290, Buff, bDrawAll );
	if ( ShowCardsDuringSecs>0 )
		sprintf( Buff, gettext("Preview cards during %d %s"), ShowCardsDuringSecs, ngettext("sec","secs",ShowCardsDuringSecs) );
	else
		strcpy( Buff, gettext("Do not preview cards") );
	DrawZone( 5, (WIDTH-TextWidth(Buff))/2,BASE_Y+325, Buff, bDrawAll );
	
	strcpy( Buff, bSetFullScreen?gettext("Full Screen display"):gettext("Window display") );
	DrawZone( 4, (WIDTH-TextWidth(Buff))/2,BASE_Y+380, Buff, bDrawAll );

	sprintf( Buff, gettext("Play !") );
	DrawZone( 6, (WIDTH-TextWidth(Buff))/2,BASE_Y+435, Buff, bDrawAll );
	if ( bDrawAll )
	{
		DrawOneText( false /*bNextOne*/, true /*bNoUpdate*/ );
		SDL_UpdateRects( GameScreen, 1, &rect );
	}
}

bool ClSetup::Click( int WhichMouseButton )
{
	// receiving 2 events for the wheel...?
	static bool WheelBtn = false;
	if ( WhichMouseButton==SDL_BUTTON_WHEELDOWN || WhichMouseButton==SDL_BUTTON_WHEELUP )
	{
		if (WheelBtn)
		{
			WheelBtn = false;
			return false;
		}
		WheelBtn = true;
	}
	
	bool bStartGame = false;
	if ( WhichMouseButton!=SDL_BUTTON_WHEELDOWN && WhichMouseButton!=SDL_BUTTON_WHEELUP )
	{
		switch( CurrentZone )
		{
			case 6:
				bStartGame = true;
				break;
			case 1:
				if ( WhichMouseButton==SDL_BUTTON_LEFT )
					NbrPlayers++;
				if ( WhichMouseButton==SDL_BUTTON_RIGHT )
					NbrPlayers--;
				if ( NbrPlayers>NBR_PLAYERS )
					NbrPlayers = 1;
				if ( NbrPlayers<1 )
					NbrPlayers = NBR_PLAYERS;
				break;
			case 3:
				if ( RuleKeepSameSound==false )
				{
					RuleOnlySoundListened = false;
					RuleKeepSameSound = true;
				}
				else
				{
					if ( RuleOnlySoundListened==false )
						RuleOnlySoundListened = true;
					else
						RuleKeepSameSound =false;
				}
				break;
			case 4:
				bSetFullScreen = bSetFullScreen==true?false:true;
				break;
			case 5:
				if ( WhichMouseButton==SDL_BUTTON_LEFT )
					ShowCardsDuringSecs++;
				if ( WhichMouseButton==SDL_BUTTON_RIGHT )
					ShowCardsDuringSecs--;
				if ( ShowCardsDuringSecs>30 )
					ShowCardsDuringSecs = 30;
				if ( ShowCardsDuringSecs<0 )
					ShowCardsDuringSecs = 0;
				break;
		}
		for( int Player=0; Player<NbrPlayers; Player++ )
		{
			if ( CurrentZone==10+Player )
			{
				strcpy( PlayerName[ Player ], "" );
				DrawScreen( true );
				InitFont( Font );
				SFont_Input(GameScreen, CoordPlayersNamesX, BASE_Y+108+Player*30, TextWidth((char*)"            "), PlayerName[ Player ] );
				if ( PlayerName[ Player ][ 0 ]=='\0' )
					sprintf( PlayerName[ Player ], "%s#%d", gettext("Player"), Player+1 );
			}
		}
	}
	if ( CurrentZone==2 || WhichMouseButton==SDL_BUTTON_WHEELDOWN || WhichMouseButton==SDL_BUTTON_WHEELUP )
	{
		if ( NbrCardsetsInList>0 )
		{
			if ( WhichMouseButton==SDL_BUTTON_LEFT || WhichMouseButton==SDL_BUTTON_WHEELDOWN )
				NumCardsetSelected++;
			if ( WhichMouseButton==SDL_BUTTON_RIGHT || WhichMouseButton==SDL_BUTTON_WHEELUP )
				NumCardsetSelected--;
			if ( NumCardsetSelected<0 )
				NumCardsetSelected = NbrCardsetsInList-1;
			if ( NumCardsetSelected>=NbrCardsetsInList )
				NumCardsetSelected = 0;
		}
	}
	DrawScreen( true );
	return bStartGame;
}

void ClSetup::DrawOneText( bool bNextOne, bool bNoUpdate )
{
	const char * msg[] = { "v0.8", "1st january 2009", "(C) 2002-2009 Marc Le Douarain",
			gettext("The game engine is distributed under the terms of the GPL v2"),
			gettext("See http://membres.lycos.fr/mavati/marryampic2 for cardsets"),
			gettext("Do not forget to send me your new cardset,"),
			gettext( "if you make one !"),
			"marc.le-douarain \100 laposte . net",
		"", "", "", NULL };
	SDL_Rect rect;
	rect.x = 0;
	rect.y = BASE_Y+43;
	rect.w = WIDTH;
	rect.h = 20;
	SDL_FillRect(GameScreen, &rect, SETUP_RGB_COLORS);
	InitFont( GameFont );
	PutStringConstant( GameScreen, (WIDTH-TextWidth((char*)msg[ NumTextToDraw ]))/2,rect.y, msg[ NumTextToDraw ] );
	if ( !bNoUpdate )
		SDL_UpdateRects( GameScreen, 1, &rect );
	if ( bNextOne )
	{
		NumTextToDraw++;
		if ( msg[ NumTextToDraw ]==NULL )
			NumTextToDraw = 0;
	}
}

void ClSetup::ScanCardsetsDirectory( const char * CardsetsPath )
{
	DIR *pDir;
	struct dirent *pEnt;
	struct stat file_stat;
	char Buff[ LEN_PATH_AND_FILE ];
	pDir = opendir( CardsetsPath );
	if (pDir)
	{
		while ( ( pEnt = readdir(pDir) ) != NULL && NbrCardsetsInList<NBR_CARDSETS )
		{
			if ( strcmp(pEnt->d_name,".") && strcmp(pEnt->d_name,"..")
				/*&& pEnt->d_type==DT_DIR*/ )
			{
				// DT_DIR not working on every OS, so using stat() instead...
				strcpy( Buff, CardsetsPath );
				strcat( Buff, "/" );
				strcat( Buff, pEnt->d_name );
				if ( stat( Buff, &file_stat ) == 0 )
				{
					if ( (file_stat.st_mode & S_IFDIR) != 0 )
					{
//						pCardsetList[ NbrCardsetsInThisOne ] = (char *)malloc( strlen(pEnt->d_name)+1 );
//						strcpy( pCardsetList[ NbrCardsetsInThisOne ], pEnt->d_name );
						pCardsetList[ NbrCardsetsInList ] = (char *)malloc( strlen(Buff)+1 );
						strcpy( pCardsetList[ NbrCardsetsInList ], Buff );
						OffsetDisplayCardsetNameList[ NbrCardsetsInList ] = strlen( Buff )-strlen( pEnt->d_name );
						if ( OffsetDisplayCardsetNameList[ NbrCardsetsInList ]<0 || OffsetDisplayCardsetNameList[ NbrCardsetsInList ]>=strlen(Buff) )
							OffsetDisplayCardsetNameList[ NbrCardsetsInList ] = 0;
//printf("cardset: path=%s, name=%s, ptr=%s\n", CardsetsPath, pEnt->d_name, &pCardsetList[ NbrCardsetsInList ][OffsetDisplayCardsetNameList[ NbrCardsetsInList ] ]);
						NbrCardsetsInList++;
					}
				}
			}
		}
		closedir(pDir);
	}
}

bool ClSetup::ReadCardsetsList( void )
{
	NbrCardsetsInList = 0;
	
	ScanCardsetsDirectory( BUILD_PATH "cards" );
	ScanCardsetsDirectory( PREFIX_PATH_GAME "cards" );

//printf("sorting...\n");
	if ( NbrCardsetsInList>1 )
	{
		// do alpha order...
		for( int iBalayA=0; iBalayA<NbrCardsetsInList-1; iBalayA++ )
		{
			for( int iBalayB=iBalayA+1; iBalayB<NbrCardsetsInList; iBalayB++ )
			{
				char * pNameA = &pCardsetList[ iBalayA ][ OffsetDisplayCardsetNameList[iBalayA] ];
				char * pNameB = &pCardsetList[ iBalayB ][ OffsetDisplayCardsetNameList[iBalayB] ];
//printf("compare a=%s b=%s\n", pNameA, pNameB);
				if ( strcmp( pNameA, pNameB )>0 )
				{
					char * pSwap;
					int SwapOffset;
					pSwap = pCardsetList[ iBalayB ];
					pCardsetList[ iBalayB ] = pCardsetList[ iBalayA ];
					pCardsetList[ iBalayA ] = pSwap;
					SwapOffset = OffsetDisplayCardsetNameList[iBalayB];
					OffsetDisplayCardsetNameList[iBalayB] = OffsetDisplayCardsetNameList[iBalayA];
					OffsetDisplayCardsetNameList[iBalayA] = SwapOffset;
				}
			}
		}
	}
	return NbrCardsetsInList>0;
}

bool ClSetup::TheSetupPage( void )
{
	bool bEnd = false;
	bool bPlay = false;
	GameScreen = SDL_SetVideoMode( WIDTH, HEIGHT, 24, SDL_SWSURFACE | bSetFullScreen?SDL_FULLSCREEN:0 );
	if ( GameScreen==NULL )
		DisplayConstantErrorAndExit( "Failed to set default video mode." );
	SDL_WM_SetCaption("Marryampic2", "Marryampic2");
	
	Uint32 PrevTime = SDL_GetTicks( );

	Font = MenuFont;
	if (!ReadCardsetsList( ))
	{
		DisplayConstantErrorAndExit( "No cardset found in the cards directories. See README file included!" );
		bEnd = true;
	}
	else
	{
		NumTextToDraw = 0;
		CurrentZone = 0;
		CurrentZoneBak = -1;
		ObjBoard.bMakeTheTest = false;
		DrawScreen( true );
		SDL_Event event;
		do
		{
			CurrentZone = 0;
			DrawScreen( false );
			if ( CurrentZone!=CurrentZoneBak )
				DrawScreen( true );
			CurrentZoneBak = CurrentZone;
			bool bFullScreenBak = bSetFullScreen;
			while( SDL_PollEvent( &event ) )
			{
				switch ( event.type )
				{
					case SDL_MOUSEBUTTONDOWN:
						if ( Click( event.button.button ) )
							bPlay = true;
						break;
					case SDL_KEYDOWN:
						if ( event.key.keysym.sym==SDLK_ESCAPE )
							bEnd = true;
						if ( event.key.keysym.sym==SDLK_SPACE )
						{
							bPlay = true;
							ObjBoard.bMakeTheTest = true;
						}
						if ( event.key.keysym.sym==SDLK_f )
							bSetFullScreen = bSetFullScreen?false:true;
						break;
					case SDL_QUIT:
						bEnd = true;
						break;
				}
			}
			SDL_Delay( 30 );
			Uint32 CurrTime = SDL_GetTicks( );
			if ( (CurrTime-PrevTime)>2000 )
			{
				DrawOneText( true /*bNextOne*/, false /*bNoUpdate*/ );
				PrevTime = CurrTime;
			}
			if ( bSetFullScreen!=bFullScreenBak )
			{
				GameScreen = SDL_SetVideoMode( WIDTH, HEIGHT, 24, SDL_SWSURFACE | bSetFullScreen?SDL_FULLSCREEN:0 );
				if ( GameScreen==NULL )
					DisplayConstantErrorAndExit( "Failed to set default video mode." );
				DrawScreen( true );
			}
		}
		while( !bEnd && !bPlay );
		if ( NbrCardsetsInList>0 )
			strcpy( ObjBoard.CardsetDirectory, pCardsetList[ NumCardsetSelected ] );
		for( int iBalayCard=0; iBalayCard<NBR_CARDSETS; iBalayCard++)
		{
			if ( pCardsetList[ iBalayCard ] )
			{
				free( pCardsetList[ iBalayCard ] );
				pCardsetList[ iBalayCard ] = NULL;
			}
		}
	}
	if ( bEnd )
		SavePreferences( );
	return bEnd;
}

void ClSetup::LoadPreferences( void )
{
	FILE * PrefsFile = fopen( PrefsPathAndFile, "rt" );
	if( PrefsFile )
	{
		char Buff[ 50 ];
		fgets( Buff, 40, PrefsFile );
		RuleOnlySoundListened = atoi( Buff )?true:false;
		fgets( Buff, 40, PrefsFile );
		RuleKeepSameSound = atoi( Buff )?true:false;
		fgets( Buff, 40, PrefsFile );
		ShowCardsDuringSecs = atoi( Buff );
		fgets( Buff, 40, PrefsFile );
		bSetFullScreen = atoi( Buff )?true:false;
		fgets( Buff, 40, PrefsFile );
		NbrPlayers = atoi( Buff );
		for( int Player=0; Player<NBR_PLAYERS; Player++ )
		{
			fgets( Buff, 18, PrefsFile );
			if ( strlen( Buff )>0 )
			{
				if ( Buff[ strlen(Buff)-1 ]=='\n' )
					Buff[ strlen(Buff)-1 ] = '\0';
				strcpy( PlayerName[ Player ], Buff );
			}
		}
		fclose( PrefsFile );
	}
}
void ClSetup::SavePreferences( void )
{
	FILE * PrefsFile = fopen( PrefsPathAndFile, "wt" );
	if( PrefsFile )
	{
		char Buff[ 50 ];
		sprintf( Buff, "%d\n", RuleOnlySoundListened?1:0 );
		fputs( Buff, PrefsFile );
		sprintf( Buff, "%d\n", RuleKeepSameSound?1:0 );
		fputs( Buff, PrefsFile );
		sprintf( Buff, "%d\n", ShowCardsDuringSecs );
		fputs( Buff, PrefsFile );
		sprintf( Buff, "%d\n", bSetFullScreen?1:0 );
		fputs( Buff, PrefsFile );
		sprintf( Buff, "%d\n", NbrPlayers );
		fputs( Buff, PrefsFile );
		for( int Player=0; Player<NBR_PLAYERS; Player++ )
		{
			sprintf( Buff, "%s\n", PlayerName[ Player ] );
			fputs( Buff, PrefsFile );
		}
		fclose( PrefsFile );
	}
}

ClBoard::ClBoard( )
{
	SoundCard = NULL;
	BackgroundImage = NULL;
	bMakeTheTest = false;
	for( int Scan=0; Scan<NBR_PAIRS*2; Scan++ )
		CleanCardsList[ Scan ] = -1;
	CleanArrayIndex = -1;
}
ClBoard::~ClBoard( )
{
	if ( SoundCard )
		Mix_FreeChunk( SoundCard );
	if ( CardsImage )
		SDL_FreeSurface( CardsImage );
	if ( BackgroundImage )
		SDL_FreeSurface( BackgroundImage );
}

bool ClBoard::LoadCardpic( char * CardsetToLoad )
{
	bool bLoadingOk = false;
	char Buffer[ LEN_PATH_AND_FILE ];
	const char * FileToLoad[ ] = { "cardpic.png", "cardpic.jpg",
#ifdef ILBM_24BITS_SUPPORT
	"cardpic_24bits.iff",
#endif
	"cardpic_aga.iff", "cardpic.iff", NULL };
	int ScanPic = 0;
	if ( CardsImage )
		SDL_FreeSurface( CardsImage );
	if ( BackgroundImage )
		SDL_FreeSurface( BackgroundImage );
	sprintf( Buffer, "%s/%s", CardsetToLoad, "picbackground.png" );
	BackgroundImage = IMG_Load( Buffer );
	if ( BackgroundImage==NULL )
	{
		sprintf( Buffer, "%s/%s", CardsetToLoad, "picbackground.jpeg" );
		BackgroundImage = IMG_Load( Buffer );
	}
	
	do
	{
		sprintf( Buffer, "%s/%s", CardsetToLoad, FileToLoad[ ScanPic ] );
		CardsImage = IMG_Load( Buffer );
		if ( CardsImage!=NULL )
		{
			bLoadingOk = true;
		}
		ScanPic++;
	}
	while( !bLoadingOk && FileToLoad[ ScanPic ]!=NULL );
	return bLoadingOk;
}

bool ClBoard::LoadInfos( char * CardsetToLoad )
{
	char Buffer[ LEN_PATH_AND_FILE ];
	FILE * FileInfos;
	bool bLoadingOk = false;
	char Line[100];
	char * LineOk;
	CardWidth = -1;
	CardHeight = -1;
	NbrCardsX = -1;
	NbrCardsY = -1;
	SpacingX = -1;
	SpacingY = -1;
	DisplayWidth = WIDTH;
	DisplayHeight = HEIGHT;
	sprintf( Buffer, "%s/cardinfo.txt", CardsetToLoad );
	FileInfos = fopen( Buffer, "rt" );
	if ( FileInfos )
	{
	        do
        	{
			LineOk = fgets(Line,100,FileInfos);
			if (LineOk)
			{
				strcpy( Buffer,"WIDTH=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					CardWidth = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"HEIGHT=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					CardHeight = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"NUMBER_X=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					NbrCardsX = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"NUMBER_Y=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					NbrCardsY = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"SPACING_X=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					SpacingX = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"SPACING_Y=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					SpacingY = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"DISPLAY_WIDTH=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					DisplayWidth = atoi(&Line[strlen(Buffer)]);
				strcpy( Buffer,"DISPLAY_HEIGHT=" );
				if(strncmp(Line,Buffer,strlen(Buffer))==0)
					DisplayHeight = atoi(&Line[strlen(Buffer)]);
			}
		}
		while(LineOk);
		fclose( FileInfos );
		if ( CardWidth<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line WIDTH=" );
		}
		else if ( CardHeight<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line HEIGHT=" );
		}
		else if ( NbrCardsX<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line NUMBER_X=" );
		}
		else if ( NbrCardsY<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line NUMBER_Y=" );
		}
		else if ( SpacingX<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line SPACING_X=" );
		}
		else if ( SpacingY<0 )
		{
			DisplayConstantErrorAndExit( "Error in file CardInfo.txt ; missing line SPACING_Y=" );
		}
		else
		{
			bLoadingOk = true;
		}
	}
	return bLoadingOk;
}

bool ClBoard::ToLowerCase( char * text )
{
	bool bDone = false;
	while( *text!='\0' )
	{
		if ( *text>='A' && *text<='Z' )
		{
			*text = *text+('a'-'A');
			bDone = true;
		}
		text++;
	}
	return bDone;
}

void ClBoard::RenameLowerCase( char * CardsetToLoad )
{
	DIR *pDir;
	struct dirent *pEnt;
	char BufferNew[ LEN_PATH_AND_FILE ];
	char BufferOld[ LEN_PATH_AND_FILE ];
	char Name[ 50 ];

	pDir = opendir(CardsetToLoad);
	if (pDir)
	{
		while ( ( pEnt = readdir(pDir) ) != NULL )
		{
			if ( strcmp(pEnt->d_name,".") && strcmp(pEnt->d_name,"..") )
			{
				strcpy( Name, pEnt->d_name );
				if ( ToLowerCase( Name ) )
				{
					sprintf( BufferNew, "%s/%s", CardsetToLoad, Name ) ;
					sprintf( BufferOld, "%s/%s", CardsetToLoad, pEnt->d_name ) ;
					if ( rename( BufferOld, BufferNew )<0 )
						DisplayConstantErrorAndExit( "Failed to rename in lower case a file in the cardset directory" );
				}
			}
		}
	}
	closedir(pDir);
}

bool ClBoard::LoadDatas( )
{
	bool bOk;
	RenameLowerCase( CardsetDirectory );
	bOk = LoadInfos( CardsetDirectory );
	if ( bOk )
	{
		BoardWidth = DisplayWidth;
		BoardHeight = DisplayHeight;
		BoardMessagesHeight = 20;
		BoardSpacingX = (BoardWidth-(CardWidth*NbrCardsX))/(NbrCardsX+1);
		BoardSpacingY = (BoardHeight-BoardMessagesHeight-(CardHeight*NbrCardsY*2))/(NbrCardsY*2+1);
		NbrPairs = NbrCardsX*NbrCardsY;
		bOk = LoadCardpic( CardsetDirectory );
		if ( !bOk )
			DisplayConstantErrorAndExit( "Failed to load a picture file in the cardset directory" );
	}
	else
	{
		DisplayConstantErrorAndExit( "Failed to load file CardInfo.txt in the cardset directory" );
	}
	return bOk;
}

bool ClBoard::VerifyAbort( void )
{
	bool bAbort = false;
	SDL_Event event;
	if ( SDL_PollEvent( &event ) )
	{
		switch ( event.type )
		{
			case SDL_KEYDOWN:
				if ( event.key.keysym.sym==SDLK_ESCAPE )
					bAbort = true;
				break;
		}
	}
	return bAbort;
}

void ClBoard::DisplayMessage( char * text )
{
	SDL_Rect rect;
	rect.x = 0;
	rect.y = BoardHeight-BoardMessagesHeight;
	rect.w = BoardWidth;
	rect.h = BoardMessagesHeight;
	SDL_FillRect(GameScreen, &rect, SDL_MapRGB(GameScreen->format, 30, 30, 30));
	if ( text!=NULL )
		PutString(GameScreen,(BoardWidth-TextWidth(text))/2,BoardHeight-BoardMessagesHeight, text);
//	SDL_UpdateRect(GameScreen, 0, BoardHeight-BoardMessagesHeight, 0, BoardMessagesHeight);
	SDL_UpdateRects( GameScreen, 1, &rect );
}

void ClBoard::DisplayPlayerMessage( int NumPlayer, bool bWin )
{
	char BuffPlayer[ 50 ];
	if ( bWin )
	{
		sprintf( BuffPlayer, "%s, %s !", gettext("Well done"), ObjSetup.PlayerName[ NumPlayer ] );
	}
	else
	{
		if ( ObjSetup.RuleOnlySoundListened )
			sprintf( BuffPlayer, "%s, %s.", ObjSetup.PlayerName[ NumPlayer ], gettext("find the pair") );
		else
			sprintf( BuffPlayer, "%s, %s.", ObjSetup.PlayerName[ NumPlayer ], gettext("find a pair") );
	}
	DisplayMessage( BuffPlayer );
}

void ClBoard::CleanCard( int PosiX, int PosiY )
{
	// add this card to the cleanup list
	int Avail = -1; 
	for( int Scan=0; Scan<NBR_PAIRS*2 && Avail==-1; Scan++ )
	{
		if ( CleanCardsList[ Scan ]==-1 )
			Avail = Scan;
	}
	if( Avail!=-1 )
	{
		CleanCardsList[ Avail ] = PosiY*1000 + PosiX;
	}
}
void ClBoard::CleanCardPeriodic( void )
{
	if ( CleanArrayIndex==-1 )
	{
		// one card to clean from the list ?
		for( int Scan=0; Scan<NBR_PAIRS*2 && CleanArrayIndex==-1; Scan++ )
		{
			if ( CleanCardsList[ Scan ]!=-1 )
			{
				// one card to cleanup found !
				CleanEffect = 0;
				CleanArrayIndex = Scan;
			}
		}
	}
	
	if ( CleanArrayIndex==-1 )
		return;

	SDL_Rect rect;
	int PosiX = CleanCardsList[ CleanArrayIndex ]%1000;
	int PosiY = CleanCardsList[ CleanArrayIndex ]/1000;
	int CleanCardStartX = PosiX*(CardWidth+BoardSpacingX)+BoardSpacingX;
	int CleanCardStartY = PosiY*(CardHeight+BoardSpacingY)+BoardSpacingY;
	if ( CleanCardStartX<0 )
		CleanCardStartX = 0;
	if ( CleanCardStartY<0 )
		CleanCardStartY = 0;

	if ( BackgroundImage==NULL )
	{
		for( int ScanY=CleanCardStartY+(CleanEffect%5); ScanY<CleanCardStartY+CardHeight; ScanY=ScanY+5 )
		{
			if ( ScanY<DisplayHeight-BoardMessagesHeight )
			{
				for( int ScanX=CleanCardStartX+CleanEffect%2-1; ScanX<CleanCardStartX+CardWidth+2; ScanX=ScanX+2 )
				{
					if ( ScanX>=0 && ScanX<DisplayWidth-1 && ScanY>=0 && ScanY<DisplayHeight-BoardMessagesHeight )
					{
						Uint8 * bufp;
						int CoordX,CoordY;
						CoordX = ScanX;
						CoordY = ScanY;
						bufp = (Uint8 *)GameScreen->pixels+CoordY*GameScreen->pitch+CoordX*3;
						*bufp++ = 30;
						*bufp++ = 30;
						*bufp++ = 30;
						CoordX = ScanX+1;
						CoordY = ScanY+1;
						bufp = (Uint8 *)GameScreen->pixels+CoordY*GameScreen->pitch+CoordX*3;
						*bufp++ = 30;
						*bufp++ = 30;
						*bufp++ = 30;
					}
				}
			}
		}
	}
	else
	{
		for( int ScanY=CleanCardStartY+CleanEffect; ScanY<CleanCardStartY+CardHeight; ScanY=ScanY+10 )
		{
			if ( ScanY<DisplayHeight-BoardMessagesHeight )
			{
				rect.x = CleanCardStartX;
				rect.y = ScanY;
				rect.w = CardWidth;
				rect.h = 1;
				SDL_BlitSurface( BackgroundImage, &rect, GameScreen, &rect );
			}
		}
	}
	rect.x = CleanCardStartX;
	rect.y = CleanCardStartY;
	rect.w = CardWidth;
	rect.h = CardHeight;
	SDL_UpdateRects( GameScreen, 1, &rect );
	CleanEffect++;
	if ( CleanEffect==10 )
	{
		CleanCardsList[ CleanArrayIndex ] = -1;
		CleanArrayIndex = -1; //end!
	}
}
Uint32 CleanCardCallbackPeriodic( Uint32 interval )
{
	ObjBoard.CleanCardPeriodic( );
	return interval;
}


void ClBoard::DrawCard( int NumCard, int PosiX, int PosiY )
{
	if ( NumCard==CARD_BLANK )
	{
		CleanCard( PosiX, PosiY );
	}
	else
	{
		int SrcCardX = 0;
		int SrcCardY = 0;
		SDL_Rect src,dest;
		if ( NumCard==CARD_BACKDROP )
		{
			/* backdrop card position in source picture */
			SrcCardX = 0;
			SrcCardY = NbrCardsY;
		}
		else
		{
			/* search position card in source picture */
			SrcCardX = NumCard%NbrCardsX;
			SrcCardY = NumCard/NbrCardsX;
		}
		src.x = SrcCardX*(CardWidth+SpacingX);
		src.y = SrcCardY*(CardHeight+SpacingY);
		src.w = CardWidth;
		src.h = CardHeight;
		dest.x = PosiX*(CardWidth+BoardSpacingX)+BoardSpacingX;
		dest.y = PosiY*(CardHeight+BoardSpacingY)+BoardSpacingY;
		dest.w = CardWidth;
		dest.h = CardHeight;
#ifdef DEBUG_CHEAT
		if ( NumCard==CARD_BACKDROP )
		{
			src.h = CardHeight/3;
			dest.h = CardHeight/3;
		}
#endif
		SDL_BlitSurface( CardsImage, &src, GameScreen, &dest );
		SDL_UpdateRects( GameScreen, 1, &dest );
	}
}

void ClBoard::DrawCards( bool bHideCards )
{
	if ( bHideCards )
		DisplayMessage( gettext("Displaying the game...") );
	else
		DisplayMessage( gettext("Displaying the preview...") );
	for ( int ScanY=0; ScanY<NbrCardsY*2; ScanY++ )
	{
		for ( int ScanX=0; ScanX<NbrCardsX; ScanX++ )
		{
			if ( bHideCards )
				DrawCard( CARD_BACKDROP, ScanX, ScanY );
			else
				DrawCard( CardNumber[ ScanX ][ ScanY ], ScanX, ScanY );
			SDL_Delay( 50 );
		}
	}
}

void ClBoard::PlaySoundCard( int NumCard )
{
	char Buffer[ LEN_PATH_AND_FILE ];
	char BufferFinal[ LEN_PATH_AND_FILE ];
	if ( NumCard==SAMPLE_FOUND )
		sprintf( Buffer, "%s/samplefound", CardsetDirectory );
	else if ( NumCard==SAMPLE_FINISHED )
		sprintf( Buffer, "%s/samplefinished", CardsetDirectory );
	else
		sprintf( Buffer, "%s/cardsample-%d", CardsetDirectory, NumCard+1 );
	if ( SoundCard )
	{
		Mix_HaltChannel(-1);
		Mix_FreeChunk( SoundCard );
	}
	// try to load .wav, and then .iff
	sprintf( BufferFinal, "%s.wav", Buffer );
// For the moment, use my function with IFF 8SVX support instead of one from SDL_mixer
//	SoundCard = Mix_LoadWAV( Buffer );
	SoundCard = My_LoadWAV( BufferFinal );
	if ( SoundCard==NULL )
	{
		sprintf( BufferFinal, "%s.iff", Buffer );
		SoundCard = My_LoadWAV( BufferFinal );
	}
	if ( SoundCard )
		Mix_PlayChannel(-1, SoundCard, 0);
	else
		printf("Failed to load sound file %s : %s\n", Buffer, SDL_GetError() );
}

void ClBoard::ListenASound( void )
{
	srand( SDL_GetTicks() );
	if ( NumPairListenedToFound==-1 || !ObjSetup.RuleKeepSameSound )
	{
		do
		{
			NumPairListenedToFound = rand()%NbrPairs;
		}
		while( PairFound[ NumPairListenedToFound ] );
		DisplayMessage( gettext("Listen !") );
		PlaySoundCard( NumPairListenedToFound );
		SDL_Delay( 1*1000 );
	}
}

void ClBoard::ClearScreen( bool DrawBackground )
{
	SDL_Rect rect;
	rect.x = 0;
	rect.y = 0;
	rect.w = DisplayWidth;
	rect.h = DisplayHeight;
	SDL_FillRect( GameScreen, &rect, SDL_MapRGB(GameScreen->format, 30, 30, 30) );
	if ( DrawBackground && BackgroundImage )
		SDL_BlitSurface( BackgroundImage, &rect, GameScreen, &rect );
	SDL_UpdateRects( GameScreen, 1, &rect );
}

void ClBoard::InitGame( void )
{
	GameScreen = SDL_SetVideoMode( DisplayWidth, DisplayHeight, 24, SDL_SWSURFACE | bSetFullScreen?SDL_FULLSCREEN:0 );
	if ( GameScreen==NULL )
		DisplayConstantErrorAndExit( "Failed to set video mode found from CardInfo.txt in the cardset directory" );
	
	ClearScreen( true/*DrawBackground*/ );
	InitFont(GameFont);
	char Buff[ 80 ];
	sprintf( Buff, "Marryampic2 : %s", CardsetDirectory );
	SDL_WM_SetCaption(Buff, "Marryampic2");

	int RawNumber[ NBR_PAIRS*2 ];
	for( int ScanPair=0; ScanPair<NBR_PAIRS; ScanPair++ )
		PairFound[ ScanPair ] = false;
	int ScanCard = 0;
	for( int ScanGene=0; ScanGene<2; ScanGene++ )
	{
		for( int NumPair=0; NumPair<NbrPairs; NumPair++ )
			RawNumber[ ScanCard++ ] = NumPair;
	}
	srand( SDL_GetTicks() );
	for( int ScanY=0; ScanY<NbrCardsY*2; ScanY++ )
	{
		for( int ScanX=0; ScanX<NbrCardsX; ScanX++ )
		{
			int RndInRaw;
			do
			{
				RndInRaw = rand()%(2*NbrPairs);
			}
			while( RawNumber[ RndInRaw ]==-1 );
			CardNumber[ ScanX ][ ScanY ] = RawNumber[ RndInRaw ];
			RawNumber[ RndInRaw ] = -1;
		}
	}
	PrevCardX = -1;
	PrevCardY = -1;
	FoundCardX[ 0 ] = -1;
	bFinished = false;
	NumPairListenedToFound = -1;
	PlayerNow = rand()%ObjSetup.NbrPlayers;

	for( int Scan=0; Scan<NBR_PAIRS*2; Scan++ )
		CleanCardsList[ Scan ] = -1;
	CleanArrayIndex = -1;
}

void ClBoard::CardClicked( int PosiX, int PosiY )
{
	int NumPairClicked = CardNumber[ PosiX ][ PosiY ];
	DrawCard( NumPairClicked, PosiX, PosiY );
	if ( PrevCardX==-1 && PrevCardY==-1 )
	{
		PrevCardX = PosiX;
		PrevCardY = PosiY;
	}
	else
	{
		ObjScores.AddPlayed( PlayerNow );
		bool bIsAPair = false;
		bool bIsTheSoundPair = false;
		if ( NumPairClicked==CardNumber[ PrevCardX ][ PrevCardY ] )
		{
			bIsAPair = true;
			if ( ObjSetup.RuleOnlySoundListened )
			{
				if ( NumPairClicked==NumPairListenedToFound )
					bIsTheSoundPair = true;
			}
		}

		/* a valid pair found ? (depending the rules selected) */
		if ( ( !ObjSetup.RuleOnlySoundListened && bIsAPair )
			|| ( ObjSetup.RuleOnlySoundListened && bIsAPair && bIsTheSoundPair ) )
		{
			CardNumber[ PosiX ][ PosiY ] = -1;
			CardNumber[ PrevCardX ][ PrevCardY ] = -1;
			PairFound[ NumPairClicked ] = true;
			DisplayPlayerMessage( PlayerNow, true/*bWin*/ );
			if ( !ObjSetup.RuleOnlySoundListened )
				PlaySoundCard( NumPairClicked );
			else
				PlaySoundCard( SAMPLE_FOUND );
			ObjScores.AddFound( PlayerNow );
			NumPairListenedToFound = -1;
			if ( FoundCardX[ 0 ]!=-1 )
			{
				DrawCard( CARD_BLANK, FoundCardX[ 0 ], FoundCardY[ 0 ] );
				DrawCard( CARD_BLANK, FoundCardX[ 1 ], FoundCardY[ 1 ] );
				FoundCardX[ 0 ] = -1;
			}
//////v0.8			else
//////			{
				SDL_Delay( 1000/*250*/ );
//////			}
			/* to clean this pair found later... */
			FoundCardX[ 0 ] = PosiX;
			FoundCardX[ 1 ] = PrevCardX;
			FoundCardY[ 0 ] = PosiY;
			FoundCardY[ 1 ] = PrevCardY;
			/* verify if all pairs found => end of game */
			bool bAllFound = true;
			for( int ScanPair=0; ScanPair<NbrPairs; ScanPair++ )
			{
				if ( !PairFound[ ScanPair ] )
					bAllFound = false;
			}
			if ( bAllFound )
				bFinished = true;
		}
		else
		{
			if ( ObjSetup.RuleOnlySoundListened && bIsAPair && !bIsTheSoundPair )
				DisplayMessage( gettext("This is not the good sound-pair !!!") );
			else
				DisplayMessage( gettext("This is not a pair...") );
			SDL_Delay( 1000 );
			DrawCard( CARD_BACKDROP, PosiX, PosiY );
			DrawCard( CARD_BACKDROP, PrevCardX, PrevCardY );
			PlayerNow = (PlayerNow+1)%ObjSetup.NbrPlayers;
		}
		PrevCardX = -1;
		PrevCardY = -1;
		if ( !bFinished )
		{
			if ( ObjSetup.RuleOnlySoundListened )
				ListenASound( );
			DisplayPlayerMessage( PlayerNow, false/*bWin*/ );
		}
	}
}

void ClBoard::ClickedAt( int ClickX, int ClickY )
{
	if ( ClickX>=BoardSpacingX && ClickY>=BoardSpacingY )
	{
		ClickX -= BoardSpacingX;
		ClickY -= BoardSpacingY;
		int PosiX = ClickX/(CardWidth+BoardSpacingX);
		int PosiY = ClickY/(CardHeight+BoardSpacingY);
		if ( ClickX-PosiX*(CardWidth+BoardSpacingX)<CardWidth && ClickY-PosiY*(CardHeight+BoardSpacingY)<CardHeight )
		{
			if ( !(PosiX==PrevCardX && PosiY==PrevCardY) && PosiX<NbrCardsX && PosiY<NbrCardsY*2)
			{
				if ( CardNumber[ PosiX ][ PosiY ]!=-1 )
					CardClicked( PosiX, PosiY );
			}
		}
	}
}

bool ClBoard::MouseWait( void )
{
	bool bExit = false;
	bool bAbort = false;
	SDL_Event event;
	// flush events before new one!
	while( SDL_PollEvent( &event ) );
	
	do
	{
		SDL_WaitEvent( &event );
		switch ( event.type )
		{
			case SDL_MOUSEBUTTONDOWN:
				bExit = true;
				break;
			case SDL_KEYDOWN:
				if ( event.key.keysym.sym==SDLK_ESCAPE )
				{
					bExit = true;
					bAbort = true;
				}
				break;
			case SDL_QUIT:
				bExit = true;
				bAbort = true;
				break;
		}
	}
	while( !bExit );
	return bAbort;
}

void ClBoard::TheGame( void )
{
	bool bAbort = false;
	InitGame( );
	ObjScores.InitScores( );
	if ( bMakeTheTest )
		TestMode( );
	/* show the cards */
	if ( ObjSetup.ShowCardsDuringSecs>0 )
	{
		char BufMsg[ 20 ];
		DrawCards( false );
		int DelayToShow = ObjSetup.ShowCardsDuringSecs*1000;
		Uint32 StartTime = SDL_GetTicks( );
		Uint32 EndTime = StartTime + DelayToShow;
		Uint32 CurrTime;
		do
		{
			CurrTime = SDL_GetTicks();
			int Disp = DelayToShow-(CurrTime-StartTime);
			sprintf( BufMsg, "< %d >", Disp>0?Disp/1000+1:0 );
			DisplayMessage( BufMsg );
			SDL_Delay( 10 );
		}
		while( CurrTime<EndTime && !VerifyAbort( ) );
	}

	DrawCards( true );
	SDL_SetTimer( 100, CleanCardCallbackPeriodic );

	if ( ObjSetup.RuleOnlySoundListened )
		ListenASound( );
	DisplayPlayerMessage( PlayerNow, false/*bWin*/ );

	SDL_Event event;
	do
	{
		// flush events before new one!
		while( SDL_PollEvent( &event ) );
		SDL_WaitEvent( &event );
		switch ( event.type )
		{
			case SDL_MOUSEBUTTONDOWN:
				ClickedAt( event.button.x, event.button.y );
				break;
			case SDL_KEYDOWN:
				if ( event.key.keysym.sym==SDLK_ESCAPE )
					bAbort = true;
				if ( event.key.keysym.sym==SDLK_SPACE && ObjSetup.RuleOnlySoundListened )
					PlaySoundCard( NumPairListenedToFound );
				break;
			case SDL_QUIT:
				bAbort = true;
				break;
		}
	}
	while( !bFinished && !bAbort );
	if ( bFinished )
	{
		SDL_Delay( 1000 );
		DisplayMessage( gettext("Click to see results...") );
		MouseWait( );
		SDL_SetTimer( 0, NULL );
		for( int Scan=0; Scan<NBR_PAIRS*2; Scan++ )
			CleanCardsList[ Scan ] = -1;
		CleanArrayIndex = -1;
		PlaySoundCard( SAMPLE_FINISHED );
		DisplayMessage( NULL );
		ObjScores.ShowScores( CardsetDirectory, DisplayWidth, DisplayHeight );
		SDL_Delay( 3000 );
		MouseWait( );
	}
	SDL_SetTimer( 0, NULL );
	for( int Scan=0; Scan<NBR_PAIRS*2; Scan++ )
		CleanCardsList[ Scan ] = -1;
	CleanArrayIndex = -1;
}

void ClBoard::TestMode( void )
{
	char BuffNumPair[ 100 ];
	int iPair = 0;
	bool bAbortTest = false;
	do
	{
		sprintf( BuffNumPair, "Test Mode : Picture & Sound Pair # %d", iPair+1 );
		DisplayMessage( BuffNumPair );
		DrawCard( iPair, NbrCardsX/2, NbrCardsY );
		PlaySoundCard( iPair );
		if ( MouseWait( ) )
			bAbortTest = true;
		iPair++;
	}
	while( iPair<NbrPairs && !bAbortTest );
	ClearScreen( true /*DrawBackground*/ );
}

ClScores::ClScores( )
{
	InitScores( );
}
void ClScores::InitScores( void )
{
	for ( int Player=0; Player<NBR_PLAYERS; Player++ )
	{
		Found[ Player ] = 0;
		Played[ Player ] = 0;
	}
}
void ClScores::AddFound( int NumPlayer )
{
	if ( NumPlayer>=0 && NumPlayer<NBR_PLAYERS-1 )
		Found[ NumPlayer ]++;
}
void ClScores::AddPlayed( int NumPlayer )
{
	if ( NumPlayer>=0 && NumPlayer<NBR_PLAYERS-1 )
		Played[ NumPlayer ]++;
}
void ClScores::DisplayImage( SDL_Surface * Image, int Width, int Height )
{
	SDL_Rect rect;
	rect.x = 0;
	rect.y = 0;
	rect.w = Width;
	rect.h = Height;
	SDL_BlitSurface( Image, &rect, GameScreen, &rect );
	SDL_UpdateRects( GameScreen, 1, &rect );
}
void ClScores::ShowScores( char * Path, int DispWidth, int DispHeight )
{
	char Buff[ LEN_PATH_AND_FILE ];
	SDL_Surface * EndImage;
	int Winner = -1;
	if ( ObjSetup.NbrPlayers>1 )
	{
		int BestScore = 0;
		for( int Player=0; Player<ObjSetup.NbrPlayers; Player++ )
		{
			if (Found[ Player ]==BestScore )
				Winner = -1;
			if (Found[ Player ]>BestScore )
			{
				BestScore = Found[ Player ];
				Winner = Player;
			}
		}
	}
	ObjBoard.ClearScreen( false /*DrawBackground*/ );

	sprintf( Buff, "%s/%s", Path, "picfinished.png" );
	EndImage = IMG_Load( Buff );
	if ( EndImage==NULL )
	{
		sprintf( Buff, "%s/%s", Path, "picfinished.jpeg" );
		EndImage = IMG_Load( Buff );
	}
	if ( EndImage )
	{
		DisplayImage( EndImage, DispWidth, DispHeight );
		SDL_FreeSurface( EndImage );
	}
	
	InitFont( MenuFont );
	sprintf( Buff, "%s :", gettext("RESULTS") );
	int PosiBaseX = (DispWidth-TextWidth(Buff))/2;
	PutString( GameScreen, PosiBaseX ,((DispHeight-HEIGHT)/2)+100, Buff );
	PosiBaseX = PosiBaseX-180;
	for( int Player=-1; Player<ObjSetup.NbrPlayers; Player++ )
	{
		int PosiY = ((DispHeight-HEIGHT)/2)+160 + (Player+1)*30;
		if ( Player>=0 )
		{
			PutString( GameScreen, PosiBaseX, PosiY, ObjSetup.PlayerName[ Player ] );
			if ( Winner==Player )
				PutString( GameScreen, PosiBaseX+1, PosiY+1, ObjSetup.PlayerName[ Player ] );
			sprintf( Buff, "%d", Found[ Player ] );
			PutString( GameScreen, PosiBaseX+210+30, PosiY, Buff );
			sprintf( Buff, "%d", Played[ Player ] );
			PutString( GameScreen, PosiBaseX+360+50, PosiY, Buff );

		}
		else
		{
			PutString( GameScreen, PosiBaseX, PosiY-10, gettext("Name") );
			PutString( GameScreen, PosiBaseX+210, PosiY-10, gettext("Found") );
			PutString( GameScreen, PosiBaseX+360, PosiY-10, gettext("Attempts") );
		}
	}
	SDL_UpdateRect( GameScreen, 0, 0, DispWidth, DispHeight );
}

int main( int argc, char *argv[] )
{
	if ( argc>1 )
	{
		if ( strcmp( argv[ 1 ], "--fullscreen" )==0 || strcmp( argv[ 1 ], "-f" )==0 )
			bSetFullScreen = true;
	}
	
	setlocale( LC_ALL, "" );
	bindtextdomain( "marryampic2", "/usr/share/locale" );
	textdomain( "marryampic2" );

	ObjSetup.LoadPreferences( );
	if ( SDL_Init( SDL_INIT_VIDEO | SDL_INIT_AUDIO | SDL_INIT_TIMER ) < 0 )
	{
		fprintf( stderr, "Unable to init SDL: %s\n", SDL_GetError() );
		exit( 1 );
	}
	atexit( SDL_Quit );
	GameFont = IMG_Load(BUILD_PATH "datas/SmallNeon.png");
	if ( GameFont==NULL )
		GameFont = IMG_Load(PREFIX_PATH_GAME "datas/SmallNeon.png");
	if ( GameFont==NULL )
	{
		fprintf( stderr, "Unable to load font file: %s\n", SDL_GetError() );
		exit( 1 );
	}
	MenuFont = IMG_Load(BUILD_PATH "datas/NeonFont.png");
	if ( MenuFont==NULL )
		MenuFont = IMG_Load(PREFIX_PATH_GAME "datas/NeonFont.png");
	if ( MenuFont==NULL )
	{
		fprintf( stderr, "Unable to load font file: %s\n", SDL_GetError() );
		exit( 1 );
	}
	GameScreen = SDL_SetVideoMode( WIDTH, HEIGHT, 24, SDL_SWSURFACE | bSetFullScreen?SDL_FULLSCREEN:0 );
	if ( GameScreen==NULL )
	{
		if ( bSetFullScreen )
			fprintf( stderr, "Unable to set 640x480 fullscreen video: %s\n", SDL_GetError() );
		else
			fprintf( stderr, "Unable to set 640x480 video: %s\n", SDL_GetError() );
		exit( 1 );
	}
	SDL_WM_SetCaption("Marryampic2", "Marryampic2");
	if (Mix_OpenAudio(AUDIO_FREQ, AUDIO_FORMAT, AUDIO_CHANNELS, AUDIO_SIZE) < 0)
		DisplayConstantErrorAndExit( "Unable to setup audio..." );

	while ( !ObjSetup.TheSetupPage( ) )
	{
		if ( ObjBoard.LoadDatas( ) )
			ObjBoard.TheGame( );
	}

	Mix_CloseAudio( );
	SDL_FreeSurface( GameFont );
	SDL_FreeSurface( MenuFont );
	return 0;
}

void DisplayErrorAndExit( char * ErrorMsg )
{
	bool bExit = false;
	printf( "Marryampic error:\n" );
	printf( "%s:\n", ErrorMsg );
	if ( GameScreen==NULL )
		GameScreen = SDL_SetVideoMode( WIDTH, HEIGHT, 24, SDL_SWSURFACE | bSetFullScreen?SDL_FULLSCREEN:0 );
	if ( GameScreen )
	{
		SDL_Rect rect;
		rect.x = 0;
		rect.y = 0;
		rect.w = WIDTH;
		rect.h = HEIGHT;
		SDL_FillRect( GameScreen, &rect, SDL_MapRGB(GameScreen->format, 70, 0, 0) );
		InitFont(GameFont);
		PutStringConstant( GameScreen, 0, 0, "Marryampic error : " );
		PutString( GameScreen, 0, 20, ErrorMsg );
		SDL_UpdateRects( GameScreen, 1, &rect );
	
		SDL_Event event;
		// flush events before new one!
		while( SDL_PollEvent( &event ) );
		do
		{
			SDL_WaitEvent( &event );
			switch ( event.type )
			{
				case SDL_MOUSEBUTTONDOWN:
					bExit = true;
					break;
				case SDL_KEYDOWN:
					if ( event.key.keysym.sym==SDLK_ESCAPE )
						bExit = true;
					break;
				case SDL_QUIT:
					bExit = true;
					break;
			}
		}
		while( !bExit );
	}

	Mix_CloseAudio( );
	SDL_FreeSurface( GameFont );
	SDL_FreeSurface( MenuFont );
	exit( 1 );
}
void DisplayConstantErrorAndExit( const char * ErrorMsg )
{
	DisplayErrorAndExit( (char *)ErrorMsg );
}


