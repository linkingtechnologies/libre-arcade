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
import java.awt.Font;
import java.awt.GridBagConstraints;
import java.awt.GridBagLayout;
import java.awt.GridLayout;
import java.awt.Point;
import java.awt.Scrollbar;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.AdjustmentEvent;
import java.awt.event.AdjustmentListener;
import java.awt.event.KeyListener;
import java.util.Locale;

import javax.swing.ButtonGroup;
import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JRadioButton;

import tarotux.TaroTux;
import tarotux.tux.graphics.OptionsPanel;
import tarotux.tux.graphics.TaroTuxButton;
import tarotux.tux.graphics.TaroTuxLabel;

/**
 * Class Options
 **/
public class Options implements ActionListener
{
	/* Private attributes */
	private TaroTux mainFrame;
	private JPanel imagePanel;
	private JPanel optionsPanel;
	// Language
	private JRadioButton englishButton, frenchButton;
	// Speed
	private int speed;
	
	private KeyListener[] oldListeners;
	
	/**
	 * Creates the options frame
	 * @param mainFrame the main frame
	 **/
	public Options(TaroTux mainFrame)
	{
		GridBagConstraints constraints = new GridBagConstraints();
		
		/* Messages */
		String youTitle = TaroTux.getMessage("Options.youTitle");
		String cardsBackTitle = TaroTux.getMessage("Options.cardsBackTitle");
		String otherPlayersTitle = TaroTux.getMessage("Options.otherPlayersTitle");
		String resolutionTitle = TaroTux.getMessage("Options.resolutionTitle");
		
		this.mainFrame = mainFrame ;
		imagePanel = mainFrame.getImagePanel();
		
		/* Frame initialisation */
		mainFrame.setTitle("TaroTux - " + TaroTux.getMessage("Options.subTitle"));
		
		optionsPanel = new JPanel(new GridLayout(2,4,0,10));
		optionsPanel.setOpaque(false);
		
		Container optionsContainer = mainFrame.getContentPane ();
		
		/* Language */
		JPanel languagePanel = new OptionsPanel(new GridLayout(1,2,60,0), TaroTux.getMessage("Options.languageTitle"));
		ButtonGroup languageGroup = new ButtonGroup();
		
		/* French */
		
		JPanel frenchPanel = new JPanel(new GridLayout(1,2));
		frenchPanel.setOpaque(false);
		/* French radio button */
		frenchButton = new JRadioButton();
		if(mainFrame.getLanguage().equals(Locale.FRANCE))
			frenchButton.setSelected(true);
		frenchButton.setOpaque(false);
		languageGroup.add(frenchButton);
		frenchPanel.add(frenchButton);
		/* French picture */
		Icon frenchIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/languages/fr.gif"));
		JLabel frenchLabel = new JLabel(frenchIcon);
		frenchLabel.setToolTipText(TaroTux.getMessage("Options.frenchTip"));
		frenchPanel.add(frenchLabel);
		
		languagePanel.add(frenchPanel);
		
		/* English */
		
		JPanel englishPanel = new JPanel(new GridLayout(1,2));
		englishPanel.setOpaque(false);
		/* English radio button */
		englishButton = new JRadioButton();
		if(mainFrame.getLanguage().equals(Locale.UK))
			englishButton.setSelected(true);
		englishButton.setOpaque(false);
		languageGroup.add(englishButton);
		englishPanel.add(englishButton);
		/* English picture */
		Icon englishIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/languages/en.gif"));
		JLabel englishLabel = new JLabel(englishIcon);
		englishLabel.setToolTipText(TaroTux.getMessage("Options.englishTip"));
		englishPanel.add(englishLabel);
		
		languagePanel.add(englishPanel);
		
		optionsPanel.add(languagePanel);
		
		/* Speed */
		speed = mainFrame.getSpeed();
		
		GridBagLayout speedBag = new GridBagLayout();
		JPanel speedPanel = new OptionsPanel(speedBag, TaroTux.getMessage("Options.speedTitle"));
		
		// Slider
		constraints.fill = GridBagConstraints.BOTH;
		Scrollbar speedSlider = new Scrollbar(Scrollbar.HORIZONTAL,speed,1,1,TaroTux.MAX_SPEED);
		speedSlider.setUnitIncrement(1);
		speedSlider.setBackground(TaroTux.newBlue);
		speedSlider.setForeground(TaroTux.newViolet);
		TaroTux.buildConstraints(constraints, 0, 0, 2, 1, 1, 40);
		speedBag.setConstraints(speedSlider, constraints);
		speedPanel.add(speedSlider);
		
		speedSlider.addAdjustmentListener(new AdjustmentListener()
				{
			public void adjustmentValueChanged(AdjustmentEvent e)
			{
				setSpeedValue(e.getValue());
			}
				});
		
		// Labels
		constraints.fill = GridBagConstraints.NONE;
		constraints.anchor = GridBagConstraints.EAST;
		
		TaroTuxLabel quickerLabel = new TaroTuxLabel(TaroTux.getMessage("Options.quickMsg"),Font.BOLD);
		TaroTux.buildConstraints(constraints, 1, 1, 1, 1, 50, 60);
		speedBag.setConstraints(quickerLabel, constraints);
		speedPanel.add(quickerLabel);
		
		constraints.anchor = GridBagConstraints.WEST;
		
		TaroTuxLabel slowerLabel = new TaroTuxLabel(TaroTux.getMessage("Options.slowMsg"),Font.BOLD);
		TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 50, 0);
		speedBag.setConstraints(slowerLabel, constraints);
		speedPanel.add(slowerLabel);
		
		optionsPanel.add(speedPanel);
		
		
		/* OK */
		Icon okIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/ok.gif"));
		Icon okPressedIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/ok2.gif"));
		TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon);
		optionsPanel.add(okButton);
		
		/* Action Listener */
		okButton.addActionListener(this);
		
		oldListeners = mainFrame.getKeyListeners();
		for(int i = 0; i < oldListeners.length; i++)
			mainFrame.removeKeyListener(oldListeners[i]);
		
		imagePanel.add(optionsPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	/**
	 * Undisplays options frame
	 **/
	public void undisplayOptionsFrame()
	{
		imagePanel.remove(optionsPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
	}
	
	private void setSpeedValue(int value)
	{
		speed = value;
	}
	
	/**
	 * Changes options
	 * @param event an event
	 **/
	public void actionPerformed(ActionEvent event)
	{
		/* Language */
		
		Locale language = null;
		/* French */
		if(frenchButton.isSelected())
			language = Locale.FRANCE;
		/* English */
		else
			language = Locale.UK;
		/* Language change */
		if(!mainFrame.getLanguage().equals(language))
		{
			Point p = mainFrame.getLocation();
			mainFrame.dispose();
			mainFrame = new TaroTux(language);
			mainFrame.setLocation(p);
			System.gc();
		}
		
		mainFrame.setSpeed(speed);
		
		/* Return to menu */
		undisplayOptionsFrame();
		
		for(int i = 0; i < oldListeners.length; i++)
			mainFrame.addKeyListener(oldListeners[i]);
		
		mainFrame.displayMenu();
	}
}
