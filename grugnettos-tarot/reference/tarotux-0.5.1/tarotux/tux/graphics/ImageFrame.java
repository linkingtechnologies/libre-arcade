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

import java.awt.Dimension;
import java.awt.Graphics;
import java.awt.Image;

import javax.swing.JPanel;

/**
 * This class is aimed to display a image for background
 **/
public class ImageFrame extends JPanel
{
	/* Private attributes */
	private Image background;
	
	/**
	 * Creates a new panel with specific background
	 * @param fileName name of backgrounf file
	 **/
	public ImageFrame(String fileName)
	{
		background = getToolkit().getImage(getClass().getResource(fileName));
	}
	
	/**
	 * Creates a new panel with specific background and specific dimensions
	 * @param dim dimensions
	 * @param fileName name of background file
	 **/
	public ImageFrame(Dimension dim, String fileName)
	{
		background = getToolkit().getImage(getClass().getResource(fileName));
		setPreferredSize(dim);
	}
	
	/**
	 * Paints components with background
	 * @param g graphics
	 **/
	public void paintComponent(Graphics g)
	{
		super.paintComponent(g);
		g.drawImage(background, 0, 0, getWidth(), getHeight(), this);
	}
}
