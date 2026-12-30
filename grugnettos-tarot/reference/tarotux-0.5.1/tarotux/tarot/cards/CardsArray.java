/*
 Copyright 2003-2005 Marie TONNELIER
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 Thanks to Marlene, Thomas and Franck (ESIAL 3A) for big bugs correction!
 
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

import tarotux.TaroTux;

/**
 * Cards array super class
 **/
//TODO This class sucks : you have to look all cards until you find the one you look for
// or to know its index
// The ultimate solution might be a Hashtable of Hashtable (where keys are respectively color and value)
// or maybe a Hash2D (if it's usefull to access to all cards having the same value)
public abstract class CardsArray
{
	// Debug
	public void display()
	{
		String s = "";
		for(int i = 0 ; i<getLength() ; i++)
			if(getCard(i) != null)
				s += getCard(i).toString() + "\t";
		System.out.println(s);
	}
	
	/* Private attributes */
	private Card[] array;
	
	/**
	 * Sort a cards array
	 * @param length cards array length
	 **/
	public void sort(int length)
	{
		int color, i, j=0, n, k=0;
		Card[] colorArray = new Card[21], newArray = new Card[length];
		
		/* 4 colors + trumps */
		for(color=TaroTux.CLUB ; color<TaroTux.EXCUSE ; color++)
		{
			/* Color sort */
			for(i=0 ; i<length ; i++)
			{
				if(array[i].getColor() == color)
				{
					colorArray[j] = array[i];
					j++;
				}
			}
			/* Cards in this color sort if needed */
			if(j > 1)
				colorArray = sortColorArray(colorArray,j);
			i = 0;
			n = j - 1;
			
			/* Puts color array into new array */
			while(i <= n)
			{
				newArray[k]=colorArray[i];
				i++;
				k++;
			}
			j=0;
		}
		
		/* Excuse */
		for(i=0 ; i<length ; i++)
			if(array[i].getColor() == TaroTux.EXCUSE)
				newArray[k] = array[i];
			
		array = newArray;
	}
	
