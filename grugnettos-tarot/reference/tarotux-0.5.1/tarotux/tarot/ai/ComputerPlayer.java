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

import java.beans.PropertyVetoException;

import javax.swing.JLabel;

import tarotux.TaroTux;
import tarotux.tarot.Game;
import tarotux.tarot.Player;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Chien;
import tarotux.tarot.cards.Hand;

/**
 * A played played by computer
 * <br>This class contains strategy variables :
 * <br>- strategy : an integer conrresponding to a strategy : TRUMPS_AND_POINTS, TRUMPS, POINTS or WEAK
 * <br>- longSuits[] : a booleans array
 * <br>- takePetitToTheEnd : boolean
 * <br>- huntPetit : boolean
 **/
public class ComputerPlayer extends Player
{
	/* Private attributes */
	private int strategy; /* TRUMPS_AND_POINTS, TRUMPS, POINTS or WEAK */
	private boolean[] longSuits;
	private boolean takePetitToTheEnd;
	private boolean huntPetit;
	
	/**
	 * Creates a computer player
	 * @param name player's name
	 * @param orientation player's orientation
	 * @param turnToPlay initial turn to play
	 * @param avatar player's avatar
	 **/
	public ComputerPlayer(String name, int orientation, int turnToPlay, JLabel avatar)
	{
		this(name, false, orientation, turnToPlay, avatar);
	}
	
	/**
	 * Creates a computer player
	 * @param name player's name
	 * @param human boolean set at true if player is human, false otherwise
	 * @param orientation player's orientation
	 * @param turnToPlay initial turn to play
	 * @param avatar player's avatar
	 **/
	public ComputerPlayer(String name, boolean human, int orientation, int turnToPlay, JLabel avatar)
	{
		super(name, human, orientation, turnToPlay, avatar);
		strategy = TaroTux.WEAK;
		longSuits = new boolean[4];
		for(int i=0 ; i<4 ; i++)
			longSuits[i] = false;
		takePetitToTheEnd = false;
		huntPetit = false;
	}
	
