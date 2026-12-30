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

package tarotux;

import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.GraphicsEnvironment;
import java.awt.GridBagConstraints;
import java.awt.GridLayout;
import java.awt.Image;
import java.awt.Toolkit;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.WindowAdapter;
import java.awt.event.WindowEvent;
import java.util.Locale;
import java.util.Random;
import java.util.ResourceBundle;

import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JFrame;
import javax.swing.JLabel;
import javax.swing.JPanel;

import tarotux.tarot.SinglePlayerGame;
import tarotux.tux.graphics.ImageFrame;
import tarotux.tux.graphics.TaroTuxButton;
import tarotux.tux.graphics.TaroTuxLabel;
import tarotux.tux.menu.About;
import tarotux.tux.menu.Help;
import tarotux.tux.menu.MultiPlayer;
import tarotux.tux.menu.Options;

/**
 * Main class
 **/
//TODO Replace all "chien" by "the dog"
//TODO Replace all "ecart" by "discard"

public class TaroTux extends JFrame
{
	/* Constants */
	
	/** Version */
	public final static String VERSION="0.5.1";
	
	/** Options keys */
	public final static char SINGLE_PLAYER='s', MULTIPLAYER='n', OPTIONS='o', HELP='h', EXIT='q', ABOUT='a';
	
	/** Contract */
	public final static int PASS=0, SMALL=1, GUARD=2, GUARD_WITHOUT=3, GUARD_AGAINST=4;
	
	/** Orientation */
	public final static int SOUTH=0, EAST=1, NORTH=2, WEST=3;
	
	/** Turn to play */
	public final static int FIRST=0, SECOND=1, THIRD=2, LAST=3;
	
	/** Color */
	public final static int CLUB=0, DIAMOND=1, SPADE=2, HEART=3, TRUMP=4, EXCUSE=5, ALL=6;
	
	/** Value */
	public final static int ACE=1, JACK=11, KNIGHT=12, QUEEN=13, KING=14;
	
	/** State */
	public final static int NON_DEALED=0, IN_HAND=1, PLAYED=2, ECARTED=3, TO_DOG=4;
	
	/** Strategy */
	public final static int TRUMPS_AND_POINTS=0, TRUMPS=1, POINTS=2, WEAK=3;
	
	/** Poignee */
	public final static int NONE=0, SIMPLE=1, DOUBL=2, TRIPLE=3;
	
	/** Mode */
	public final static int AUTO=0, NORMAL=1;
	private boolean bigame;
	
	/** Maximum speed */
	public final static int MAX_SPEED = 51;
	
	/** Color */
	public final static Color newBlue=new Color(210,230,250), newViolet=new Color(75,50,170), newYellow = new Color(230,230,100), newOrange=new Color(230,150,60);
	
	/** Icon file */
	public final static String iconFile = "/tarotux/tux/images/iconExcuse.jpg";
	
	/* Private attributes */
	private static int mode = NORMAL;
	private Locale language;
	static private ResourceBundle messages;
	private Dimension screenDimension;
	private static String font=null;
	
	// Options parameters
	private int speed = 25;
	
	// Graphical elements
	private JPanel imagePanel;
	private JPanel gridPanel;
	
	// Game
	private SinglePlayerGame game;
	
	
	/**
	 * Main method
	 * @param args arguments
	 **/
	public static void main(String[] args)
	{
		new TaroTux(getDefaultLanguage());
	}
	
	/**
	 * Gets default language or UK if language is not supported
	 * @return default language
	 **/
	static Locale getDefaultLanguage()
	{
		Locale language = Locale.getDefault();
		if(!(language.equals(Locale.FRANCE)) && !(language.equals(Locale.UK)))
			language = Locale.UK;
		return(language);
	}
	
	/**
	 * Creates the main frame
	 **/
	public TaroTux()
	{
		this(TaroTux.getDefaultLanguage());
	}
	
