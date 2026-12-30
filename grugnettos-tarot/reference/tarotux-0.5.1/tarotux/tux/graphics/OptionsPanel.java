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

import java.awt.Color;
import java.awt.Font;
import java.awt.LayoutManager;

import javax.swing.BorderFactory;
import javax.swing.JPanel;
import javax.swing.border.TitledBorder;

/**
 * An options panel is a panel of options menu
 **/
public class OptionsPanel extends JPanel
{
	/**
	 * Creates a new Options panel
	 * @param layout layout
	 * @param title panel's title
	 **/
	public OptionsPanel(LayoutManager layout, String title)
	{
		super(layout);
		
		// Border
		TitledBorder border = new TitledBorder(BorderFactory.createRaisedBevelBorder());
		border.setTitleColor(Color.red);
		border.setTitleJustification(TitledBorder.CENTER);
		border.setTitle(title);
		//		border.setTitleFont(new Font("Luxi Sans", Font.PLAIN, 17));
		border.setTitleFont(new Font("Default", Font.BOLD, 17));
		
		setOpaque(false);
		setBorder(border);
	}
}
