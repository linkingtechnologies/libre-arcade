/*
 Copyright 2003-2005 Marie TONNELIER
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 Thanks to Marlene, Thomas and Franck (ESIAL 3A) for bug correction!
 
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

/**
 * A vision contains informations about a player known by others
 **/
public class Vision
{
	/* Private attributes */
	private boolean hasClub;
	private boolean hasDiamond;
	private boolean hasHeart;
	private boolean hasSpade;
	private boolean hasTrump;
	private int highestTrump;
	private int trumpsPlayedCount;
	
	/**
	 * Creates initial vision
	 **/
	public Vision()
	{
		hasClub = true;
		hasDiamond = true;
		hasHeart = true;
		hasSpade = true;
		hasTrump = true;
		highestTrump = 0;
		trumpsPlayedCount = 0;
	}
	
	
	/* Get/Set methods */
	
	/* HasClub */
	
	/**
	 * Sets hasClub
	 * @param hasClub boolean set at true if player has club cards
	 **/
	public void setHasClub(boolean hasClub)
	{
		this.hasClub = hasClub;
	}
	
	/**
	 * Gets hasClub
	 * @return boolean set at true if player has club cards
	 **/
	public boolean getHasClub()
	{
		return(hasClub);
	}
	
	/* HasDiamond */
	
	/**
	 * Sets hasDiamond
	 * @param hasDiamond boolean set at true if player has diamond cards
	 **/
	public void setHasDiamond(boolean hasDiamond)
	{
		this.hasDiamond = hasDiamond;
	}
	
	/**
	 * Gets hasDiamond
	 * @return boolean set at true if player has diamond cards
	 **/
	public boolean getHasDiamond()
	{
		return(hasDiamond);
	}
	
	/* HasHeart */
	
	/**
	 * Sets hasHeart
	 * @param hasHeart boolean set at true if player has heart cards
	 **/
	public void setHasHeart(boolean hasHeart)
	{
		this.hasHeart = hasHeart;
	}
	
	/**
	 * Gets hasHeart
	 * @return boolean set at true if player has heart cards
	 **/
	public boolean getHasHeart()
	{
		return(hasHeart);
	}
	
	/* HasSpade */
	
	/**
	 * Sets hasSpade
	 * @param hasSpade boolean set at true if player has spade cards
	 **/
	public void setHasSpade(boolean hasSpade)
	{
		this.hasSpade = hasSpade;
	}
	
	/**
	 * Gets hasSpade
	 * @return boolean set at true if player has spade cards
	 **/
	public boolean getHasSpade()
	{
		return(hasSpade);
	}
	
	/* HasTrump */
	
	/**
	 * Sets hasTrump
	 * @param hasTrump boolean set at true if player has trumps
	 **/
	public void setHasTrump(boolean hasTrump)
	{
		this.hasTrump = hasTrump;
	}
	
	/**
	 * Gets hasTrump
	 * @return boolean set at true if player has trumps
	 **/
	public boolean getHasTrump()
	{
		return(hasTrump);
	}
	
	/* HighestTrump */
	
	/**
	 * Sets highest trump
	 * @param highestTrump highest trump
	 **/
	public void setHighestTrump(int highestTrump)
	{
		this.highestTrump = highestTrump;
	}
	
	/**
	 * Gets highest trump
	 * @return highest trump
	 **/
	public int getHighestTrump()
	{
		return(highestTrump);
	}
	
	/* TrumpsPlayedCount */
	
	/**
	 * Sets trumpsPlayedCount
	 * @param trumpsPlayedCount trumps played count
	 **/
	public void setTrumpsPlayedCount(int trumpsPlayedCount)
	{
		this.trumpsPlayedCount = trumpsPlayedCount;
	}
	
	/**
	 * Gets trumpsPlayedCount
	 * @return trumps played count
	 **/
	public int getTrumpsPlayedCount()
	{
		return(trumpsPlayedCount);
	}
}