	/**
	 * Sorts a color array (an array where all cards are in the same color)
	 * and sets their states to IN_HAND
	 * @param colorArray color array to sort
	 * @param length color array's length
	 * @return sorted color array
	 **/
	private Card[] sortColorArray(Card[] colorArray, int length)
	{
		int i;
		Card[] newArray = new Card[21];
		for(i=0 ; i<length ; i++)
			newArray[i] = lowestCard(length,colorArray);
		try
		{
			for(i=0 ; i<length ; i++)
				newArray[i].setState(TaroTux.IN_HAND);
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
		return(newArray);
	}
	
	/**
	 * Searches for lowest card in a given cards array
	 * @param length length of usefull cards array
	 * @param array a cards array
	 * @return lowest card in hand and set its state to Played
	 **/
	private Card lowestCard(int length, Card[] array)
	{
		Card lowest = array[0];
		int lowestValue = 99;
		if(lowest.getState() == TaroTux.IN_HAND ||(lowest.getState() == TaroTux.TO_DOG))
			lowestValue = lowest.getValue();
		for(int i=0 ; i<length ; i++)
			if((array[i].getValue() < lowestValue) && ((array[i].getState() == TaroTux.IN_HAND)
					|| (array[i].getState() == TaroTux.TO_DOG)))
			{
				lowestValue = array[i].getValue();
				lowest = array[i];
			}
		try
		{ lowest.setState(TaroTux.PLAYED); }
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
		return(lowest);
	}
	
	/**
	 * Search for a card's index, knowing this card's value (no trumps and only card in hand)
	 * @param value card's value
	 * @return card's index or -1 if there is no card having this value
	 **/
	public int getCardIndex(int value)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == value) && (array[i].getState() == TaroTux.IN_HAND) && (array[i].getColor() != TaroTux.TRUMP))
				return(i);
		return(-1);
	}
	
	/**
	 * Search for a card's index, knowing this card's value and color (no trumps and only card in hand)
	 * @param value card's value
	 * @param color card's color
	 * @return card's index or -1 if there is no card having this value and this color
	 **/
	public int getCardIndex(int value, int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == value) && (array[i].getColor() == color) && (array[i].getState() == TaroTux.IN_HAND))
				return(i);
		return(-1);
	}
	
	/**
	 * Search if at least one card in hand and in given color exist in cards array
	 * @param color color to search for
	 * @return boolean set at true if at least one card in this color exists
	 **/
	public boolean hasColor(int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == color) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates trumps in hand count
	 * @return trumps count
	 **/
	public int trumpsCount()
	{
		int count=0, i;
		for(i=0 ; i<array.length ; i++)
			if((array[i].getColor() == TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				count++;
		return(count);
	}
	
	/**
	 * Search if there is at least one bout in hand in cards array
	 * @return boolean set at true if there is, false otherwise
	 **/
	public boolean hasBout()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].isBout()) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates bouts in hand count
	 * @return bouts count
	 **/
	public int boutsCount()
	{
		int count=0, i;
		for(i=0 ; i<array.length ; i++)
			if((array[i].isBout()) && (array[i].getState() == TaroTux.IN_HAND))
				count++;
		return(count);
	}
	
	/**
	 * Determinates if Petit is in hand
	 * @return boolean if Petit is in cards array, false otherwise
	 **/
	public boolean hasPetit()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == 1) && (array[i].getColor() == TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if Excuse is in hand
	 * @return boolean if Excuse is in cards array, false otherwise
	 **/
	public boolean hasExcuse()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == TaroTux.EXCUSE) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if 21 is in hand
	 * @return boolean if 21 is in cards array, false otherwise
	 **/
	public boolean has21()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == 21) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if cards array contains a poignee (with cards in hand)
	 * @return boolean set at true if there is a poignee, false otherwise
	 **/
	public int hasPoignee()
	{
		int count=boutsCount();
		if(count < 10)
			return(TaroTux.NONE);
		else if(count < 13)
			return(TaroTux.SIMPLE);
		else if(count<15)
			return(TaroTux.DOUBL);
		else
			return(TaroTux.TRIPLE);
	}
	
	/**
	 * Determinates if a cards array has a long suit of a given color (more than 6 cards)
	 * @param color color to search for
	 * @return boolean set at true if cards array contains a long suit of this color
	 **/
	public boolean hasLongSuit(int color)
	{
		return(sameColorCount(color) > 6);
	}
	
	/**
	 * Searches if a cards array contains a card in given color and value (card in hand only)
	 * @param value cards's value to serach for
	 * @param color cards's color tosearch for
	 * @return boolean set at true if this card exists in this cards array, false otherwise
	 **/
	public boolean hasCard(int value, int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == value) && (array[i].getColor() == color) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if there is a King in hand in cards array
	 * @return boolean set at true if there is a King, false otherwise
	 **/
	public boolean hasKing()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == TaroTux.KING) && (array[i].getColor()!=TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if the King of a given color is contained in cards array (in hand)
	 * @param color King's color to search for
	 * @return boolean if this King exists
	 **/
	public boolean hasKing(int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == color) && (array[i].getValue() == TaroTux.KING) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if there is a Queen in hand in cards array
	 * @return boolean set at true if there is a Queen, false otherwise
	 **/
	public boolean hasQueen()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == TaroTux.QUEEN) && (array[i].getColor()!=TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if the Queen of a given color is contained in cards array (in hand)
	 * @param color Queen's color to search for
	 * @return boolean if this Queen exists
	 **/
	public boolean hasQueen(int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == color) && (array[i].getValue() == TaroTux.QUEEN) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if there is a Knight in hand in cards array
	 * @return boolean set at true if there is a Knight, false otherwise
	 **/
	public boolean hasKnight()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() ==TaroTux.KNIGHT) && (array[i].getColor()!=TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if the Knight of a given color is contained in cards array (in hand)
	 * @param color Knight's color to search for
	 * @return boolean if this Knight exists
	 **/
	public boolean hasKnight(int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == color) && (array[i].getValue() == TaroTux.KNIGHT) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if there is a Jack in hand in cards array
	 * @return boolean set at true if there is a Jack, false otherwise
	 **/
	public boolean hasJack()
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getValue() == TaroTux.JACK) && (array[i].getColor()!=TaroTux.TRUMP) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Determinates if the Jack of a given color is contained in cards array (in hand)
	 * @param color Jack's color to search for
	 * @return boolean if this Jack exists
	 **/
	public boolean hasJack(int color)
	{
		for(int i=0 ; i<array.length ; i++)
			if((array[i].getColor() == color) && (array[i].getValue() == TaroTux.JACK) && (array[i].getState() == TaroTux.IN_HAND))
				return(true);
		return(false);
	}
	
	/**
	 * Computes same color cards count (cards in hand only)
	 * @param color color to search
	 * @return this color cards count
	 **/
	public int sameColorCount(int color)
	{
		int count = 0;
		for(int i=0 ; i<array.length ; i++)
			if(array[i].getColor() == color && array[i].getState() == TaroTux.IN_HAND)
				count++;
		return(count);
	}
	
	/**
	 * Searches the lowest card in hand index (non trump and non king)
	 * @return lowest card index
	 **/
	public int lowestCard()
	{
		/* minValue Initialisation */
		int index, j = 0;
		while(array[j].getColor() > TaroTux.SPADE)
			j++;
		int minValue = array[j].getValue();
		/* index initialisation */
		index = j;
		while(array[index].getState() != TaroTux.IN_HAND)
			index++;
		/* Search */
		for(int i=j+1 ; i<array.length ; i++)
			if((array[i].getValue() < minValue) && (array[i].getState() == TaroTux.IN_HAND) && (array[i].getColor() < TaroTux.TRUMP) && array[i].getValue() != TaroTux.KING)
			{
				index=i;
				minValue = array[i].getValue();
			}
		return(index);
	}
	
	/**
	 * Determinates points count contained in a cards array
	 * @return number of points
	 **/
	public float pointsCount()
	{
		float count = 0;
		for(int i=0 ; i<array.length ; i++)
			count = count + array[i].getPoints();
		return(count);
	}
	
	/**
	 * Searches the highest card (except Petit) in hand in a specific color
	 * @param color color to search
	 * @return highest card in this color
	 **/
	public Card highestInColor(int color)
	{
		/* highest initialisation */
		Card highest;
		int j=0;
		while(array[j].getState() != TaroTux.IN_HAND)
			j++;
		highest = array[j];
		
		/* maxValue initialisation */
		int maxValue = 0;
		if(highest.getColor() == color && highest.getState() == TaroTux.IN_HAND && !(color == TaroTux.TRUMP && highest.getValue() == 1))
			maxValue = highest.getValue();
		
		/* Search */
		for(int i=j ; i<array.length ; i++)
			if(array[i].getValue() > maxValue && array[i].getColor() == color && array[i].getState() == TaroTux.IN_HAND && !(color == TaroTux.TRUMP && array[i].getValue() == 1))
			{
				maxValue = array[i].getValue();
				highest = array[i];
			}
		return(highest);
	}
	
	/**
	 * Searches the lowest card (except Petit) in hand in a specific color
	 * @param color color to search
	 * @return lowest card in this color
	 **/
	public Card lowestInColor(int color)
	{
		Card lowest;
		int j=0;
		
		/* lowest initialisation */
		while(array[j].getState() != TaroTux.IN_HAND)
			j++;
		lowest = array[j];
		
		/* minValue initialisation */
		int minValue = 99;
		if(lowest.getColor() == color && lowest.getState() == TaroTux.IN_HAND && !(color == TaroTux.TRUMP && lowest.getValue() == 1))
			minValue = lowest.getValue();
		
		/* Search */
		for(int i=j ; i<array.length ; i++)
			if(array[i].getValue() < minValue && array[i].getColor() == color && array[i].getState() == TaroTux.IN_HAND && !(color == TaroTux.TRUMP && array[i].getValue() == 1))
			{
				minValue = array[i].getValue();
				lowest = array[i];
			}
		return(lowest);
	}
	
	
	/* Get/Set methods */
	
	/**
	 * Gets the card at given index
	 * @param index index of the card in array
	 * @return card at this index
	 **/
	public Card getCard(int index) throws ArrayIndexOutOfBoundsException
	{
		if((index < 0) || (index > getLength()))
			throw new ArrayIndexOutOfBoundsException(index);
		else
			return(array[index]);
	}
	
	/**
	 * Gets card with given value and given color
	 * @param value card's value
	 * @param color card's color
	 * @return Card object corresponding to given values or null if no card has those value and color
	 **/
	/*
	 public static Card getCard(int color, int value) {
	 for(int index=0 ; index >= getLength() ; index++)
	 if((array[index].getColor() == color) && (array[index].getValue() == value))
	 return array[index];
	 return null;
	 }
	 */
	
	/**
	 * Sets the card at given index
	 * @param index to put card
	 * @param card card to set at this index
	 **/
	public void setCard(int index, Card card) throws ArrayIndexOutOfBoundsException
	{
		if((index < 0) || (index > getLength()))
			throw new ArrayIndexOutOfBoundsException(index);
		else
			array[index] = card;
	}
	
	/**
	 * Sets cards array
	 * @param array cards array
	 **/
	public void setArray(Card[] array)
	{
		this.array = array;
	}
	
	/**
	 * Gets cards array
	 * @return cards array
	 **/
	public Card[] getArray()
	{
		return(array);
	}
	
	/**
	 * Gets cards array length
	 * @return length
	 **/
	public int getLength()
	{
		return(array.length);
	}
}
