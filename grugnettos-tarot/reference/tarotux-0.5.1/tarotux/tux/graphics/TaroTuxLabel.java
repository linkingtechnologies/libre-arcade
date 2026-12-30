/*
 Copyright 2003-2005 Marie TONNELIER
 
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
 along with TaroTux ; if not, write to the Free Software
 Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA  02111-1307  USA
 
 More informations on http://www.gnu.org/licenses/gpl.html
 */

package tarotux.tux.graphics;

import java.awt.Font;

import javax.swing.JLabel;

import tarotux.TaroTux;

/**
 * Class TaroTuxLabel
 **/
public class TaroTuxLabel extends JLabel
{
	/**
	 * Creates a label
	 * @param text text in locale
	 **/
	public TaroTuxLabel(String text)
	{
		this(text, Font.PLAIN, 12);
	}
	
	/**
	 * Creates a label
	 * @param text text in locale
	 * @param size
	 **/
	public TaroTuxLabel(String text, int style)
	{
		this(text, style, 12);
	}
	
	/**
	 * Creates a label
	 * @param text text in locale
	 * @param font style
	 * @param int size
	 **/
	public TaroTuxLabel(String text, int style, int size)
	{
		super(text);
		setFont(new Font(TaroTux.getTaroTuxFont(), style, size));
		setForeground(TaroTux.newViolet);
		setHorizontalAlignment(JLabel.CENTER);
	}
}
