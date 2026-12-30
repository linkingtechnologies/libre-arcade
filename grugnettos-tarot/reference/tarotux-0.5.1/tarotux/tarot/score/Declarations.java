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

import tarotux.TaroTux;

/**
 * Declarations are made of :
 * <br>- poignee : type of poignee (NONE, SIMPLE, DOUBL or TRIPLE)
 * <br>- chelem : boolean declared
 **/
public class Declarations
{
	/* Privates attributes */
	private int poignee; /* NONE, SIMPLE, DOUBL or TRIPLE */
	private boolean chelem;
	
	/**
	 * Creates empty declarations
	 **/
	public Declarations()
	{
		poignee = TaroTux.NONE;
		chelem = false;
	}
	
	/**
	 * Resets declarations
	 **/
	public void resetDeclarations()
	{
		setPoignee(TaroTux.NONE);
		setChelem(false);
	}
	
	/**
	 * Sets type of poignee
	 * @param type type of poignee. This type must be the constant TaroTux.NONE, SIMPLE, DOUBL or TRIPLE
	 **/
	public void setPoignee(int type)
	{
		if((type != TaroTux.NONE) && (type != TaroTux.SIMPLE) && (type != TaroTux.DOUBL) && (type != TaroTux.TRIPLE))
			System.out.println("Error : Incorrect type of poignee !!!");
		else
			poignee = type;
	}
	
	/**
	 * Gets type of poignee
	 * @return type of poignee (TaroTux.NONE, SIMPLE, DOUBLE or TRIPLE)
	 **/
	public int getPoignee()
	{
		return(poignee);
	}
	
	/**
	 * Sets if a chelem was declared or not
	 * @param declared boolean set at true if a chelem was declared, false otherwise
	 **/
	public void setChelem(boolean declared)
	{
		chelem = declared;
	}
	
	/**
	 * Gets a boolean set at true if a chelem was declared, false otherwise
	 * @return boolean chelem
	 **/
	public boolean getChelem()
	{
		return(chelem);
	}
}
