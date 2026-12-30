/*
 Copyright 2003-2005 Marie TONNELIER
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 Thanks to Bertrand LEMAITE, Jean Daniel PIKUS and Julien STANKIEWICZ (ESIAL 3A) for bugs correction!
 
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

import java.util.Random;

import tarotux.TaroTux;

/**
 * An hand contains 18 (or 24) cards owned by a player
 **/
//TODO Replace == 17 with == getLenght()
public class Hand extends CardsArray //implements MouseListener
{
	/**
	 * Constructeur
	 **/
	public Hand()
	{
		setArray(new Card[18]);
	}
	
	/**
	 * Updates hand after ecart : replaces 24 cards hand with 6 cards in ecart by a 18 cards hand
	 **/
	public void updateAfterEcart()
	{
		int i, j;
		Card card;
		Card[] newHand = new Card[18];
		for(i=0, j=0 ; i<24 ; i++)
		{
			card = getCard(i);
			if(card.getState() != TaroTux.ECARTED)
			{
				newHand[j] = getCard(i);
				//System.out.println("newHand : color = " + newHand[j].getColor() + ", value = " + newHand[j].getValue());
				j++;
			}
		}
		setArray(newHand);
	}
	
	/**
	 * Determinates color corresponding to the shortest cut
	 * @param array a 4 integers array containing, for each 4 colors, cards in hand count
	 * @return color of the shortest cut
	 **/
	public int shortestCut(int[] array)
	{
		int color, cut = -1, shortest = 10;
		for(color = TaroTux.CLUB ; color < TaroTux.TRUMP ; color++)
			if(!hasKing(color))
				if(array[color] < shortest)
				{
					shortest = array[color];
					cut = color;
				}
		return(cut);
	}
	
