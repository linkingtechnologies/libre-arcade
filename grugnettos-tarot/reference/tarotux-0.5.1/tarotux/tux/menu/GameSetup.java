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
 along with TaroTux ; if not, write to the Free Software
 Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA  02111-1307  USA
 
 More informations on http://www.gnu.org/licenses/gpl.html
 */

package tarotux.tux.menu;

import java.awt.GridBagConstraints;
import java.awt.GridBagLayout;
import java.awt.event.ActionListener;
import java.util.Vector;

import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;

import tarotux.TaroTux;
import tarotux.tux.graphics.TaroTuxLabel;

public abstract class GameSetup implements ActionListener
{
	protected TaroTux mainFrame;
	
	protected JPanel imagePanel;
	
	protected JPanel setupPanel;
	protected TaroTuxLabel multiLabel;
	
	protected JLabel nameLabel;
	
	protected JTable gameTable;
	protected JScrollPane scrollPane;
	
	protected JButton backButton;
	
	protected Vector cols;
	
	protected JPanel gamePanel;
	
	GridBagLayout gridBag;
	GridBagConstraints constraints; 
	
	public GameSetup(TaroTux mainFrame)
	{
		this.mainFrame = mainFrame;
		
		imagePanel = mainFrame.getImagePanel();
		
		//setupPanel = new JPanel(new GridLayout(3, 1));
		gridBag = new GridBagLayout();
		constraints = new GridBagConstraints();
		setupPanel = new JPanel(gridBag);
		setupPanel.setOpaque(false);
		
		multiLabel = new TaroTuxLabel(TaroTux.getMessage("Multi.title"));
		TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 0, 0);
		gridBag.setConstraints(multiLabel, constraints);
		setupPanel.add(multiLabel);
		
		cols = new Vector();
		//cols.add(TaroTux.getMessage("Multi.info"));
		cols.add(TaroTux.getMessage("Multi.name"));
		//cols.add(TaroTux.getMessage("Multi.avatar"));
		cols.add(TaroTux.getMessage("Multi.type"));
		cols.add(TaroTux.getMessage("Multi.ready"));
		
		backButton = new JButton(TaroTux.getMessage("Multi.back"));
		backButton.addActionListener(this);
		//setupPanel.add(backButton);
		
		gamePanel = new JPanel();
		gamePanel.setOpaque(false);
		gamePanel.add(backButton);
		
		/*
		 TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 0);
		 gridBag.setConstraints(gamePanel, constraints);	
		 setupPanel.add(gamePanel);
		 */
		
		imagePanel.add(setupPanel);
	}
}
