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

package tarotux.tux.menu;

import java.awt.Container;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GridBagConstraints;
import java.awt.GridLayout;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.KeyListener;

import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JPanel;

import tarotux.TaroTux;
import tarotux.tux.graphics.TaroTuxButton;
import tarotux.tux.graphics.TaroTuxLabel;

/**
 * Class About
 **/
public class About implements ActionListener
{
	/* Private attributes */
	private TaroTux mainFrame;
	private JPanel imagePanel;
	private JPanel aboutPanel;
	
	private KeyListener[] oldListeners;
	
	/**
	 * Creates the about frame
	 * @param mainFrame the main frame
	 **/
	public About(TaroTux mainFrame)
	{	    
		GridBagConstraints constraints = new GridBagConstraints();
		
		/* Messages */
		this.mainFrame = mainFrame ;
		imagePanel = mainFrame.getImagePanel();
		
		/* Frame initialisation */
		mainFrame.setTitle("TaroTux - " + TaroTux.getMessage("About.subTitle"));
		
		aboutPanel = new JPanel(new GridLayout(5,1,10,10));
		aboutPanel.setOpaque(false);
		Dimension aboutDimension = mainFrame.getDimension();
		aboutDimension.setSize(aboutDimension.getWidth()-20, aboutDimension.getHeight()-20);
		aboutPanel.setPreferredSize(aboutDimension);
		
		Container aboutContainer = mainFrame.getContentPane ();
		
		// Graphism
		TaroTuxLabel graphismLabel = new TaroTuxLabel(TaroTux.getMessage("About.graphism"), Font.BOLD, 14);
		aboutPanel.add(graphismLabel);
		
		// Development
		TaroTuxLabel developmentLabel = new TaroTuxLabel(TaroTux.getMessage("About.development"), Font.BOLD, 14);
		aboutPanel.add(developmentLabel);
		
		// Original
		TaroTuxLabel originalLabel = new TaroTuxLabel(TaroTux.getMessage("About.original"), Font.BOLD, 14);
		aboutPanel.add(originalLabel);
		
		// Site
		TaroTuxLabel siteLabel = new TaroTuxLabel(TaroTux.getMessage("About.site"), Font.BOLD, 14);
		aboutPanel.add(siteLabel);
		
		/* OK */
		Icon okIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/ok.gif"));
		Icon okPressedIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/ok2.gif"));
		TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon);
		aboutPanel.add(okButton);
		
		/* Action Listener */
		okButton.addActionListener(this);
		
		oldListeners = mainFrame.getKeyListeners();
		for(int i = 0; i < oldListeners.length; i++)
			mainFrame.removeKeyListener(oldListeners[i]);
		
		imagePanel.add(aboutPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	/**
	 * Undisplays about frame
	 **/
	public void undisplayAboutFrame()
	{
		imagePanel.remove(aboutPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	/**
	 * Back to menu
	 * @param event an event
	 **/
	public void actionPerformed(ActionEvent event)
	{
		/* Return to menu */
		undisplayAboutFrame();
		
		for(int i = 0; i < oldListeners.length; i++)
			mainFrame.addKeyListener(oldListeners[i]);
		
		mainFrame.displayMenu();
	}
}
