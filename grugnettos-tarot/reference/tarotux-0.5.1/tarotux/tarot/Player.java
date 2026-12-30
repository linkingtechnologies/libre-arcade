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

package tarotux.tarot;

import java.beans.PropertyChangeEvent;
import java.beans.PropertyVetoException;

import javax.swing.JLabel;

import tarotux.TaroTux;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Chien;
import tarotux.tarot.cards.Hand;
import tarotux.tarot.score.Score;

/**
 * Abstract class refering to a human or computer player
 **/
public abstract class Player
{
	public Game gameFrame;
	
	/* Private attributes */
	private Hand hand;
	private String name;
	private int orientation; /* SOUTH, EAST, NORTH or WEST */
	private int points;
	private boolean attacker;
	private Score score;
	private int turnToPlay; /* FIRST, SECOND, THIRD or LAST */
	private JLabel avatar;
	private boolean human;
	
	/**
	 * Creates a player
	 * @param name player's name
	 * @param human boolean set at true if player ios human, false otherwise
	 * @param orientation player's orientation
	 * @param turnToPlay initial turn to play
	 * @param avatar player's avatar
	 **/
	public Player(String name, boolean human, int orientation, int turnToPlay, JLabel avatar)
	{
		try
		{
			hand = new Hand();
			setName(name);
			this.human = human;
			setOrientation(orientation);
			setPoints(0);
			setAttacker(false);
			setScore(new Score());
			setTurnToPlay(turnToPlay);
			setAvatar(avatar);
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
	}
	
	/**
	 * Resets score
	 **/
	public void resetScore()
	{
		setAttacker(false);
		getScore().resetScore();
	}
	
	/**
	 * Compares a player to another (compares names)
	 * @param player player to compare to
	 * @return boolean set at true if 2 players are the same, false otherwise
	 **/
	public boolean equals(Player player)
	{
		return(getName().compareTo(player.getName()) == 0);
	}
	
	/**
	 * Determinates if a player has to make Entries
	 * @param game current game
	 * @return boolean set at true if player has to make entries
	 **/
	public boolean makeEntries(Game game)
	{
		boolean makeEntries = false;
		if(!(game.getTaker().equals(this)))
		{
			//??? A verifier...
			if((game.getTaker().orientation == TaroTux.SOUTH) && (orientation == TaroTux.WEST))
				makeEntries = true;
			if((game.getTaker().orientation == TaroTux.EAST) && (orientation == TaroTux.SOUTH))
				makeEntries = true;
			if((game.getTaker().orientation == TaroTux.NORTH) && (orientation == TaroTux.EAST))
				makeEntries = true;
			if((game.getTaker().orientation == TaroTux.WEST) && (orientation == TaroTux.NORTH))
				makeEntries = true;
		}
		return(makeEntries);
	}
	
	/**
	 * Abstract method that determinates which type of contract to choose
	 * @return contract choosen
	 **/
	public abstract int chooseContract();
	
	/**
	 * Abstract method that choose declarations
	 **/
	public abstract void chooseDeclarations();
	
	/**
	 * Abstract method that manages chien
	 * @param chien chien
	 **/
	public abstract void manageChien(Chien chien);
	
	/**
	 * Abstract method that make ecart
	 * @return ecart : a 6 cards array
	 **/
	public abstract Chien makeEcart();
	
	/**
	 * Abstract method that makes a computer player choose his strategy
	 **/
	public abstract void chooseStrategy();
	
	/**
	 * Abstract method that makes a player play a card
	 * @param n ???
	 * @param order ???
	 * @param game current game
	 * @return card to play
	 **/
	public abstract Card playCard(int n,int order,Game game);
	
	/**
	 * Get 6 cards chien into player's hand
	 * @param chien chien
	 **/
	public void getChien(Chien chien)
	{
		int i;
		Card[] newHand = new Card[24];
		try
		{
			/* 18 current cards in hand */
			for(i=0 ; i<18 ; i++)
				newHand[i] = hand.getCard(i);
			/* Chien cards */
			for(i=18 ; i<24 ; i++)
			{
				newHand[i] = new Card();
				newHand[i] = chien.getCard(i-18);
				newHand[i].setState(TaroTux.IN_HAND);
				newHand[i].setOwner(this);
			}
			hand.setArray(newHand);
			hand.sort(24);
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
	}
	
	/**
	 * Determinates if the taker has fulfilled his contract
	 * @return boolean set at true if contract is fulfilled, false otherwise
	 **/
	public boolean contractFulfilled()
	{
		boolean fulfilled = false;
		if(score.getPoints() >= 56)
			fulfilled = true;
		else if((score.getPoints() >= 51) && (score.getBoutsCount() == 1))
			fulfilled = true;
		else if((score.getPoints() >= 41) && (score.getBoutsCount() == 2))
			fulfilled = true;
		else if((score.getPoints() >= 36) && (score.getBoutsCount() == 3))
			fulfilled = true;
		return(fulfilled);
	}
	
	/**
	 * Determinates if it's time for current player to play
	 * @return boolean set at true if it's player's time to play, false otherwise
	 **/
	public boolean timeToPlay()
	{
		return(turnToPlay == TaroTux.FIRST);
	}
	
	
	/* Get/Set methods */
	
	/* Hand */
	
	/**
	 * Sets hand
	 * @param hand hand
	 **/
	public void setHand(Hand hand)
	{
		this.hand = hand;
	}
	
	/**
	 * Gets hand
	 * @return hand
	 **/
	public Hand getHand()
	{
		return(hand);
	}
	
	/* Human */
	
	/**
	 * Tells if a player is human or not
	 **/
	public boolean isHuman()
	{
		return(human);
	}
	
	/* Name */
	
	/**
	 * Sets the player's name
	 * @param name player's name
	 **/
	public void setName(String name)
	{
		this.name = name;
	}
	
	/**
	 * Gets players's name
	 * @return player's name
	 **/
	public String getName()
	{
		return(name);
	}
	
	/* Points */
	
	/**
	 * Sets points
	 * @param points points count
	 **/
	public void setPoints(int points)
	{
		this.points = points;
	}
	
	/**
	 * Gets points
	 * @return points count
	 **/
	public int getPoints()
	{
		return(points);
	}
	
	/* Attacker */
	
	/**
	 * Sets attacker
	 * @param attacker boolean set at true is player is attacker
	 **/
	public void setAttacker(boolean attacker)
	{
		this.attacker = attacker;
	}
	
	/**
	 * Gets attacker
	 * @return attacker
	 **/
	public boolean isAttacker()
	{
		return(attacker);
	}
	
	/* Orientation */
	
	/**
	 * Sets the orientation
	 * @param orientation constant TaroTux.SOUTH, TaroTux.EAST, TaroTux.NORTH or TaroTux.WEST
	 **/
	public void setOrientation(int orientation) throws PropertyVetoException
	{
		if((orientation != TaroTux.SOUTH) && (orientation != TaroTux.EAST) && (orientation != TaroTux.NORTH) && (orientation != TaroTux.WEST))
			throw new PropertyVetoException("Invalid orienation!", new PropertyChangeEvent((Object)this, "orientation", new Integer(this.orientation), new Integer(orientation)));
		else
			this.orientation = orientation;
	}
	
	/**
	 * Gets the orientation
	 * @return orientation
	 **/
	public int getOrientation()
	{
		return(orientation);
	}
	
	/* Score */
	
	/**
	 * Sets the score
	 * @param score score
	 **/
	public void setScore(Score score)
	{
		this.score = score;
	}
	
	/**
	 * Gets the score
	 * @return score
	 **/
	public Score getScore()
	{
		return(score);
	}
	
	/* TurnToPlay */
	
	/**
	 * Sets turnToPlay
	 * @param turnToPlay player's turn to play
	 **/
	public void setTurnToPlay(int turnToPlay) throws PropertyVetoException
	{
		if((turnToPlay < TaroTux.FIRST) || (turnToPlay > TaroTux.LAST))
			throw new PropertyVetoException("Invalid turn to play!", new PropertyChangeEvent((Object)this, "turnToPlay", new Integer(this.turnToPlay), new Integer(turnToPlay)));
		else
			this.turnToPlay = turnToPlay;
	}
	
	/**
	 * Gets turnToPlay
	 * @return turnToPlay
	 **/
	public int getTurnToPlay()
	{
		return(turnToPlay);
	}
	
	/* Avatar */
	
	/**
	 * Sets avatar
	 * @param avatar player's avatar
	 **/
	public void setAvatar(JLabel avatar) throws NullPointerException
	{
		if(avatar == null)
			throw new NullPointerException("Player's avatar must be defined!");
		else
			this.avatar = avatar;
	}
	
	/**
	 * Gets avatar
	 * @return avatar
	 **/
	public JLabel getAvatar()
	{
		return(avatar);
	}
}
