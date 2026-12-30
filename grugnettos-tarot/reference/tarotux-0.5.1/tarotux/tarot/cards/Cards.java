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

package tarotux.tarot.cards;

import java.beans.PropertyVetoException;
import java.util.Random;

import javax.swing.ImageIcon;

import tarotux.TaroTux;
import tarotux.tarot.Player;

/**
 * A cards array
 * <br>
 * This cards array contains all 78 tarot cards :
 * <br> - 14 cards of each 4 colors (Club, Diamond, Heart ans Spade)
 * <br> - 21 trumps, numeroted from 1 to 21, 1 is also called "Petit"
 * <br> - 1 Excuse (a kind of joker)
 * <br> Those 78 cards contains 3 "bouts" : Petit, 21 and Excuse
 **/

//TODO Unify Cards and CardsArray
public class Cards extends CardsArray
{
	/**
	 * Creates all 78 cards
	 **/
	public Cards()
	{
		int i, j, index;
		
		try
		{
			/* Array initialisation */
			setArray(new Card[78]);
			for(i=0 ; i<78 ; i++)
				setCard(i,new Card());
			
			/* Colors initialisation */
			index = 0;
			/* Club, Diamond, Heart and Spade */
			for(i=TaroTux.CLUB ; i<TaroTux.TRUMP ; i++)
			{
				for(j=0 ; j<14 ; j++)
					getCard(index+j).setColor(i);
				index = index + 14;
			}
			/* Excuse */
			getCard(56).setColor(TaroTux.EXCUSE);
			/* Trumps */
			for(i=57;i<78;i++)
				getCard(i).setColor(TaroTux.TRUMP);
			
			/* Values initialisation */
			/* Non trumps */
			//??? a verifier
			index = 0;
			for(i=0 ; i<=14 ; i++)
			{
				for(j=0 ; j<5 ; j++)
				{
					getCard(index).setValue(i);
					index += 14;
				}
				index = i;
			}
			/* Trumps */
			for(i=0 ; i<22 ; i++)
				getCard(56+i).setValue(i);
			
			/* Points initialisation */
			/* Non faces and non bout trumps = 0,5 point*/
			index = 0;
			for(i=0 ; i<5 ; i++)
			{
				for(j=0; j<10;j++)
					getCard(j+index).setPoints((float)0.5);
				index = index + 14;
			}
			for(i=66;i<77;i++)
				getCard(i).setPoints((float)0.5);
			/* Faces */
			/* Jacks = 1,5 points */
			for(i=10 ; i<56 ; i=i+14)
				getCard(i).setPoints((float)1.5);
			/* Knights = 2,5 points */
			for(i=11 ; i<56 ; i=i+14)
				getCard(i).setPoints((float)2.5);
			/* Queens = 3,5 points */
			for(i=12 ; i<56 ; i=i+14)
				getCard(i).setPoints((float)3.5);
			/* Kings = 4,5 points */
			for(i=13 ; i<56 ; i=i+14)
				getCard(i).setPoints((float)4.5);
			/* Bouts = 4,5 points */
			getCard(56).setPoints((float)4.5);
			getCard(57).setPoints((float)4.5);
			getCard(77).setPoints((float)4.5);
			
			/* Bouts initialisation */
			getCard(56).setBout(true);
			getCard(57).setBout(true);
			getCard(77).setBout(true);
			
			/* Images initialisation */
			String fileName;
			for(i=0 ; i<78 ; i++)
			{
				if(i<10)
					fileName = "/tarotux/tux/images/cards/0" + new Integer(i).toString() + ".gif";
				else
					fileName = "/tarotux/tux/images/cards/" + new Integer(i).toString() + ".gif";
				getCard(i).setImage(new ImageIcon(getClass().getResource(fileName)));
				//				getCard(i).getImage().setToolTipText(getCard(i).toString());
			}
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
	}
	
	/**
	 * Deals all 78 cards to the 4 player and to the chien
	 * @param players 4 players array
	 * @param chien chien
	 */
	public void deal(Player[] players, Chien chien)
	{
		int i, j, index;
		try
		{
			/* States initialisation */
			for(i=0 ; i<78 ; i++)
				getCard(i).setState(TaroTux.NON_DEALED);
			
			Random generator = new Random();
			index = generator.nextInt(78);
			/* For each player */
			for(i=0 ; i<4 ; i++)
				/* 18 cards per player */
				for(j=0 ; j<18 ; j++)
				{
					while(getCard(index).getState() != TaroTux.NON_DEALED)
						index = generator.nextInt(78);
					/* Deal of this card to current player */
					players[i].getHand().setCard(j,getCard(index));
					getCard(index).setOwner(players[i]);
					getCard(index).setState(TaroTux.IN_HAND);
				}
			/* Chien cards */
			for(i=0 ; i<6 ; i++)
			{
				while(getCard(index).getState() != TaroTux.NON_DEALED)
					index = generator.nextInt(78);
				chien.setCard(i,getCard(index));
				getCard(index).setState(TaroTux.TO_DOG);
			}
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
		
		/* Cards sort */
		/* Players */
		for(i=0 ; i<4 ; i++)
			players[i].getHand().sort(18);
		/* Chien */
		chien.sort(6);
	}
	
	/**
	 * Checks if a card has been played
	 * @param index card to check index
	 * @return boolean set at true if card has been played, false otherwise
	 */
	public boolean played(int index)
	{
		return(getCard(index).getState() == TaroTux.PLAYED);
	}
}
