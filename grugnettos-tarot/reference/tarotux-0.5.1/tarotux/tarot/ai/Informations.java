/*
 Copyright 2003-2005 Marie TONNELIER
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 
 This file is part of TaroTux.
 
 TaroTux is a free software ; you can redistribute it and/or modify
 it under the terms of the GNU General Public License as published by
 the Free Software Foundation ; either version 2 of the License, or
 (at your option) any later version.
 
 TaroTux is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY ; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 GNU General Public License for more details.
 
 You should have received a copy of the GNU General Public License
 along with TaroTux; if not, write to the Free Software
 Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA  02111-1307  USA
 
 More informations on http://www.gnu.org/licenses/gpl.html
 */

package tarotux.tarot.ai;

import tarotux.TaroTux;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Trick;

/**
 * Informations regroups all informations collected during a tarot game and that all players know :
 * <br>- visions : a vision of each player's hand
 * <br>- trumpsCount : trumps played count
 * <br>- clubCount : club cards played count
 * <br>- diamondCount : diamond cards played count
 * <br>- heartCount : heart cards played count
 * <br>- spadeCount : spade cards played count
 * <br>- playedPetit : boolean set at true if Petit has been played
 * <br>- played21 : boolean set at true if 21 has been played
 * <br>- excusePlayed : boolean set at true if Excuse has been played
 **/
public class Informations
{
	/* Private attributes */
	private Vision[] visions;
	private int trumpsCount;
	private int clubCount;
	private int diamondCount;
	private int heartCount;
	private int spadeCount;
	private boolean playedPetit;
	private boolean played21;
	private boolean playedExcuse;
	
	/**
	 * Creates initial informations
	 **/
	public Informations()
	{
		visions= new Vision[4];
		for(int i=0 ; i<4 ; i++)
			visions[i] = new Vision();
		trumpsCount = 0;
		clubCount = 0;
		diamondCount = 0;
		heartCount = 0;
		spadeCount = 0;
		playedPetit = false;
		played21 = false;
		playedExcuse = false;
	}
	
	/**
	 * Updates informations after a trick
	 * @param trick last trick played
	 **/
	public void update(Trick trick)
	{
		for(int i=0;i<4;i++)
		{
			/* Bouts update */
			if(trick.getCard(i).isBout())
				switch(trick.getCard(i).getValue())
				{
				case 1 :
					playedPetit = true;
					break;
				case 21 :
					played21 = true;
					break;
					//??? 0?
				case TaroTux.EXCUSE :
					playedExcuse = true;
				}
			/* Colors update */
			switch(trick.getCard(i).getColor())
			{
			case TaroTux.CLUB :
				clubCount ++;
			break;
			case TaroTux.DIAMOND :
				diamondCount ++;
			break;
			case TaroTux.HEART :
				heartCount ++;
			break;
			case TaroTux.SPADE :
				spadeCount ++;
			break;
			case TaroTux.TRUMP:
				trumpsCount ++;
			break;
			}
		}
		updateVisions(trick);
	}
	
	/**
	 * Update 4 players visions
	 * @param trick last trick played
	 **/
	private void updateVisions(Trick trick)
	{
		int i=0, j, max=0, orientation, colorRequested=trick.colorRequested();
		Card card;
		if(trick.getCard(0).getColor() == TaroTux.EXCUSE)
			i++;
		for(j=i ; j<4 ; j++)
		{
			card = trick.getCard(j);
			orientation = card.getOwner().getOrientation();
			/* Cuts update */
			if(card.getColor() != colorRequested)
				updateCut(orientation,colorRequested);
			/* Trumps update */
			if(card.getColor() == TaroTux.TRUMP)
			{
				visions[orientation].setTrumpsPlayedCount(visions[orientation].getTrumpsPlayedCount() + 1);
				if(card.getValue() < max)
					visions[orientation].setHighestTrump(max);
				else
					max = card.getValue();
			}
		}
	}
	
	/**
	 * Updates a player's cuts
	 * @param orientation index of vision to update
	 * @param color color requested
	 **/
	private void updateCut(int orientation, int color)
	{
		switch(color)
		{
		case TaroTux.CLUB :
			visions[orientation].setHasClub(false);
		break;
		case TaroTux.DIAMOND :
			visions[orientation].setHasDiamond(false);
		break;
		case TaroTux.HEART :
			visions[orientation].setHasHeart(false);
		break;
		case TaroTux.SPADE :
			visions[orientation].setHasSpade(false);
		break;
		case TaroTux.TRUMP :
			visions[orientation].setHasTrump(false);
		break;
		}
	}
	
	/**
	 * Calculates cards played in given color count
	 * @param color color to search for
	 * @return cards count
	 **/
	int cardsPlayedCount(int color)
	{
		switch(color)
		{
		case TaroTux.CLUB :
			return(clubCount);
		case TaroTux.DIAMOND :
			return(diamondCount);
		case TaroTux.HEART :
			return(heartCount);
		case TaroTux.SPADE :
			return(spadeCount);
		case TaroTux.TRUMP :
			return(trumpsCount);
		}
		return(0);
	}
	
	
	/* Get/Set methods */
	
	/* TrumpsCount */
	
	/**
	 * Gets trumps count
	 * @return count of trumps already played
	 **/
	public int getTrumpsCount()
	{
		return(trumpsCount);
	}
	
	/* PlayedPetit */
	
	/**
	 * Gets playedPetit
	 * @return boolean set at true if Petit has been played, flase otherwise
	 **/
	public boolean getPlayedPetit()
	{
		return(playedPetit);
	}
	
	/* Visions */
	
	/**
	 * Gets a player's vision
	 * @param orientation player's orientation
	 * @return a players's vision
	 **/
	public Vision getVision(int orientation)
	{
		return(visions[orientation]);
	}
}

