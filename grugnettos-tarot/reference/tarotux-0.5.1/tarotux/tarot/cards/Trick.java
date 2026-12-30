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

import tarotux.TaroTux;
import tarotux.tarot.Player;


/**
 * A trick contains 4 cards played during a trick
 **/
public class Trick extends CardsArray
{
	/**
	 * Creates an empty trick
	 **/
	public Trick()
	{
		setArray(new Card[4]);
		//for(int i=0; i<4 ; i++)
		//setCard(i,new Card());
	}
	
	public void addCard(Card card)
	{
		//System.out.println("addCard()");
		
		for(int i = 0; i < 4; i++)
		{
			if(getCard(i) == null)
			{
				//System.out.println("setCard(" + i + ")");
				setCard(i, card);
				break;
			}
			
			//else
			//System.out.println("card[" + i + "] != null, : " + getCard(i));
		}
	}
	
	/**
	 * Resets trick (sets all cards to 0 of Club)
	 **/
	public void reset()
	{
		for(int i=0; i<4 ; i++)
			//setCard(i,new Card());
			setCard(i, null);
	}
	
	/**
	 * Determinates the trick's master
	 * @return trick's master
	 **/
	public Player getMaster()
	{
		Card best;
		Player player = getCard(0).getOwner();
		//System.out.println("player : " + player);
		best = highestCard();
		
		if(best == null)
			return(player);
		
		for(int i=0 ; i<4 ; i++)
		{
			if(getCard(i).equals(best))
			{
				//System.out.println("best owner = " + getCard(i).getOwner());
				return(getCard(i).getOwner());
			}
		}
		return(player);
	}
	
	/**
	 * Determinates requested color in a trick
	 * @return color requested
	 **/
	public int colorRequested()
	{
		if(getCard(0) == null)
			return(0);
		
		if(getCard(0).getColor() == TaroTux.EXCUSE)
		{
			if(getCard(1) == null)
				return(0);
			
			else
				return(getCard(1).getColor());
		}
		else
			return(getCard(0).getColor());
	}
	
	/**
	 * Determinates the highest card played in a trick
	 * @return highest card
	 **/
	public Card highestCard()
	{
		//Card best = new Card(), temp;
		Card best, temp;
		int i, first=0, color=colorRequested();
		
		if(getCard(0) != null)
			if(getCard(0).getColor() == TaroTux.EXCUSE)
				first++;
			
		if(getCard(first) == null)
		{
			//System.out.println("first card = null !!!");		
			return(null);
		}
		
		best = getCard(first);
		
		//for(i=first ; i<4 ; i++)
		for(i=first + 1; i<4 ; i++)
		{
			temp = getCard(i);
			
			if(temp != null)
			{
				//if(temp.getState() == TaroTux.PLAYED)
				{
					/* Trump */
					//if(best != null)
					{
						if(best.getColor() == TaroTux.TRUMP)
						{
							//System.out.println("trump ok");
							
							//if(temp.getColor() == TaroTux.TRUMP)
							//  System.out.println("temp color ok");
							
							//System.out.println("tempValue = " + temp.getValue() + ", bestValue = " + best.getValue());
							
							if((temp.getColor() == TaroTux.TRUMP) && (temp.getValue() > best.getValue()))
								best = temp;
							/* Color */
						}
						else
						{
							//System.out.println("else..");
							//System.out.println("tempColor = " + temp.getColor() + ", bestColor = " + best.getColor());
							//System.out.println("tempValue = " + temp.getValue() + ", bestValue = " + best.getValue());
							
							if((temp.getColor() == best.getColor()) && (temp.getValue() > best.getValue())
									|| (temp.getColor() == TaroTux.TRUMP))
								best = temp;
						}
					}
				}
			}
		}
		
		//if(best == null)
		//  System.out.println("highestCard() : return null !!!!!!!!!!!!!!!!!!!");
		
		return(best);
	}
	
	/**
	 * Determinates if Excuse has been played in trick
	 * @return boolean if Excuse has been played, false otherwise
	 **/
	public boolean excusePlayed()
	{
		for(int i=0 ; i<4 ; i++)
			if(getCard(i) != null && getCard(i).getColor() == TaroTux.EXCUSE)
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if Petit has been played in trick
	 * @return boolean if Petit has been played, false otherwise
	 **/
	public boolean petitPlayed()
	{
		for(int i=0 ; i<4 ; i++)
			if(getCard(i) != null && (getCard(i).getColor() == TaroTux.TRUMP) && (getCard(i).getValue() == 1))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if someone has cut in trick
	 * @return boolean set at true if someone has cut, false otherwise
	 **/
	public boolean someoneHasCut()
	{
		if(colorRequested() != TaroTux.TRUMP)
			for(int i=0 ; i<4 ; i++)
				if(getCard(i) != null && getCard(i).getColor() == TaroTux.TRUMP)
					return(true);
		return(false);
	}
	
	/**
	 * Determinates trick's points count
	 * @return trick's point count
	 **/
	public float pointsCount()
	{
		float points = (float)0;
		for(int i=0 ; i<4 ; i++)
			points += getCard(i).getPoints();
		return(points);
	}
	
	/**
	 * Determinates bouts count contained in a trick
	 * @return bouts count
	 **/
	public int getBoutsCount()
	{
		int count=0, i;
		for(i=0 ; i<4 ; i++)
			if(getCard(i).isBout())
				count++;
		return(count);
	}
	
	/**
	 * Determinates if Excuse has been played in this trick
	 * @return boolean set at true if Excuse has been played, false otherwise
	 **/
	public boolean hasExcuse()
	{
		for(int i=0 ; i<getLength() ; i++)
			if(getCard(i).getColor() == TaroTux.EXCUSE)
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if Petit has been played in this trick
	 * @return boolean set at true if Petit has been played, false otherwise
	 **/
	public boolean hasPetit()
	{
		for(int i=0 ; i<getLength() ; i++)
			if((getCard(i).getValue() == 1) && (getCard(i).getColor() == TaroTux.TRUMP))
				return(true);
		return(false);
	}
}
