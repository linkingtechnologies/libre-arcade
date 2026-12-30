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

import java.awt.GridLayout;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;

import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JButton;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JPanel;

import tarotux.TaroTux;
import tarotux.tux.graphics.TaroTuxButton;
import tarotux.tux.graphics.TaroTuxLabel;

public class MultiPlayer implements ActionListener
{
	public static final int PORT = 2000;
	
	private TaroTux mainFrame;
	
	private JPanel imagePanel;
	
	private JPanel multiPanel;
	private TaroTuxLabel multiLabel;
	
	// replace this with TaroTuxButtons
	private TaroTuxButton[] multiButtons;
	
	//private JButton backButton;
	
	public MultiPlayer(TaroTux mainFrame)
	{	
		this.mainFrame = mainFrame;
		imagePanel = mainFrame.getImagePanel();
		
		multiPanel = new JPanel(new GridLayout(4, 1, 0, 10));
		multiPanel.setAlignmentX(JComponent.CENTER_ALIGNMENT);
		multiPanel.setOpaque(false);
		
		JPanel titlePanel = new JPanel(new GridLayout(2, 1));
		titlePanel.setOpaque(false);
		titlePanel.add(new JLabel(new ImageIcon(getClass().getResource("/tarotux/tux/images/littleTitle.gif"))));
		titlePanel.add(new TaroTuxLabel(TaroTux.getMessage("Multi.title")));
		multiPanel.add(titlePanel);
		
		//multiButtons = new JButton[3];

		String path = "/tarotux/tux/images/buttons/" + TaroTux.getMessage("TaroTux.menuDirectory") +"/";
		String[] buttonsNames = {"host", "join", "back"};
		Icon[] buttonsIcons = new Icon[3];
		Icon[] pressedButtonsIcons = new Icon[3];
		/*TaroTuxButton[] */multiButtons = new TaroTuxButton[3];
		
		for(int i=0 ; i<3 ; i++)
		{
			//TODO Create valid gif images of those buttons
			//System.out.println(path + buttonsNames[i] + ".png");
			buttonsIcons[i] = new ImageIcon(getClass().getResource(path + buttonsNames[i] + ".png"));
			pressedButtonsIcons[i] = new ImageIcon(getClass().getResource(path + buttonsNames[i] + "2.png"));
			multiButtons[i] = new TaroTuxButton(buttonsIcons[i], pressedButtonsIcons[i]);
			multiButtons[i].addActionListener(this);
			multiPanel.add(multiButtons[i]);
		}
		
		imagePanel.add(multiPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	public void actionPerformed(ActionEvent e)
	{
		JButton button = (JButton)e.getSource();
		
		//System.out.println("actionPerformed, button = " + button);
		
		if(button == multiButtons[0])
		{
			imagePanel.remove(multiPanel);
			//ViewGames view = new ViewGames(mainFrame);
			new GameHostSetup(mainFrame);
		}
		
		else if(button == multiButtons[1])
		{
			IPDialog ipDialog = new IPDialog(mainFrame);
			
			String ip = ipDialog.getIP();
			
			//System.out.println("ip = " + ip);
			
			if(ip != null)
			{
				imagePanel.remove(multiPanel);
				GameClientSetup setup = new GameClientSetup(mainFrame, ip);
			}
		}
		
		else if(button == multiButtons[2])
		{
			imagePanel.remove(multiPanel);
			mainFrame.displayMenu();
		}
	}
}