	/**
	 * Creates the main frame with a specific language
	 * @param language specific language
	 **/
	public TaroTux(Locale language)
	{
		super();
		//		setResizable(false);
		
		// Font
		String[] array = GraphicsEnvironment.getLocalGraphicsEnvironment().getAvailableFontFamilyNames();
		for(int i=0;i<array.length;i++)
		{
			//			System.out.println(array[i]);
			if(array[i].equals("Lucida Sans"))
				font = array[i];
		}
		if(font == null)
			font = "Default";
		
		/* Language */
		this.language = language;
		messages = ResourceBundle.getBundle("tarotux.MsgBundle",language);
		/* Dimension */
		setDimension(800,600);
		
		/* Display */
		init();
		displayMenu();
	}
	
	/**
	 * Builds menu frame
	 **/
	private void init()
	{
		game = null;
		bigame = false;
		
		setSize(screenDimension.width, screenDimension.height);
		addWindowListener(new WindowAdapter() {
			public void windowClosing(WindowEvent e) {
				quit();
			}});
		
		Image frameIcon = Toolkit.getDefaultToolkit().getImage(getClass().getResource(iconFile));
		setIconImage(frameIcon);
		
		imagePanel = new ImageFrame(screenDimension,"/tarotux/tux/images/background.jpg");
		
		gridPanel = new JPanel(new BorderLayout(6,10));
		gridPanel.setOpaque(false);
		
		JPanel menuPanel = new JPanel(new GridLayout(6,1,0,10));
		
		/* Menu buttons */
		String path = "tux/images/buttons/" + getMessage("TaroTux.menuDirectory") +"/";
		String[] buttonsNames = {"singlePlayer", "multiplayer", "options", "help", "about", "exit"};
		Icon[] buttonsIcons = new Icon[6];
		Icon[] pressedButtonsIcons = new Icon[6];
		TaroTuxButton[] menuButtons = new TaroTuxButton[6];
		
		for(int i=0 ; i<6 ; i++)
		{
			buttonsIcons[i] = new ImageIcon(getClass().getResource(path + buttonsNames[i] + ".gif"));
			pressedButtonsIcons[i] = new ImageIcon(getClass().getResource(path + buttonsNames[i] + "2.gif"));
			menuButtons[i] = new TaroTuxButton(buttonsIcons[i], pressedButtonsIcons[i]);
			// Multiplayer disabled
			/*
			 if(buttonsNames[i].equals("multiplayer"))
			 {
			 menuButtons[i].setEnabled(false);
			 menuButtons[i].setToolTipText(getMessage("TaroTux.multiplayerDisabled"));
			 }
			 */
			menuPanel.add(menuButtons[i]);
		}
		
		menuPanel.setOpaque(false);
		
		// Version number
		TaroTuxLabel versionLabel = new TaroTuxLabel("Version "+VERSION);
		
		// Title
		Icon titleIcon = new ImageIcon(getClass().getResource("tux/images/title.gif"));
		JLabel titleLabel = new JLabel(titleIcon);
		
		// Faces
		String faces[] = getFaces();
		Icon kingLeftIcon = new ImageIcon(getClass().getResource("tux/images/faces/"+faces[0]));
		JLabel kingLeftLabel = new JLabel(kingLeftIcon);
		Icon kingRightIcon = new ImageIcon(getClass().getResource("tux/images/faces/"+faces[1]));
		JLabel kingRightLabel = new JLabel(kingRightIcon);
		
		gridPanel.add(titleLabel,BorderLayout.NORTH);
		gridPanel.add(menuPanel,BorderLayout.CENTER);
		gridPanel.add(kingRightLabel,BorderLayout.EAST);
		gridPanel.add(kingLeftLabel,BorderLayout.WEST);
		gridPanel.add(versionLabel,BorderLayout.SOUTH);
		
		setContentPane(imagePanel);
		
		/* Action listeners */
		
		/* Single player */
		menuButtons[0].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(SINGLE_PLAYER);
			}});
		
		/* Multiplayer */
		menuButtons[1].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(MULTIPLAYER);
			}});
		
		/* Options */
		menuButtons[2].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(OPTIONS);
			}});
		
		/* Help */
		menuButtons[3].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(HELP);
			}});
		
		// About
		menuButtons[4].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(ABOUT);
			}});
		
		/* Exit */
		menuButtons[5].addActionListener(new ActionListener() {
			public void actionPerformed(ActionEvent e) {
				launchChoice(EXIT);
			}});
		
		/* Keyboard action */
		setFocusable(true);
		addKeyListener(new KeyAdapter() {
			public void keyTyped(KeyEvent e)
			{ launchChoice(e.getKeyChar()); }
		});
		
		setVisible(true);
	}
	
	/**
	 * Displays menu frame
	 **/
	public void displayMenu()
	{
		setTitle("TaroTux");
		imagePanel.add(gridPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
		game = null;
	}
	
	/**
	 * Undisplays menu frame
	 **/
	public void undisplayMenu()
	{
		imagePanel.remove(gridPanel);
	}
	
	/**
	 * Launches a menu element
	 * @param choice character corresponding to choice
	 **/
	private void launchChoice(char choice)
	{
		int mode = NORMAL;
		switch(Character.toLowerCase(choice))
		{
		case 'm' :
			mode = AUTO;
			System.out.println("Welcome on AUTO mode!");
		case SINGLE_PLAYER :
		case '\n' :
			if((game == null) || bigame)
			{
				undisplayMenu();
				game = new SinglePlayerGame(this, mode);
				//game.start();
				Thread gameThread = new Thread(game, "solo");
				gameThread.start();
			}
			break;
		case 'b' :
			bigame = true;
			System.out.println("Welcome on BIGAME mode!");
			break;
		case MULTIPLAYER:
			undisplayMenu();
			MultiPlayer multi = new MultiPlayer(this);
			break;
		case OPTIONS :
			undisplayMenu();
			Options options = new Options(this);
			break;
		case ABOUT :
			undisplayMenu();
			About about = new About(this);
			break;
		case EXIT :
			quit();
		case HELP :
			Help help = new Help(getDimension());
		}
	}
	
	/**
	 * Quits TaroTux
	 **/
	public void quit()
	{
		dispose();
		System.exit(0);
	}
	
	/**
	 * Gets 2 names of 2 different faces images
	 * @return an array of 2 file names
	 */
	private String[] getFaces()
	{
		String[] result = new String[2];
		result[0]=null;
		result[1]=null;
		
		int face1=0, face2=0;
		Random generator = new Random();
		
		// First card
		face1 = generator.nextInt(18);
		result[0] = getPictureName(face1);
		
		// Second card
		do
			face2 = generator.nextInt(18);
		while(!isDifferentPicture(face1, face2));
		result[1] = getPictureName(face2);
		
		return result;
	}
	
	/**
	 * Returns true if the 2 cards have different color and different face
	 */
	private boolean isDifferentPicture(int face1, int face2)
	{
		if((getColorPictureName(face1).equals(getColorPictureName(face2)))
				|| (getFacePictureName(face1).equals(getFacePictureName(face2))))
			return false;
		else
			return true;
	}
	
	/**
	 * Returns the picture file name of a card
	 */
	private String getPictureName(int num)
	{
		if(num == 0)
			return "excuse.gif";
		else
			return getFacePictureName(num)+"_"+getColorPictureName(num)+".gif";
	}
	
	/**
	 * Returns the name of a color in face images names
	 */
	private String getColorPictureName(int num)
	{
		if(num == 0)
			return "excuse";
		else if((num >= 1) && (num <=4))
			return "club";
		else if((num >= 5) && (num <=8))
			return "diamond";
		else if((num >= 9) && (num <=12))
			return "spade";
		else
			return "heart";
	}
	
	/**
	 * Returns the name of a face in face images names
	 */
	private String getFacePictureName(int num)
	{
		int modulo = num%4;
		if(num == 0)
			return "all";
		else if(modulo == 1)
			return "jack";
		else if(modulo == 2)
			return "knight";
		else if(modulo == 3)
			return "queen";
		else
			return "king";
	}	
	
	
	/* Get/Set methods */
	
	/* Language */
	
	/**
	 * Sets the language
	 * @param language TaroTux language
	 **/
	public void setLanguage(Locale language)
	{
		this.language = language;
		messages = ResourceBundle.getBundle("MsgBundle",language);
	}
	
	/**
	 * Gets the language
	 * @return language TaroTux language
	 **/
	public Locale getLanguage()
	{
		return(language);
	}
	
	/* Speed */
	
	/**
	 * Sets the speed
	 * @param speed game speed
	 **/
	public void setSpeed(int speed)
	{
		this.speed = speed;
	}
	
	/**
	 * Gets the speed
	 * @return game speed
	 **/
	public int getSpeed()
	{
		return(speed);
	}
	
	// Font
	/**
	 * Gets the font choosen
	 * @return font to use
	 **/
	public static String getTaroTuxFont()
	{
		return(font);
	}
	
	/* Messages */
	
	/**
	 * Gets a message
	 * @param key string label
	 * @return message a taroTux message in TaroTux language
	 **/
	static public String getMessage(String key)
	{
		return(messages.getString(key));
	}
	
	/* ScreenDimension */
	
	/**
	 * Sets the screen dimension to default
	 **/
	public void setDimension()
	{
		screenDimension = Toolkit.getDefaultToolkit().getScreenSize();
	}
	
	/**
	 * Sets the screen dimension
	 * @param width screen width
	 * @param height screen height
	 **/
	public void setDimension(int width, int height)
	{
		screenDimension = new Dimension(width,height);
	}
	
	/**
	 * Gets the screen dimension
	 * @return screen dimension
	 **/
	public Dimension getDimension()
	{
		return(screenDimension);
	}
	
	/**
	 * Gets image panel (frame's background)
	 **/
	public JPanel getImagePanel()
	{
		return(imagePanel);
	}
	
	/**
	 * Gets the color name
	 * @param color
	 * @return name of the color
	 **/
	public static String getColorName(int color)
	{
		switch(color)
		{
		case TaroTux.CLUB :
			return(TaroTux.getMessage("Card.club"));
		case TaroTux.DIAMOND :
			return(TaroTux.getMessage("Card.diamond"));
		case TaroTux.SPADE :
			return(TaroTux.getMessage("Card.spade"));
		case TaroTux.HEART :
			return(TaroTux.getMessage("Card.heart"));
		case TaroTux.TRUMP :
			return(TaroTux.getMessage("Card.trump"));
		default :
			return(TaroTux.getMessage("Card.excuse"));
		}
	}
	
	/**
	 * Gets a contract coefficient
	 **/
	public static int getCoefficient(int contract)
	{
		switch(contract)
		{
		case TaroTux.SMALL :
			return(1);
		case TaroTux.GUARD :
			return(2);
		case TaroTux.GUARD_WITHOUT :
			return(4);
		case TaroTux.GUARD_AGAINST :
			return(6);
		}
		return(0);
	}
	
	
	/**
	 * Allows easy components insertions
	 * @param gbc global constraints
	 * @param gx x position on the grid
	 * @param gy y position on the grid
	 * @param gw grid width
	 * @param gh grid heigth
	 * @param wx weight on x
	 * @param wy weight on y
	 **/
	public static void buildConstraints(GridBagConstraints gbc, int gx, int gy, int gw, int gh, int wx, int wy)
	{
		gbc.gridx = gx;
		gbc.gridy = gy;
		gbc.gridwidth = gw;
		gbc.gridheight = gh;
		gbc.weightx = wx;
		gbc.weighty = wy;
	}
	
}