	/**
	 * Choose strategy
	 **/
	public void chooseStrategy()
	{
		/* Type of strategy */
		strategy= determinateStrategy();
		/* Long suits */
		for(int color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
			if(getHand().hasLongSuit(color))
				longSuits[color] = true;
			/* Petit */
		if(getHand().hasPetit())
			takePetitToTheEnd = leadPetitToTheEnd();
		else
			huntPetit = huntPetit();
	}
	
	/**
	 * Searches if we have to try to lead Petit to the end
	 * @return boolean set at true if player have to try to lead Petit to the end, false otherwise
	 **/
	public boolean leadPetitToTheEnd()
	{
		Hand hand = getHand();
		
		if(hand.trumpsCount() >= 6)
			switch(hand.trumpsCount())
			{
			case 6 :
				if(hand.has21() && hand.hasCard(20,TaroTux.TRUMP) && hand.hasCard(19,TaroTux.TRUMP))
					return (true);
				break;
			case 7 :
				if(hand.majorTrumpsCount() > 4)
					return(true);
				break;
			case 8 :
				if(hand.majorTrumpsCount() > 4)
					return(true);
				break;
			default:
				for(int color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
					if(hand.hasLongSuit(color))
						return(true);
			}
		return(false);
	}
	
	/**
	 * Determinates if a computer player has to try to hunt Petit
	 * @return boolean set at true if player has to try to hunt Petit, false otherwise
	 **/
	public boolean huntPetit()
	{
		Hand hand = getHand();
		
		return((((hand.boutsCount() == 1) && (hand.trumpsCount() > 6))) || (hand.trumpsCount() > 8));
	}
	
	/**
	 * Determinates attack strategy
	 * @return type of strategy to choose
	 **/
	public int determinateStrategy()
	{
		Hand hand = getHand();
		
		if(hand.pointsCount() >= 20)
			if(hand.trumpsCount() >= 8)
				return(TaroTux.TRUMPS_AND_POINTS);
			else
				return(TaroTux.POINTS);
		else
			if(hand.trumpsCount() >= 8)
				return(TaroTux.TRUMPS);
			else
				return(TaroTux.WEAK);
	}
	
	/**
	 * Manages declarations().
	 **/
	public void chooseDeclarations()
	{
		int poignee = getHand().hasPoignee();
		if(poignee > TaroTux.NONE)
			getScore().getDeclarations().setPoignee(poignee);
		if((getHand().trumpsCount() > 18) && (getHand().pointsCount() > 50) && (getHand().boutsCount()==3))
			getScore().getDeclarations().setChelem(true);
	}
	
	/**
	 * Determinates type of contract a computer player choose
	 * @return contract choosen
	 **/
	public int chooseContract()
	{
		return(calculateNoelChavey());
	}
	
	/**
	 * Determinates which contract to choose, refering to Noel Chavey's calculating method
	 * @return contract choosen
	 **/
	public int calculateNoelChavey()
	{
		Hand hand = getHand();
		
		int points=0, trumpsCount=hand.trumpsCount(), longSuitsCount, color;
		
		/* Fictitious points count calculation */
		
		/* Bouts */
		if(hand.has21())
			points += 10;
		if(hand.hasExcuse())
			points += 8;
		if(hand.hasPetit())
			if(trumpsCount > 3)
				switch(trumpsCount)
				{
				case 5 :
					points += 5;
					break;
				case 6 :
					points += 7;
					break;
				default :
					points +=9;
				}
			
			/* Trumps */
		if(trumpsCount > 4)
			points += 2 * trumpsCount;
		points += 2 * hand.majorTrumpsCount();
		points += hand.majorTrumpsInSuitCount();
		
		/* Faces */
		points += 10 * hand.weddingsCount();
		points += 6 * hand.kingsWithoutQueenCount();
		points += 3 * hand.queensWithoutKingCount();
		points += hand.facesCount(TaroTux.KNIGHT);
		points += hand.facesCount(TaroTux.JACK);
		
		/* Deal */
		for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
		{
			longSuitsCount = hand.sameColoredCardsCount(color);
			switch(longSuitsCount)
			{
			case 5 :
				points += 5;
				break;
			case 6 :
				points += 7;
				break;
			case 7 :
				points += 9;
			}
		}
		
		/* Guard without chien or guard against chien? */
		if(points > 70)
		{
			points += 6 * hand.cutsCount();
			points += 3 * hand.singletonsCount();
		}
		
		/* Contract choice */
		if(points < 40)
			return(TaroTux.PASS);
		else if(points < 55)
			return(TaroTux.SMALL);
		else if(points < 70)
			return(TaroTux.GUARD);
		else if(points < 80)
			return(TaroTux.GUARD_WITHOUT);
		else
			return(TaroTux.GUARD_AGAINST);
	}
	
	/**
	 * Manages chien : displays it, puts it in taker's hand, make ecart and add ecart's points
	 * @param chien chien
	 **/
	public void manageChien(Chien chien)
	{
		getChien(chien);
		getScore().setEcart(makeEcart());
		getHand().sort(18);
	}
	
	/**
	 * Returns the card a computer player choose to play
	 * @param n trick's number
	 * @param order player's order (for playing) (0 = first to play)
	 * @param game game
	 * @return card played
	 **/
	public Card playCard(int n, int order, Game game)
	{
		int color = TaroTux.TRUMP;
		Card best = null;
		if(order != 0)
		{
			color = game.getTrick(n).colorRequested();
			best = game.getTrick(n).highestCard();
		}
		Card card;
		if(isAttacker())
			card = playAttack(n,color,order,game,best);
		else
		{
			color = getHand().colorToPlay(color);
			card = playDefence(n,color,order,game,best);
		}
		try
		{ card.setState(TaroTux.PLAYED); }
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
		return(card);
	}
	
	/**
	 * Returns the card a computer player attacker choose to play
	 * @param n trick's number
	 * @param color color player has to play
	 * @param order player's order (for playing) (0 = first to play)
	 * @param game game
	 * @param best best card played in current trick
	 * @return card to play
	 **/
	private Card playAttack(int n, int color, int order, Game game, Card best)
	{
		int index;
		Card card = null;
		if((n == 16) && (getHand().hasExcuse()))
			return(getHand().getCard(getHand().getCardIndex(0)));
		switch(order)
		{
		/* First to play */
		case 0 :
			switch(strategy)
			{
			case TaroTux.TRUMPS_AND_POINTS :
				if(takePetitToTheEnd && getHand().hasPetit())
					card = playTakePetitToTheEnd(game);
				else if(huntPetit && !game.getInformations().getPlayedPetit())
					card = huntPetit(game);
			if(card == null)
				card = playHonnor(game);
			if(card == null)
				card = playCourt(n,game);
			if(card == null)
				card = playTrump(game);
			break;
			
			case TaroTux.TRUMPS :
				if(takePetitToTheEnd && getHand().hasPetit())
					card = playTakePetitToTheEnd(game);
				else if(huntPetit && !game.getInformations().getPlayedPetit())
					card = huntPetit(game);
			if(card == null)
				card = playHonnor(game);
			if(card == null)
				card = playLongSuit(n,game);
			if(card == null)
				card = playCourt(n,game);
			if(card == null)
				card = playTrump(game);
			break;
			
			case TaroTux.POINTS :
				if(takePetitToTheEnd && getHand().hasPetit())
					card = playTakePetitToTheEnd(game);
				else if(huntPetit && !game.getInformations().getPlayedPetit())
					card = huntPetit(game);
			if(card == null)
				card = playHonnor(game);
			if(card == null)
				card = playLongSuit(n,game);
			if(card == null)
				card = playHonnor(game);
			break;
			
			default :
				if(takePetitToTheEnd && getHand().hasPetit())
					card = playTakePetitToTheEnd(game);
				else if(huntPetit && !game.getInformations().getPlayedPetit())
					card = huntPetit(game);
			if(card == null)
				card = playLongSuit(n,game);
			if(card == null)
				card = playHonnor(game);
			if(card == null)
				card = playTrump(game);
			break;
			
			}
			break;
			
			/* Last to play */
		case 3 :
			card = playAtLast(color,n,game,best);
			break;
			
			/* Other order */
		default :
			card = playAtBest(color,n,game,best);
		}
		if(card==null)
			card = getHand().getRandom();
		return(card);
	}
	
	/**
	 * Returns the card a computer player defender choose to play
	 * @param n trick's number
	 * @param color color player has to play
	 * @param order player's order (for playing) (0 = first to play)
	 * @param game game
	 * @param best best card played in current trick
	 * @return card to play
	 **/
	private Card playDefence(int n, int color, int order, Game game, Card best)
	{
		Card card = null;
		Player winner;
		
		//if(getHand().hasPetit())
		//  System.out.println("[Defensor has the Petit]");
		
		if((n == 16) && (getHand().hasExcuse()))
			return(getHand().getCard(getHand().getCardIndex(0)));
		
		switch (order)
		{
		/* First to play */
		case 0 :
			if(getHand().hasPetit())
			{
				//System.out.println("strategy = " + strategy);
				switch (strategy)
				{
				case TaroTux.TRUMPS_AND_POINTS :
					card = playLongSuit(n,game);
				if(card == null)
					card = getHand().getCourt();
				if(card == null)
					card = playTrump(game);
				break;
				case TaroTux.TRUMPS :
					card = playLongSuit(n,game);
				if(card == null)
					card = getHand().getCourt();
				if(card == null)
					card = playTrump(game);
				break;
				case TaroTux.POINTS :
					card = playLongSuit(n,game);
				if(card == null)
					card = getHand().getCourt();
				break;
				default :
					//System.out.println("playLongSuit..");
					card = playLongSuit(n,game);
				//System.out.println("card : " + card);
				if(card == null)
				{
					//System.out.println("getCourt()");
					card = getHand().getCourt();
					//System.out.println("card = " + card);
				}
				}
				if((card != null) && (card.getColor() == TaroTux.TRUMP) && (card.getValue() == 1))
				{
					//System.out.println("[Computer shouldn't play Petit]");
					card = null;
				}
			}
			else
			{
				card = playLongSuit(n,game);
				if(card == null)
					card = getHand().getCourt();
			}
			break;
			
			/* Last to play */
		case 3 :
			winner = game.getTrick(n).getMaster();
			//System.out.println("winner = " + winner);
			if(color == TaroTux.TRUMP)
			{
				if (getHand().canGoUpper(best))
					card = getHand().getUpperTrump(best.getValue());
				else if(getHand().hasPetit() && (getHand().sameColorCount(TaroTux.TRUMP) == 1) && !getHand().hasExcuse())
					card = getHand().getPetit();
				else
					card = getHand().lowestInColor(TaroTux.TRUMP);
				if (card == null)
					card = getHand().getWorstCard();
			}
			else
			{
				if(winner != null && game.getTaker().equals(winner))
				{
					if(getHand().canGoUpper(best))
						card = getHand().highestInColor(color);
					else
						card = getHand().getWorstCard(color);
				}
				else
					card = getHand().getBestCard(color);
			}
			break;
			
			/* Other order */
		default :
			if(color == TaroTux.TRUMP)
			{
				if(getHand().canGoUpper(best))
					card = getHand().getUpperTrump(best.getValue());
				//				else if(getHand().hasPetit() && (getHand().sameColorCount(TaroTux.TRUMP) == 1) && !getHand().hasExcuse())
				//				card = getHand().getPetit();
				else
					card = getHand().lowestInColor(TaroTux.TRUMP);
				if (card == null) // if player has no trump
				{
					winner = game.getTrick(n).getMaster();
					if (game.getTaker().equals(winner))
						card = getHand().getWorstCard();
					else
						card = playHonnor(game);
				}
			}
			else
			{
				if(game.getTaker().equals(game.getPlayer(3))) // taker plays first
				{
					if(iKnowTakerCuts(color,game))
						card = getHand().getWorstCard(color);
					else
						card = getHand().getBestCard(color);
				}
				else if(takerBeforeMe(game, order)) // taker had already played
				{
					if(getHand().canGoUpper(best))
						card = getHand().getBestCard(color);
					else
						card = getHand().getWorstCard(color);
				}
				else
					card = playAtBest(color,order,game,best);
			}
		}
		if(card == null) {
			//System.out.println("card = null !");
			if(order == 0 && color == TaroTux.TRUMP)// && getHand().sameColorCount(TaroTux.TRUMP) == 1)
			{			
				//System.out.println("trying fully random");//, and has only the petit");
				//System.out.println("length = " + getHand().getInHandCount());
				do
				{
					card = getHand().getRandom();
					//System.out.print("[Computer play random in "+TaroTux.getColorName(card.getColor()) + "]");
				} while(card.getColor() == TaroTux.TRUMP && card.getValue() == 1 && getHand().getInHandCount() > 1);
				//System.out.println("");
			}
			
			else
			{
				//System.out.println("random card of " + color);
				card = getHand().getRandom(color);
				// Not play Petit at first
				if((color == TaroTux.TRUMP) && (getHand().boutsCount() > 1))
					while(card.getColor() == TaroTux.TRUMP && card.getValue() == 1) {
						//System.out.println("[Computer replay random in "+TaroTux.getColorName(color) + "]");
						card = getHand().getRandom(color);
					}
			}
		}
		// Petit bug patch
		if((order !=0) &&  getHand().hasPetit() && (getHand().sameColorCount(TaroTux.TRUMP) == 1) && !getHand().hasExcuse()) {
			//System.out.println("[Computer must play the Petit]");
			card = getHand().getPetit();
		}
		
		//System.out.println("playDefence : card = " + card);
		
		return(card);
	}
	
	/**
	 * Determinates for a defender if taker is placed before him
	 * @param game game
	 * @param order player's order
	 * @return boolean set at true if taker is placed before, false otherwise
	 **/
	private boolean takerBeforeMe(Game game, int order)
	{
		switch(game.getTaker().getOrientation())
		{
		case TaroTux.SOUTH :
			if (order == 2)
				if(getOrientation() == TaroTux.EAST)
					return(true);
				else if(order == 3)
					if((getOrientation() == TaroTux.EAST) || (getOrientation() == TaroTux.NORTH))
						return(true);
		break;
		case TaroTux.EAST :
			if(order == 2)
				if(getOrientation() == TaroTux.NORTH)
					return(true);
				else if(order == 3)
					if((getOrientation() == TaroTux.NORTH) || (getOrientation() == TaroTux.WEST))
						return(true);
		break;
		case TaroTux.NORTH :
			if(order == 2)
				if(getOrientation() == TaroTux.WEST)
					return(true);
				else if(order == 3)
					if((getOrientation() == TaroTux.WEST) || (getOrientation() == TaroTux.SOUTH))
						return(true);
		break;
		case TaroTux.WEST :
			if(order == 2)
				if(getOrientation() == TaroTux.SOUTH)
					return(true);
				else if(order == 3)
					if((getOrientation() == TaroTux.SOUTH) || (getOrientation() == TaroTux.EAST))
						return(true);
		}
		return (false);
	}
	
	/**
	 * Detreminates if taker cuts a given color or not
	 * @param color color to check
	 * @param game game
	 * @return boolean set at true if taker cuts this color, false otherwise
	 **/
	private boolean iKnowTakerCuts(int color, Game game)
	{
		Vision vision = game.getInformations().getVision(game.getTaker().getOrientation());
		if(!vision.getHasTrump())
			return(false);
		switch (color)
		{
		case TaroTux.CLUB :
			return(!vision.getHasClub());
		
		case TaroTux.DIAMOND:
			return(!vision.getHasDiamond());
		
		case TaroTux.HEART:
			return(!vision.getHasHeart());
		
		case TaroTux.SPADE:
			return(!vision.getHasSpade());
		}
		return (true);
	}
	
	/**
	 * Plays a long suit's card, honnors first
	 * @param n current trick's number
	 * @param game game
	 * @return a card or null if long suit is cleared
	 **/
	private Card playLongSuit(int n, Game game)
	{
		Card card = null;
		for(int color=TaroTux.CLUB ; color < TaroTux.TRUMP ; color++)
			if(longSuits[color] && getHand().hasColor(color))
			{
				card = getHand().highestInColor(color);
				if((card != null) && !((card.getValue() > TaroTux.JACK) && !noDefenderCuts(game.getTrick(n).colorRequested(),game.getInformations())))
					return(card);
			}
		return(card);
	}
	
	/**
	 * Plays a trump
	 * @param game game
	 * @return a trump or null if player has no trumps left or musn't play trump
	 **/
	private Card playTrump(Game game)
	{
		if(getHand().hasColor(TaroTux.TRUMP))
			return(getHand().lowestInColor(TaroTux.TRUMP));
		return(null);
	}
	
	/**
	 * Plays an honnor
	 * @param game game
	 * @return an honnor or null if player has no honnor left
	 **/
	private Card playHonnor(Game game)
	{
		int index;
		
		/* Player has a King */
		if(getHand().hasKing())
		{
			index = getHand().getCardIndex(TaroTux.KING);
			if(index != -1)
				if((getHand().sameColoredCardsCount(getHand().getCard(index).getColor()) < 9) && noDefenderCuts(getHand().getCard(index).getColor(),game.getInformations()))
					return(getHand().getCard(index));
		}
		/* Player has a Queen */
		else if(getHand().hasQueen())
		{
			index = getHand().getCardIndex(TaroTux.QUEEN);
			if(index != -1)
				if(getHand().sameColoredCardsCount(getHand().getCard(index).getColor()) <5 && noDefenderCuts(getHand().getCard(index).getColor(),game.getInformations()))
					return(getHand().getCard(index));
		}
		/*S'il a un Cavalier*/
		else if(getHand().hasKnight())
		{
			index = getHand().getCardIndex(TaroTux.KNIGHT);
			if(index != -1)
				if(getHand().sameColoredCardsCount(getHand().getCard(index).getColor()) ==3 && noDefenderCuts(getHand().getCard(index).getColor(),game.getInformations()))
					return(getHand().getCard(index));
		}
		
		return(null);
	}
	
	/**
	 * Plays card with the aim of taking Petit to the last trick
	 * @param game game
	 * @return a card or null if no satisfactory card has been found
	 **/
	private Card playTakePetitToTheEnd(Game game)
	{
		int mediumTrumpsCount = 0;
		/* Play trump only if long suit is cleared */
		for(int i=0 ; i<4 ; i++)
			if(longSuits[i] && (getHand().sameColoredCardsCount(i) != 0))
				return(null);
			/* If player's trumps are weak */
		if((getHand().majorTrumpsCount()< 2) && (mediumTrumpsCount < 2))
		{
			/* Play a medium trump */
			getHand().getUpperTrump(9);
			mediumTrumpsCount++;
		}
		else
			return(playTrump(game));
		return(null);
	}
	
	/**
	 * Plays a card with the aim of hunting Petit
	 * @param game game
	 * @return a card or null if no satisfactory card has been found
	 **/
	private Card huntPetit(Game game)
	{
		/* With a long suit of major trumps */
		if((getHand().majorTrumpsCount() >= 5) && ((getHand().cutsCount() + getHand().singletonsCount()) > 2))
			return(getHand().getUpperTrump(15));
		/* Plays major trumps first */
		else
		{
			boolean playTrump = false;
			switch(getHand().majorTrumpsCount())
			{
			case 5 :
				playTrump = (getHand().trumpsCount() >= 7);
				break;
			case 4 :
				playTrump=(getHand().trumpsCount() >= 8);
				break;
			case 3 :
				playTrump=(getHand().trumpsCount() >= 11);
				break;
			case 2 :
				playTrump=(getHand().trumpsCount() >= 15);
			}
			if((getHand().trumpsCount() > 17) && getHand().has21())
				playTrump = true;
			if(playTrump)
				return(getHand().highestInColor(TaroTux.TRUMP));
		}
		return(null);
	}
	
	/**
	 * Plays a card according to game's context when player is last to play
	 * @param color color to play
	 * @param n current trick's number
	 * @game game
	 * @param best best card played in current trick
	 * @return a card or null if no satisfactory card has been found
	 **/
	private Card playAtLast(int color, int n, Game game, Card best)
	{
		color = getHand().colorToPlay(color);
		
		switch(color)
		{
		case TaroTux.ALL :
			return(getHand().getRandom());
		case TaroTux.TRUMP :
			if(game.getTrick(n).someoneHasCut())
			{
				if(getHand().canGoUpper(best))
					return(getHand().getUpperTrump(best.getValue()));
				else
					return(getHand().lowestInColor(color));
			}
			else
			{
				if(getHand().canGoUpper(best))
					return(getHand().getUpperTrump(best.getValue()));
				else if(getHand().hasPetit() && !takePetitToTheEnd)
					return(getHand().getCard(getHand().getCardIndex(1,TaroTux.TRUMP)));
				else
					return(getHand().lowestInColor(color));
			}
		default :
			if(getHand().canGoUpper(best))
				return(getHand().highestInColor(color));
			else
				return(getHand().lowestInColor(color));
		}
	}
	
	/**
	 * Plays a court's card
	 * @param n current trick's number
	 * @param game game
	 * @return a card or null if player has no court
	 **/
	private Card playCourt(int n, Game game)
	{
		Card card = null;
		for(int color=TaroTux.CLUB ; color< TaroTux.TRUMP ; color++)
		{
			if(getHand().sameColoredCardsCount(color) == 1)
			{
				card = getHand().highestInColor(color);
				if((card.getValue()>TaroTux.JACK) && !noDefenderCuts(game.getTrick(n).colorRequested(), game.getInformations()))
					card = getHand().lowestInColor(color);
			}
			else if(getHand().sameColoredCardsCount(color) == 2)
				card = getHand().highestInColor(color);
		}
		if((card != null) && !((card.getValue() > TaroTux.JACK) && !noDefenderCuts(game.getTrick(n).colorRequested(), game.getInformations())))
			return(card);
		else
			return(null);
	}
	
	/**
	 * Plays the most judicious card to play when current trick is already opened
	 * @param color color player has to play
	 * @param n trick's number
	 * @param game game
	 * @param best best card played in current trick
	 * @return card to play
	 **/
	private Card playAtBest(int color, int n, Game game, Card best)
	{
		int requestedColor = color;
		color = getHand().colorToPlay(color);
		
		switch(color)
		{
		case TaroTux.ALL :
			if(getHand().hasExcuse())
				return(getHand().getCard(getHand().getCardIndex(0)));
			else
				return(getHand().getRandom());
		case TaroTux.TRUMP :
			if(game.getTrick(n).someoneHasCut() || (requestedColor == TaroTux.TRUMP))
			{
				if(getHand().canGoUpper(best))
					return(getHand().getUpperTrump(best.getValue()));
				else
					return(getHand().lowestInColor(color));
			}
			else
			{
				if(getHand().hasPetit() && noDefenderCuts(requestedColor, game.getInformations()) && game.getInformations().cardsPlayedCount(requestedColor)<9)
					return(getHand().getCard(getHand().getCardIndex(1,TaroTux.TRUMP)));
				else
					return(getHand().lowestInColor(color));
			}
		default :
			if(getHand().canGoUpper(best) && noDefenderCuts(requestedColor, game.getInformations()))
				return(playAtBestInColor(color,n,game));
			else
				return(getHand().lowestInColor(color));
		}
	}
	
	/**
	 * @param color
	 * @param n
	 * @param game
	 * @return
	 */
	/**
	 * Plays the most judicious card to play when current trick is already opened in a given color
	 * @param color color player has to play
	 * @param n trick's number
	 * @param game game
	 * @return card to play
	 **/
	private Card playAtBestInColor(int color, int n, Game game)
	{
		int i, col;
		boolean knight=false, queen=false, king=false;
		Card best, current;
		best=getHand().highestInColor(color);
		
		if(best.getValue() == TaroTux.KING)
			return(best);
		
		for(i=0 ; i<=n ; i++)
		{
			if(game.getTrick(i) != null && game.getTrick(i).getCard(0) != null)
			{
				//System.out.println("game.getTrick(" + i + ") : " + game.getTrick(i));
				col = game.getTrick(i).colorRequested();
				if(col == color)
				{
					current = game.getTrick(i).highestCard();
					
					switch(current.getValue())
					{
					case TaroTux.KNIGHT :
						knight = true;
					break;
					case TaroTux.QUEEN :
						queen = true;
					break;
					case TaroTux.KING :
						king = true;
					break;
					}
				}
			}
		}
		if(((best.getValue() == TaroTux.QUEEN) && king) || ((best.getValue() == TaroTux.KNIGHT) && king && queen)
				|| ((best.getValue() == TaroTux.JACK) && king && queen && knight))
			return(best);
		else
			return(getHand().lowestInColor(color));
	}
	
	/**
	 * Determinates if no defender cuts a given color
	 * @param color color to search for
	 * @param infos game's informations
	 * @return boolean set at true if  no defender cuts, false otherwise
	 **/
	private boolean noDefenderCuts(int color, Informations infos)
	{
		if((infos.getTrumpsCount() + getHand().sameColoredCardsCount(TaroTux.TRUMP)) == 21)
			return(true);
		else
			for(int i=0 ; i<4 ; i++)
			{
				if(i != getOrientation())
					switch(color)
					{
					case TaroTux.CLUB :
						if(!infos.getVision(i).getHasClub() && infos.getVision(i).getHasTrump())
							return(false);
					break;
					case TaroTux.DIAMOND :
						if(!infos.getVision(i).getHasDiamond() && infos.getVision(i).getHasTrump())
							return(false);
					break;
					case TaroTux.HEART :
						if(!infos.getVision(i).getHasHeart() && infos.getVision(i).getHasTrump())
							return(false);
					break;
					case TaroTux.SPADE :
						if(!infos.getVision(i).getHasSpade() && infos.getVision(i).getHasTrump())
							return(false);
					break;
					}
				
			}
		return(true);
	}
	
	/**
	 * Make computer player's ecart
	 * @return ecart : a 6 cards array
	 **/
	public Chien makeEcart()
	{
		Chien ecart = new Chien();
		int lowCard;
		int chienCardsCount = 0;
		int[] count = new int[4];
		int color, cut1, cut2;
		
		/* Search of each color's cards count */
		for(color=TaroTux.CLUB ; color<TaroTux.TRUMP ; color++)
			count[color] = getHand().sameColoredCardsCount(color);
		try
		{
			/* Make eventually first cut */
			cut1 = getHand().shortestCut(count);
			if (cut1 != -1)
				for(int n=0 ; (n<24) && (chienCardsCount<6); n++)
					//???				for(int n=0 ; n<24 ; n++)
					if(getHand().getCard(n).getColor() == cut1)
					{
						ecart.setCard(chienCardsCount,getHand().getCard(n));
						getHand().getCard(n).setState(TaroTux.ECARTED);
						chienCardsCount++;
					}
					/* Eventually second cut */
			if(strategy < TaroTux.POINTS) // Player has trumps
			{
				cut2 = getHand().shortestCut(count);
				if(cut2 != -1) // impossible cut
					if((chienCardsCount + count[cut2]) <= 6)
						
						
						for(int n=0 ; n<24 ; n++)
							if ((getHand().getCard(n).getColor() == cut2) && (getHand().getCard(n).getState() == TaroTux.IN_HAND))
							{
								ecart.setCard(chienCardsCount,getHand().getCard(n));
								getHand().getCard(n).setState(TaroTux.ECARTED);
								chienCardsCount++;
							}
			}
			while(chienCardsCount < 6)
			{
				lowCard = getHand().lowestCard();
				ecart.setCard(chienCardsCount,getHand().getCard(lowCard));
				ecart.getCard(chienCardsCount).setState(TaroTux.ECARTED);
				chienCardsCount++;
			}
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }

		getHand().updateAfterEcart();
		return (ecart);
	}
}
