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

/**
 * Chien : a 6 cards array
 **/
public class Chien extends CardsArray
{
	
	/**
	 * Creates the chien
	 **/
	public Chien()
	{
		setArray(new Card[6]);
	}
	
	/**
	 * Displays chien
	 **/
	public void display()
	{
		System.out.println("The Dog:");
		super.display();
	}
}
