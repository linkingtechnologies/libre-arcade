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

package tarotux.tarot.score;

import java.beans.PropertyChangeEvent;
import java.beans.PropertyVetoException;

import tarotux.TaroTux;
import tarotux.tarot.cards.Chien;

/**
 * Score contains all informations useful to calculate scores
 * <br>- type of contract taken by the player
 * <br>- points count obtained (calculated during the game)
 * <br>- a boolean set at true if Petit has been played at the last trick
 * <br>- bouts count owned by the player at the end of the game if he is the taker
 * <br>- bids
 **/
public class Score
{
	/* Private attributes */
	private int contract; /* PASS, SMALL, GUARD, GUARD_WITHOUT or GUARD_AGAINST */
	private float points;
	private boolean petitLast;
	private int boutsCount;
	private Declarations declarations;
	private Chien ecart;
	
	/**
	 * Creates initial score
	 **/
	public Score()
	{
		try
		{
			setContract(TaroTux.PASS);
			setPoints((float)0);
			setPetitLast(false);
			setBoutsCount(0);
			declarations = new Declarations();
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
	}
	
	/**
	 * Resets score
	 **/
	public void resetScore()
	{
		try
		{
			setContract(TaroTux.PASS);
			setPoints(0);
			setPetitLast(false);
			setBoutsCount(0);
			getDeclarations().resetDeclarations();
		}
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
	}
	
	/**
	 * Calculate points count needed to fullfil contract
	 * @return points count needed
	 **/
	public int pointsNeeded()
	{
		switch(boutsCount)
		{
		case 1:
			return(51);
		case 2:
			return(41);
		case 3:
			return(36);
		}
		return(56);
	}
	
	/**
	 * Adds chien or ecart points to the player score
	 **/
	public void addChienPoints()
	{
		float chienPoints = 0;
		//System.out.println("Ecart:");
		getEcart().display();
		for(int i = 0; i < 6; i++)
			chienPoints += getEcart().getCard(i).getPoints();
		addPoints(chienPoints);
	}
	
	/**
	 * Determinates if chien has to be shown or not depending on the type of contract taken
	 * @return a boolean set at true if chien has to be shown, false otherwise
	 **/
	public boolean showChien()
	{
		return(contract < TaroTux.GUARD_WITHOUT);
	}
	
	/* Get/Set methods */
	
	/* Contract */
	
	/**
	 * Sets the contract
	 * @param contract contract to set
	 **/
	public void setContract(int contract)
	{
		if(contract != TaroTux.PASS && contract != TaroTux.SMALL && contract != TaroTux.GUARD && contract != TaroTux.GUARD_WITHOUT && contract != TaroTux.GUARD_AGAINST)
			System.out.println("Error : invalid contract !!!");
		else
			this.contract = contract;
	}
	
	/**
	 * Gets the contract
	 * @return contract
	 **/
	public int getContract()
	{
		return(contract);
	}
	
	/* Points */
	
	/**
	 * Adds points
	 * @param points to add
	 **/
	public void addPoints(float points)
	{
		this.points += points;
	}
	
	/**
	 * Sets the points
	 * @param points new points count
	 **/
	public void setPoints(float points)
	{
		this.points = points;
	}
	
	/**
	 * Gets points count
	 * @return points
	 **/
	public float getPoints()
	{
		return(points);
	}
	
	/* petitLast */
	
	/**
	 * Sets petitLast
	 * @param petitLast boolean set at true if Petit is the last card played, false otherwise
	 **/
	public void setPetitLast(boolean petitLast)
	{
		this.petitLast = petitLast;
	}
	
	/**
	 * Gets petitLast
	 * @return petitLast
	 **/
	public boolean getPetitLast()
	{
		return(petitLast);
	}
	
	/* BoutsCount */
	
	/**
	 * Sets bouts count
	 * @param boutsCount bouts count
	 **/
	public void setBoutsCount(int boutsCount) throws PropertyVetoException
	{
		if(boutsCount < 0 || boutsCount > 3)
		{
			throw new PropertyVetoException("Invalid bouts count!", new PropertyChangeEvent(this, "boutsCount", new Integer(boutsCount), new Integer(boutsCount)));
		} else
			this.boutsCount = boutsCount;
	}
	
	/**
	 * Gets bouts count
	 * @return bouts count
	 **/
	public int getBoutsCount()
	{
		return(boutsCount);
	}
	
	/* Declarations */
	
	/**
	 * Sets declarations
	 * @param declarations declarations announced
	 **/
	public void setDeclarations(Declarations declarations)
	{
		this.declarations = declarations;
	}
	
	/**
	 * Gets declarations
	 * @return declarations
	 **/
	public Declarations getDeclarations()
	{
		return(declarations);
	}
	
	/* Ecart */
	
	/**
	 * Sets ecart
	 * @param ecart player's ecart
	 **/
	public void setEcart(Chien ecart)
	{
		this.ecart = ecart;
	}
	
	/**
	 * Gets ecart
	 * @return ecart
	 **/
	public Chien getEcart()
	{
		return(ecart);
	}
}
