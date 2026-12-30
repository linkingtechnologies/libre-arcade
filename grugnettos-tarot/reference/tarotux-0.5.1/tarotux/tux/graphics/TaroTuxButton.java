/*
 Copyright 2003-2005 Marie TONNELIER & Yvan NORSA
 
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

package tarotux.tux.graphics;

import java.awt.Color;

import javax.swing.Icon;
import javax.swing.JButton;

/**
 * A TaroTuxButton is a JButton of TaroTux : it is transparent and has an icon and a pressed icon
 **/
public class TaroTuxButton extends JButton
{
	/**
	 * Initializes a new TaroTuxButton
	 * @param icon normal icon
	 * @param pressedIcon icon when pressed
	 **/
	public TaroTuxButton(Icon icon, Icon pressedIcon)
	{
		super(icon);
		setPressedIcon(pressedIcon);
		setOpaque(false);
		setBorder(null);
		setForeground(null);
		setContentAreaFilled(false);
	}
	
	/**
	 * Initializes a new TaroTuxButton
	 * @param icon normal icon
	 * @param pressedIcon icon when pressed
	 * @param background color of the background
	 **/
	public TaroTuxButton(Icon icon, Icon pressedIcon, Color background)
	{
		this(icon, pressedIcon);
		setBackground(background);
	}
}
