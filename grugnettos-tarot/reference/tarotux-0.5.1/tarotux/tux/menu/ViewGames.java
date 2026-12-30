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

import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.util.Vector;

import javax.swing.JButton;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTable;

import tarotux.TaroTux;
import tarotux.tux.graphics.TaroTuxLabel;

public class ViewGames implements ActionListener
{
	private TaroTux mainFrame;
	private JPanel imagePanel;
	
	private JPanel viewPanel;
	private TaroTuxLabel multiLabel;
	
	private JButton hostButton;
	
	private JScrollPane scrollPane;
	private JTable gamesTable;
	
	private JButton backButton;
	
	public ViewGames(TaroTux mainFrame)
	{
		this.mainFrame = mainFrame;
		imagePanel = mainFrame.getImagePanel();
		
		viewPanel = new JPanel();
		
		multiLabel = new TaroTuxLabel(TaroTux.getMessage("Multi.title"));
		viewPanel.add(multiLabel);
		
		hostButton = new JButton(TaroTux.getMessage("Multi.host"));
		hostButton.addActionListener(this);
		viewPanel.add(hostButton);
		
		Vector cols = new Vector();
		cols.add(TaroTux.getMessage("Multi.games"));
		cols.add(TaroTux.getMessage("Multi.hostName"));
		cols.add(TaroTux.getMessage("Multi.freePlaces"));
		
		Vector data = new Vector();
		
		Vector game1 = new Vector();
		game1.add("Partie 1");
		game1.add("Moi");
		game1.add(new Integer(2));
		
		data.add(game1);
		
		Vector game2 = new Vector();
		game2.add("Partie 2");
		game2.add("Tux");
		game2.add(new Integer(3));
		
		data.add(game2);
		
		gamesTable = new JTable(data, cols);
		scrollPane = new JScrollPane(gamesTable);
		viewPanel.add(scrollPane);
		
		backButton = new JButton(TaroTux.getMessage("Multi.back"));
		backButton.addActionListener(this);
		viewPanel.add(backButton);
		
		imagePanel.add(viewPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	public void actionPerformed(ActionEvent e)
	{
		JButton button = (JButton)e.getSource();
		imagePanel.remove(viewPanel);
		
		if(button == hostButton)
			/*GameSetup setup =*/ new GameHostSetup(mainFrame);
		
		else if(button == backButton)
		{
			// TODO : display the multiplayer menu instead
			mainFrame.displayMenu();
		}
	}
}