	/**
	 * Determinates color corresponding to the second shortest cut
	 * @param array a 4 integers array containing, for each 4 colors, cards in hand count
	 * @param shortestCut color of the shortest cut
	 * @return color of the second shortest cut
	 **/
	public int secondShortestCut(int[] array, int shortestCut)
	{
		int cut = 0, shortest = 10, color;
		for (color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
			if(color != shortestCut)
				if (!hasKing(color))
					if(array[color] < shortest)
					{
						shortest = array[color];
						cut = color;
					}
		return(cut);
	}
	
	/**
	 * Determinates which color a player has to play according to color requested and cards he has in hand
	 * @param color requested color
	 * @return color to play
	 **/
	public int colorToPlay(int color)
	{
		/* Player has requested color */
		if(hasColor(color))
			return(color);
		/* Player can cut */
		else if(hasColor(TaroTux.TRUMP))
			return(TaroTux.TRUMP);
		/* Player piss off */
		else
			return(TaroTux.ALL);
	}
	
	/**
	 * Searches the best card a player owned in given color
	 * @param color color to search for
	 * @return card to play or null
	 **/
	public Card getBestCard(int color)
	{
		Card best;
		int i=0, j;
		// If color is ALL, look for given color
		if(color != TaroTux.ALL) {
			while((getCard(i).getColor() != color) || (getCard(i).getState() != TaroTux.IN_HAND)) {
				if(i == 17)
					return null;
				i++;
			}
		}
		else {
			while((getCard(i).getColor() != color) || (getCard(i).getState() != TaroTux.IN_HAND))
			{
				if(i == 17)
					return(null);
				i++;
			}
			best = getCard(i);
			for(j=i+1 ; j<getLength() ; j++)
				if((getCard(j).getColor() == color) && (getCard(j).getState() == TaroTux.IN_HAND) && (getCard(j).getValue() > best.getValue())) {
					// Avoid exception
					if(i == 17)
						return null;
					best = getCard(j);
				}
			return(best);
		}
		return null;
	}
	
	/**
	 * Determinates the worst card a player owns in given color
	 * @param color color to play
	 * @return the worst card or null
	 **/
	public Card getWorstCard(int color)
	{
		Card worst;
		int i=0, j;
		while((getCard(i).getColor() != color) || (getCard(i).getState() != TaroTux.IN_HAND))
		{
			if(i==17)
				return (null);
			i++;
		}
		worst = getCard(i);
		for(j=i+1 ; j<getLength() ; j++)
			if((getCard(j).getColor() == color) && (getCard(j).getState() == TaroTux.IN_HAND) && (getCard(j).getValue() < worst.getValue())) {
				worst = getCard(j);
			}
		return(worst);
	}
	
	/**
	 * Gets the worst card a player owns
	 * @return the worst card to play
	 **/
	public Card getWorstCard()
	{
		Card worst;
		int i=0, j;
		while(getCard(i).getState() != TaroTux.IN_HAND) {
			// Avoid exception!
			if (i == 17)
				return null;
			i++;
		}
		
		worst = getCard(i);
		if(worst.getValue() == 1)
			return(worst);
		for(j=i+1 ; j<getLength() ; j++)
		{
			if((getCard(j).getState() == TaroTux.IN_HAND) && (getCard(j).getValue() < worst.getValue()))
				worst = getCard(j);
			if(worst.getValue() == 1)
				return(worst);
		}
		return(worst);
	}
	
	/**
	 * Gets trump just upper than a given value
	 * @param value value of an opponent's trump a player
	 * @return trump to play or null
	 **/
	public Card getUpperTrump(int value)
	{
		if(!hasColor(TaroTux.TRUMP))
		{
			if(hasExcuse())
				return getCard(getCardIndex(0));
			else
				return null;
		}
		Card card;
		int i=0, j;
		/* Initialisation of card */
		while((i < getLength()) && ((getCard(i).getColor() != TaroTux.TRUMP) ||
				(getCard(i).getState() != TaroTux.IN_HAND) || (getCard(i).getValue() < value)))
			i++;
		// Avoid exception
		if((i == 0) || (i == 18))
			return null;
		card = getCard(i);
		/* Search of a trump lower than card and upper than value */
		for(j=i+1 ; j<getLength() ; j++)
			if((getCard(j).getColor() == TaroTux.TRUMP) && (getCard(j).getState() == TaroTux.IN_HAND) &&
					(getCard(j).getValue() >value) && (getCard(j).getValue() < card.getValue()))
				card = getCard(j);
		return card;
	}
	
	/**
	 * Gets a court card
	 * @return a court or null if player has no court
	 **/
	public Card getCourt()
	{
		for(int color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
			if((sameColorCount(color) == 1) || (sameColorCount(color) == 2))
				return(highestInColor(color));
		return(null);
	}
	
	/**
	 * Gets a random card owned by player and in given color
	 * @param color color to play
	 * @return card to play
	 **/
	public Card getRandom(int color)
	{
		if(color != TaroTux.ALL)
			for(int i=0;i<18;i++)
				if((getCard(i).getColor() == color) && (getCard(i).getState() == TaroTux.IN_HAND))
					return(getCard(i));
		return(getRandom());
	}
	
	/**
	 * Gets a random card owned by a player
	 * @return card to play
	 **/
	public Card getRandom()
	{
		int index;
		Random generator = new Random();
		index = generator.nextInt(18);
		
		while(getCard(index).getState() != TaroTux.IN_HAND)
			index = generator.nextInt(18);
		return(getCard(index));
	}
	
	/**
	 * Checks if a player can go upper another card played by an opponent
	 * @param card card to go upper
	 * @return boolean set at true if player can go upper than opponent's card, false otherwise
	 **/
	public boolean canGoUpper(Card card)
	{
		if(card != null)
		{
			for(int i=0 ; i<getLength() ; i++)
			{
				if(getCard(i) != null && (getCard(i).getColor() == card.getColor()) && (getCard(i).getValue() > card.getValue()) && (getCard(i).getState() == TaroTux.IN_HAND))
					return(true);
			}
		}
		
		return(false);
	}
	
	/**
	 * Checks if a player owns at least one honnor (Jack, Knight, Queen or King)
	 * @return boolean set at true if player has at least one honnor, flase otherwise
	 **/
	public boolean hasHonnor()
	{
		Card card;
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			if((card.getColor() < TaroTux.TRUMP)  && (card.getState() == TaroTux.IN_HAND) && ((card.getValue() == TaroTux.JACK) ||
					(card.getValue() == TaroTux.KNIGHT) || (card.getValue() ==TaroTux.QUEEN) || (card.getValue() == TaroTux.KING)))
				return(true);
		}
		return(false);
	}
	
	/**
	 * Counts weddings owned by a player(a wedding = queen and king in the same color)
	 * @return weddings count
	 **/
	public int weddingsCount()
	{
		int i, j, count=0, color;
		for(i=0 ; i<getLength() ; i++)
			for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
			{
				if((getCard(i).getColor() == color) && (getCard(i).getValue() == TaroTux.KING) && (getCard(i).getState() == TaroTux.IN_HAND))
					for(j=0 ; j<getLength() ; j++)
						if((getCard(j).getColor() == color) && (getCard(j).getValue() == TaroTux.QUEEN) && (getCard(j).getState() == TaroTux.IN_HAND))
							count++;
			}
		return(count);
	}
	
	/**
	 * Counts kings without their queens
	 * @return kings without queen count
	 **/
	public int kingsWithoutQueenCount()
	{
		int i, count=0, color;
		boolean queen=false, king=false;
		/* For each color */
		for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
		{
			for(i=0 ; i<getLength() ; i++)
				if((getCard(i).getColor() == color) && (getCard(i).getState() == TaroTux.IN_HAND))
				{
					if(getCard(i).getValue() == TaroTux.KING)
						king = true;
					else if(getCard(i).getValue() == TaroTux.QUEEN)
						queen = true;
				}
			if(king && !queen)
				count++;
			king = false;
			queen = false;
		}
		return(count);
	}
	
	/**
	 * Counts queens without their kings
	 * @return queens without king count
	 **/
	public int queensWithoutKingCount()
	{
		int i, count=0, color;
		boolean queen=false, king=false;
		/* For each color */
		for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
		{
			for(i=0 ; i<getLength() ; i++)
				if((getCard(i).getColor() == color) && (getCard(i).getState() == TaroTux.IN_HAND))
				{
					if(getCard(i).getValue() == TaroTux.KING)
						king = true;
					else if(getCard(i).getValue() == TaroTux.QUEEN)
						queen = true;
				}
			if(!king && queen)
				count++;
			king = false;
			queen = false;
		}
		return(count);
	}
	
	/**
	 * Searches for faces count owned by a player for given face value
	 * @return faces count
	 **/
	public int facesCount(int face)
	{
		int count = 0, i;
		if((face != TaroTux.KING) && (face != TaroTux.QUEEN) && (face != TaroTux.KNIGHT) && (face != TaroTux.JACK))
			System.out.println("Error : invalid face !!!");
		else
			for(i=0 ; i<getLength() ; i++)
				if((getCard(i).getValue() == face) && (getCard(i).getColor() != TaroTux.TRUMP) && (getCard(i).getState() == TaroTux.IN_HAND))
					count++;
		return(count);
	}
	
	/**
	 * Searches for major trumps count owned by a player (major trumps are trumps between 16 and 21)
	 * @return major trumps count
	 **/
	public int majorTrumpsCount()
	{
		int count = 0, i;
		for(i=0 ; i<getLength() ; i++)
			if((getCard(i).getColor() == TaroTux.TRUMP) && (getCard(i).getValue() > 15) && (getCard(i).getState() == TaroTux.IN_HAND))
				count++;
		return(count);
	}
	
	/**
	 * Searches for cards in the same color count
	 * @param color color to search for
	 * @return same color cards cont
	 **/
	public int sameColoredCardsCount(int color)
	{
		int count = 0, i;
		for(i=0 ; i<getLength() ; i++)
			if((getCard(i).getColor() == color) && (getCard(i).getState() == TaroTux.IN_HAND))
				count++;
		return(count);
	}
	
	/**
	 * Gets cuts count
	 * @return cuts count
	 **/
	//??? a verifier
	public int cutsCount()
	{
		int i, count=0, color;
		boolean cut=true;
		for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
		{
			for(i=0 ; i<getLength() ; i++)
				if((getCard(i).getColor() == color) && (getCard(i).getState() == TaroTux.IN_HAND))
					cut=false;
				
			if(cut)
				count++;
			
			cut = true;
		}
		return(count);
	}
	
	/**
	 * Searches singletons count (a singleton is only one card in a color)
	 * @return singletons count
	 **/
	public int singletonsCount()
	{
		int i, count=0, color, colorCount=0;
		for(color = TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
		{
			for(i=0 ; i<getLength() ; i++)
				if(getCard(i).getColor() == color)
					colorCount++;
			if(colorCount == 1)
				count++;
		}
		return(count);
	}
	
	/**
	 * Gets Petit in hand
	 * @return Petit
	 */
	public Card getPetit()
	{
		Card card;
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			if((card.getColor() == TaroTux.TRUMP) && (card.getValue() == 1))
				return(card);
		}
		return(null);
	}
	
	/**
	 * Determinates, for each major trump in a suit, trumps count in this suit
	 * @return major trumps in suit count
	 **/
	public int majorTrumpsInSuitCount()
	{
		/* (16 17) or (17 18) or (18 19) OU (19 20) or (20 21) --> 2 points,
		 (16 17 18) or (17 18 19) or (18 19 20) or (19 20 21) --> 3 points
		 (16 17 18 19) or (17 18 19 20) or (18 19 20 21) or
		 (16 17 19 20) or (16 17 20 21) or (17 18 20 21)   --> 4 points,
		 (16 17 18 19 20) or (16 17 19 20 21) --> 5 points
		 (16 17 18 19 20 21) --> 6 points */
		int i, majorTrumpsCount=majorTrumpsCount(), count=0;
		boolean has16=false, has17=false, has18=false, has19=false, has20=false, has21=false;
		
		if (majorTrumpsCount <= 1)
			return(0);
		else if(majorTrumpsCount == 6)
			return(6);
		for(i=0 ; i<getLength() ; i++)
			if((getCard(i).getColor() == TaroTux.TRUMP) && (getCard(i).getValue() > 15) && (getCard(i).getState() == TaroTux.IN_HAND))
				switch(getCard(i).getValue())
				{
				case 16: has16 = true; break;
				case 17: has17 = true; break;
				case 18: has18 = true; break;
				case 19: has19 = true; break;
				case 20: has20 = true; break;
				case 21: has21 = true; break;
				}
		if(has16 && has17)
		{
			count = 2;
			if(has18)
			{
				count++;
				if(has19)
				{
					count++;
					if(has20)
						count++;
				}
			}
		}
		else if(!has16 && has17 && has18)
		{
			count = 2;
			if(has19)
			{
				count++;
				if(has20)
				{
					count++;
					if(has21)
						count++;
				}
			}
		}
		else if(!has16 && !has17 && has18 && has19)
		{
			count = 2;
			if(has20)
			{
				count++;
				if(has21)
					count++;
			}
		}
		else if(!has16 && !has17 && !has18 && has19 && has20)
		{
			count = 2;
			if(has21)
				count++;
		}
		return(count);
	}
	
	/**
	 * Disables all cards in hand when 6 cards are already in ecart
	 */
	public void disableCards()
	{
		/* Messages */
		String endEcart = TaroTux.getMessage("Hand.endEcart");
		
		Card card;
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			if(card.getState() == TaroTux.IN_HAND)
			{
				card.getImage().setToolTipText(endEcart);
				card.getImage().setEnabled(false);
			}
		}
	}
	
