/*
 Copyright 2003-2005 Marie TONNELIER
 Original version : Yvan NORSA
 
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

import java.awt.Graphics;

import javax.swing.ImageIcon;
import javax.swing.JLabel;

/**
 * A BubbleLabel is a speak bubble (image + text)
 */
public class BubbleLabel extends JLabel
{
	/* Private attribute */
	private String text;
	
	/**
	 * Creates an empty bubble (with no text)
	 **/
	public BubbleLabel()
	{
		super();
		setIcon(new ImageIcon(getClass().getResource("/tarotux/tux/images/bubble.gif")));
		text = null;
	}
	
	/**
	 * Sets bubble's text
	 * @param text bubble's text
	 **/
	public void setText(String text)
	{
		this.text = text;
	}
	
	/**
	 * Redefines paintComponent with an additionnal display of bubble's text
	 * @param g graphics
	 **/
	protected void paintComponent(Graphics g)
	{
		super.paintComponent(g);
		
		if(text != null)
			g.drawString(text, 10, 35);
	}
}