	/**
	 * Sets all unecartable cards (kings, bouts and most of time trumps) disabled
	 */
	public void disableUnecartableCards()
	{
		/* Messages */
		String noBouts = TaroTux.getMessage("Hand.noBouts");
		String noKings = TaroTux.getMessage("Hand.noKings");
		String noTrumps = TaroTux.getMessage("Hand.noTrumps");
		
		Card card;
		int unecartableCount = facesCount(TaroTux.KING) + trumpsCount();
		if(hasExcuse())
			unecartableCount++;
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			// No bouts
			if(card.isBout())
			{
				card.getImage().setToolTipText(noBouts);
				card.getImage().setEnabled(false);
			}
			// No kings
			else if((card.getValue() == TaroTux.KING) && (card.getColor() != TaroTux.TRUMP))
			{
				card.getImage().setToolTipText(noKings);
				card.getImage().setEnabled(false);
			}
			// No trumps
			else if((card.getColor() == TaroTux.TRUMP) && ((24 - unecartableCount) >= 6))
			{
				card.getImage().setToolTipText(noTrumps);
				card.getImage().setEnabled(false);
			}
		}
	}
	
	
	/**
	 * Sets all unplayable cards (cards in bad color or too low trumps) disabled
	 * @param order order to play
	 * @param trick current trick
	 * @param n trick's number
	 */
	public void disableUnplayableCards(int order, Trick trick, int n)
	{
		int color;
		Card best, card = null;
		if(hasExcuse() && (n == 16))
			color = TaroTux.EXCUSE;
		else
		{
			if(order == 0)
				color = TaroTux.ALL;
			else
			{
				color = trick.colorRequested();
				//System.out.println("colorRequested = " + color);
				color = colorToPlay(color);
				//System.out.println("colorToPlay = " + color);
			}
		}
		best = trick.highestCard();
		//System.out.println("best = " + best);
		if(best == null)
			return;
		
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			if(card.getColor() != TaroTux.EXCUSE)
			{
				if((color == TaroTux.ALL) ||(card.getColor() == color))
				{
					if((color == TaroTux.TRUMP) && canGoUpper(best) && (card.getValue() < best.getValue()))
					{
						card.getImage().setToolTipText(TaroTux.getMessage("Hand.canGoUpper") + " " + best.toString());
						card.getImage().setEnabled(false);
					}
				}
				else
				{
					card.getImage().setToolTipText(TaroTux.getMessage("Hand.badColor") + " " + TaroTux.getColorName(color));
					card.getImage().setEnabled(false);
				}
			}
		}
	}
	
	/**
	 * Enables all unable cards
	 **/
	public void enableCards()
	{
		Card card;
		for(int i=0 ; i<getLength() ; i++)
		{
			card = getCard(i);
			if(!card.getImage().isEnabled())
			{
				card.getImage().setEnabled(true);
				card.getImage().setToolTipText(card.toString());
			}
		}
	}
	
	public int getInHandCount()
	{
		int count = 0;
		
		for(int i = 0; i < getLength(); i++)
			if(getCard(i).getState() == TaroTux.IN_HAND)
				count++;
			
		return(count);
	}
}
