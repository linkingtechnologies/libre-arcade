/*
 Copyright 2003-2005 Marie TONNELIER & Yvan NORSA
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 Thanks to Marlene, Thomas and Franck (ESIAL 3A) for bug correction!
 
 This file is part of TaroTux.
 
 TaroTux is a free software ; you can redistribute it and/or modify
 it under the terms of the GNU General Public License contractsNames published by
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

package tarotux.tarot;

import java.awt.Color;
import java.awt.Font;
import java.awt.GridBagConstraints;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.KeyListener;
import java.beans.PropertyVetoException;

import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JLabel;

import tarotux.TaroTux;
import tarotux.tarot.ai.ComputerPlayer;
import tarotux.tarot.ai.Informations;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Cards;
import tarotux.tarot.cards.Chien;
import tarotux.tarot.cards.Trick;

/**
 * A game
 * <br>
 * Game is the main game class. A game contains all objects needed to play Tarot game :
 * <br>- 4 players
 * <br>- 18 tricks
 * <br>- the taker
 * <br>- the chien
 * <br>- 78 cards
 * <br>- informations about the game
 **/
public class ClientGame extends Game
{
	private int num;
	private int myIndex;    
	
	public ClientGame(TaroTux tarotux)
	{
		// Tarot elements
		tricks = new Trick[18];
		for(int i = 0; i < 18; i++)
			tricks[i] = new Trick();
		
		chien = new Chien();
		cards = new Cards();
		informations = new Informations();
		
		// Graphical elements
		mainFrame = tarotux;
	}
	
	/* CLIENT METHODS */
	
	public void initGraphicalElements()
    {
		super.initGraphicalElements();
		String subTitle = TaroTux.getMessage("Game.multiSubTitle");
		mainFrame.setTitle("TaroTux - " + subTitle);
    }
	
	
	public void initPlayers(String[] names, int[] orientations, int[] turns, String[] avatars, int num)
	{
		/* Players initialisation */
		this.num = num;
		
		Icon[] defaultAvatars = new Icon[4];
		defaultAvatars[0] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/luxus.gif"));
		defaultAvatars[1] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/funny.gif"));
		defaultAvatars[2] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/tuxa.gif"));
		defaultAvatars[3] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/sleepy.gif"));
		
		players = new Player[4];
		
		players[0] = new HumanPlayer(names[num], 0, 0, new JLabel(defaultAvatars[num]), this);
		myIndex = 0;
		
		for(int i = 1; i < 4; i++)
		{
			int index = (num + i) % 4;
			players[i] = new ComputerPlayer(names[index], i, i, new JLabel(defaultAvatars[index]));
		}
		
		end = false;
		exit = false;
		
		//initGame();
	}
	
	public void initGame()
	{
		//System.out.println("initGame()");
		
		/*
		 // Tarot elements
		  tricks = new Trick[18];
		  for(int i = 0; i < 18; i++)
		  tricks[i] = new Trick();
		  
		  chien = new Chien();
		  cards = new Cards();
		  informations = new Informations();
		  */
		
		/* Initializations */
		
		taker = players[0];
		
		gameStarted = false;
		firstTurn = true;
		take = false;
		bidsTime = true;
		// Reset Informations for new game
		informations = new Informations();
	}
	
	public void setHand(int[] colors, int[] values)
	{
		int size = cards.getLength();
		
		try
		{
			for(int i = 0; i < colors.length; i++)
			{
				for(int j = 0; j < size; j++)
				{
					Card card = cards.getCard(j);
					
					if(card.getColor() == colors[i] && card.getValue() == values[i])
					{
						players[myIndex].getHand().setCard(i, cards.getCard(j));
						cards.getCard(j).setOwner(players[myIndex]);
						cards.getCard(j).setState(TaroTux.IN_HAND);
					}
				}
			}
		}
		
		catch(PropertyVetoException vetoEx)
		{
			vetoEx.printStackTrace();
		}
	}
	
	public void setChien(int[] colors, int[] values)
	{
		int size = cards.getLength();
		
		try
		{
			for(int i = 0; i < colors.length; i++)
			{
				for(int j = 0; j < size; j++)
				{
					Card card = cards.getCard(j);
					
					if(card.getColor() == colors[i] && card.getValue() == values[i])
					{
						chien.setCard(i, cards.getCard(j));
						cards.getCard(j).setState(TaroTux.TO_DOG);
					}
				}
			}
		}
		
		catch(PropertyVetoException vetoEx)
		{
			vetoEx.printStackTrace();
		}
	}
	
	public void displayPlayerHand()
	{
		displayHand(players[myIndex].getHand());
	}
	
	public String[] manageChien()
	{
		players[myIndex].manageChien(chien);
		
		Card[] cards = players[myIndex].getHand().getArray();
		String[] hand = new String[cards.length];
		
		for(int i = 0; i < cards.length; i++)
			hand[i] = new String(cards[i].getColor() + "|" + cards[i].getValue());
		
		return(hand);
	}
	
	public int chooseBid()
	{
		//System.out.println("chooseBid()");
		
		int bid = players[myIndex].chooseContract();
		
		KeyListener[] listeners = bidsButtons[TaroTux.PASS].getKeyListeners();
		for(int j = 0; j < listeners.length; j++)
		{
			bidsButtons[TaroTux.PASS].removeKeyListener(listeners[j]);
			
			bidsButtons[TaroTux.PASS].addKeyListener(new KeyAdapter()
					{
				public void keyTyped(KeyEvent e)
				{
					//System.out.println("keyTyped");
					setBidSelected(e.getKeyChar());
				}
					});
		}
		
		/* Display */
		displayBid(players[myIndex].getOrientation(), bid);
		
		return(bid);
	}
	
	public void displayArrow(String name)
	{
		int orientation = -1;
		
		for(int i = 0; i < players.length; i++)
		{
			if(players[i].getName().compareTo(name) == 0)
			{
				orientation = players[i].getOrientation();
				break;
			}
		}
		
		
		displayArrow(orientation);
		/*
		 String img = null;
		 switch(orientation)
		 {
		 case TaroTux.NORTH :
		 img = "north";
		 break;
		 case TaroTux.EAST :
		 img = "east";
		 break;
		 case TaroTux.SOUTH :
		 img = "south";
		 break;
		 case TaroTux.WEST :
		 img = "west";
		 }
		 Icon arrowIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/arrows/" + img + ".gif"));
		 arrowLabel.setIcon(arrowIcon);
		 arrowLabel.revalidate();
		 arrowLabel.repaint();
		 */
	}
	
	/*
	 public void postBid()
	 {
	 */
	/* If someone choose to take : taker update */
	/*
	 if(taker.getScore().getContract() > TaroTux.PASS)
	 {
	 undisplayArrow();
	 
	 bidsTime = false;
	 take = true;
	 taker.setAttacker(true);
	 displayTaker();
	 }
	 */
	/* Otherwise : players reorganization */
	/*
	 else
	 {
	 if(firstTurn)
	 firstTurn = false;
	 reorganizePlayers(players[TaroTux.SECOND]);
	 }
	 hideBubbles();
	 }
	 */
	
	public String playCard(int n, int order)
	{
		gameStarted = true;
		
		Card played = players[myIndex].playCard(n, order, this);
		//System.out.println("played : " + new String(played.getColor() + "|" + played.getValue()));
		return(new String(played.getColor() + "|" + played.getValue()));
	}
	
	public void displayCard(int n, int color, int value, String name)
	{
		Card card = null;
		Card[] cardsArray = cards.getArray();

		//TODO card = cards.getCard(cards.getCardIndex(value, color));
		for(int i = 0; i < cardsArray.length; i++)
		{
			if(cardsArray[i].getColor() == color && cardsArray[i].getValue() == value)
			{
				card = cardsArray[i];
				break;
			}
		}
		
		System.out.println(card.toString() + " played");

		int orientation = -1;
		int i = -1;
		
		for(i = 0; i < players.length; i++)
		{
			if(players[i].getName().compareTo(name) == 0)
			{
				orientation = players[i].getOrientation();
				break;
			}
		}
		
		//System.out.println("tricks[" + n + "].setCard(" + i + ", card.getColor() = " + card.getColor() + ")");
		//System.out.println("order = " + players[i].getTurnToPlay());
		
		//tricks[n].setCard(/*players[*/i/*].getTurnToPlay()*/, card);
		tricks[n].addCard(card);
		
		displayCard(card.getImage().getIcon(), orientation);
	}
	
	/*
	 public void resetTricks()
	 {
	 for(int i = 0; i < 18; i++)
	 tricks[i].reset();
	 }
	 */
	
	/**
	 * Undisplays arrow
	 **/
	/*
	 public void undisplayArrow()
	 {
	 arrowLabel.setVisible(false);
	 }
	 */
	
	/**
	 * Redisplays arrow for bids or game
	 **/
	/*
	 public void redisplayArrow()
	 {
	 if(bidsTime)
	 TaroTux.buildConstraints(constraints, 4, 3, 1, 2, 0, 0);
	 else
	 TaroTux.buildConstraints(constraints, 3, 3, 1, 2, 0, 0);
	 gridBag.setConstraints(arrowLabel, constraints);
	 arrowLabel.setVisible(true);
	 arrowLabel.revalidate();
	 arrowLabel.repaint();
	 }
	 */
	
	/**
	 * Displays an arrow pointing given orientation
	 * @param orientation orientation to point
	 **/
	/*
	 public void displayArrow(int orientation)
	 {
	 String img = null;
	 switch(orientation)
	 {
	 case TaroTux.NORTH :
	 img = "north";
	 break;
	 case TaroTux.EAST :
	 img = "east";
	 break;
	 case TaroTux.SOUTH :
	 img = "south";
	 break;
	 case TaroTux.WEST :
	 img = "west";
	 }
	 Icon arrowIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/arrows/" + img + ".gif"));
	 arrowLabel.setIcon(arrowIcon);
	 arrowLabel.revalidate();
	 arrowLabel.repaint();
	 }
	 */
	
	/**
	 * Displays chien frame after bids
	 **/
	public void displayChienFrame()
	{
		/* Chien cards */
		JLabel chienCards[] = new JLabel[6];
		for(int i = 0; i < 6; i++)
		{
			chienCards[i] = chien.getCard(i).getImage();
			if(i == 0)
				chienCards[i].setBounds(4, 10, 79, 123);
			else
				chienCards[i].setBounds(4 + chienCardWidth * i, 10, 79, 123);
			chienPane.add(chienCards[i], i);
		}
		TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 100, 85);
		chienBag.setConstraints(chienPane, constraints);
		chienPanel.add(chienPane);
		chienContainer.add(chienPanel);
		
		/* Display */
		chienFrame.pack();
		int chienFrameWidth = new Float(0.38 * mainFrame.getDimension().getWidth()).intValue();
		int chienFrameHeight = new Float(0.38 * mainFrame.getDimension().getHeight()).intValue();
		chienFrame.setSize(chienFrameWidth,chienFrameHeight);
		chienFrame.setModal(true);
		chienFrame.setVisible(true);
		chienFrame.revalidate();
		chienFrame.repaint();
	}
	
	/**
	 * Displays players
	 **/
	/*
	 public void displayPlayers()
	 {
	 displayNames();
	 displayAvatars();
	 }
	 */
	
	/**
	 * Create the single player frame
	 **/
	/*
	 public void initGraphicalElements()
	 {
	 int i, weightx=0;
	 
	 // Speed
	  speed = mainFrame.getSpeed();
	  */
	/* Icons */
	/*
	 okIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/littleOK.gif"));
	 okPressedIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/littleOK2.gif"));
	 //frameIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/iconExcuse.jpg"));
	  */
	/* Messages */
	/*
	 String subTitle = TaroTux.getMessage("Game.subTitle");
	 pass = TaroTux.getMessage("Game.pass");
	 small = TaroTux.getMessage("Game.small");
	 guard = TaroTux.getMessage("Game.guard");
	 guardWithout = TaroTux.getMessage("Game.guardWithout");
	 guardAgainst = TaroTux.getMessage("Game.guardAgainst");
	 
	 bidsNames = new String[5];
	 bidsNames[TaroTux.PASS] = pass;
	 bidsNames[TaroTux.SMALL] = small;
	 bidsNames[TaroTux.GUARD] = guard;
	 bidsNames[TaroTux.GUARD_WITHOUT] = guardWithout;
	 bidsNames[TaroTux.GUARD_AGAINST] = guardAgainst;
	 */
	/* Frame initialisation */
	/*
	 mainFrame.setTitle("TaroTux - " + subTitle);
	 imagePanel = mainFrame.getImagePanel();
	 imagePanel.setSize(mainFrame.getDimension());
	 
	 imagePanel.revalidate();
	 imagePanel.repaint();
	 
	 Container singlePlayerContainer = mainFrame.getContentPane();
	 
	 gridBag = new GridBagLayout();
	 constraints = new GridBagConstraints();
	 
	 gridPanel = new JPanel(gridBag);
	 gridPanel.setOpaque(false);
	 */
	/* Deco */
	/*
	 constraints.fill = GridBagConstraints.BOTH;
	 constraints.anchor = GridBagConstraints.CENTER;
	 */
	/* Internal frames initializations */
	/*
	 initializeBidsFrame();
	 initializeChienFrame();
	 initializeEcartFrame();
	 initializeScoreFrame();
	 */
	/* Title */
	/*
	 TaroTux.buildConstraints(constraints, 2, 0, 4, 1, 0, 15);
	 ImageIcon titleIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/littleTitle.gif"));
	 JLabel titleLabel = new JLabel(titleIcon);
	 gridBag.setConstraints(titleLabel, constraints);
	 gridPanel.add(titleLabel);
	 
	 weightx = 20;
	 */
	/* Tux left */
	/*
	 TaroTux.buildConstraints(constraints, 0, 1, 1, 2, weightx, 0);
	 JLabel tuxLeftLabel = new JLabel("");
	 gridBag.setConstraints(tuxLeftLabel, constraints);
	 gridPanel.add(tuxLeftLabel);
	 */
	/* Tux right */
	/*
	 TaroTux.buildConstraints(constraints, 7, 1, 1, 2, weightx, 0);
	 JLabel tuxRightLabel = new JLabel("");
	 gridBag.setConstraints(tuxRightLabel, constraints);
	 gridPanel.add(tuxRightLabel);
	 */
	/* Cards */
	/*
	 cardBackIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/cards/78.gif"));
	 cardsLabels = new JLabel[4];
	 for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 cardsLabels[i] = new JLabel(cardBackIcon);
	 
	 constraints.anchor = GridBagConstraints.EAST;
	 weightx = 12;
	 */
	/* North card */
	/*
	 TaroTux.buildConstraints(constraints, 3, 1, 1, 2, weightx, 0);
	 gridBag.setConstraints(cardsLabels[TaroTux.NORTH], constraints);
	 */
	/* West card */
	/*
	 TaroTux.buildConstraints(constraints, 1, 3, 1, 2, weightx, 0);
	 gridBag.setConstraints(cardsLabels[TaroTux.WEST], constraints);
	 */
	/* East card */
	/*
	 TaroTux.buildConstraints(constraints, 5, 3, 1, 2, weightx, 0);
	 gridBag.setConstraints(cardsLabels[TaroTux.EAST], constraints);
	 */
	/* South card */
	/*
	 TaroTux.buildConstraints(constraints, 3, 5, 1, 2, 0, 0);
	 gridBag.setConstraints(cardsLabels[TaroTux.SOUTH], constraints);
	 
	 for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 gridPanel.add(cardsLabels[i]);
	 */
	/* Bubbles */
	/*
	 bubblesLabels = new BubbleLabel[4];
	 for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 bubblesLabels[i] = new BubbleLabel();
	 
	 constraints.fill = GridBagConstraints.NONE;
	 constraints.anchor = GridBagConstraints.WEST;
	 */
	/* North bubble */
	/*
	 TaroTux.buildConstraints(constraints, 5, 1, 1, 1, 0, 0);
	 gridBag.setConstraints(bubblesLabels[TaroTux.NORTH], constraints);
	 */
	/* West bubble */
	/*
	 TaroTux.buildConstraints(constraints, 3, 3, 1, 1, 0, 0);
	 gridBag.setConstraints(bubblesLabels[TaroTux.WEST], constraints);
	 */
	/* East bubble */
	/*
	 TaroTux.buildConstraints(constraints, 7, 3, 1, 1, 0, 0);
	 gridBag.setConstraints(bubblesLabels[TaroTux.EAST], constraints);
	 */
	/* South bubble */
	/*
	 TaroTux.buildConstraints(constraints, 5, 5, 1, 1, 0, 0);
	 gridBag.setConstraints(bubblesLabels[TaroTux.SOUTH], constraints);
	 
	 for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 gridPanel.add(bubblesLabels[i]);
	 
	 hideBubbles();
	 
	 // Arrow
	  constraints.fill = GridBagConstraints.BOTH;
	  constraints.anchor = GridBagConstraints.CENTER;
	  
	  Icon arrowIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/arrows/south.gif"));
	  arrowLabel = new JLabel(arrowIcon);
	  TaroTux.buildConstraints(constraints, 4, 3, 1, 2, 0, 0);
	  gridBag.setConstraints(arrowLabel, constraints);
	  gridPanel.add(arrowLabel);
	  */
	/* Scores */
	
	/* Players scores */
	/*
	 GridBagLayout playersScoresBag = new GridBagLayout();
	 playersScores = new JPanel(playersScoresBag);
	 playersScores.setOpaque(false);
	 playersScores.setBorder(BorderFactory.createRaisedBevelBorder());
	 namesScoresLabels = new JLabel[4];
	 pointsScoresLabels = new JLabel[4];
	 for(i=TaroTux.SOUTH; i<=TaroTux.WEST ; i++)
	 {
	 // Names
	  namesScoresLabels[i] = new JLabel();
	  if(i == TaroTux.SOUTH)
	  TaroTux.buildConstraints(constraints, 0, i, 1, 1, 65, 25);
	  else
	  TaroTux.buildConstraints(constraints, 0, i, 1, 1, 0, 25);
	  playersScoresBag.setConstraints(namesScoresLabels[i], constraints);
	  playersScores.add(namesScoresLabels[i]);
	  // Scores
	   pointsScoresLabels[i] = new JLabel();
	   pointsScoresLabels[i].setHorizontalAlignment(JLabel.CENTER);
	   if(i == TaroTux.SOUTH)
	   TaroTux.buildConstraints(constraints, 1, i, 1, 1, 35, 0);
	   else
	   TaroTux.buildConstraints(constraints, 1, i, 1, 1, 0, 0);
	   playersScoresBag.setConstraints(pointsScoresLabels[i], constraints);
	   playersScores.add(pointsScoresLabels[i]);
	   }
	   
	   TaroTux.buildConstraints(constraints, 7, 5, 1, 2, 0, 0);
	   gridBag.setConstraints(playersScores, constraints);
	   gridPanel.add(playersScores);
	   */
	/* Empty line */
	/*
	 TaroTux.buildConstraints(constraints, 0, 7, 8, 1, 0, 1);
	 JButton empty = new JButton("  ");
	 empty.setOpaque(false);
	 empty.setBorder(null);
	 gridBag.setConstraints(empty, constraints);
	 gridPanel.add(empty);
	 
	 gridPanel.setSize(mainFrame.getDimension());
	 imagePanel.add(gridPanel, BorderLayout.CENTER);
	 }
	 */
	
	/**
	 * Undisplays hand
	 **/
	/*
	 public void undisplayHand()
	 {
	 gridPanel.remove(handPane);
	 }
	 */
	
	public void setBid(String name, int bid)
	{
		int index = -1;
		
		for(int i = 0; i < players.length; i++)
		{
			if(players[i].getName().compareTo(name) == 0)
			{
				index = i;
				break;
			}
		}
		
		/* Choice */
		if(bid > taker.getScore().getContract())
		{
			taker = players[index];
			taker.getScore().setContract(bid);
		} else
		{
			bid = TaroTux.PASS;
			players[index].getScore().setContract(bid);
		}
		
		displayBid(players[index].getOrientation(), bid);
	}
	
	
	/**
	 * Displays cards'takerMsg backs
	 **/
	/*
	 public void displayCardsBacks()
	 {
	 for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 displayCard(cardBackIcon, i);
	 }
	 */
	
	
	/**
	 * Displays Taker and Defence scores
	 **/
	/*
	 public void displayTakerDefenceScores()
	 {
	 */
	/* Attack/Defense scores */
	/*
	 GridBagLayout tdScoresBag = new GridBagLayout();
	 tdScores = new JPanel(tdScoresBag);
	 tdScores.setOpaque(false);
	 tdScores.setBorder(BorderFactory.createRaisedBevelBorder());
	 
	 // Trick
	  JLabel trickLabel = new JLabel(TaroTux.getMessage("Game.trick"));
	  trickLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.BOLD, 12));
	  trickLabel.setHorizontalAlignment(JLabel.CENTER);
	  TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 60, 50);
	  tdScoresBag.setConstraints(trickLabel, constraints);
	  tdScores.add(trickLabel);
	  // Trick number
	   trickNumberLabel = new JLabel("1");
	   trickNumberLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.PLAIN, 12));
	   TaroTux.buildConstraints(constraints, 1, 0, 1, 1, 40, 0);
	   tdScoresBag.setConstraints(trickNumberLabel, constraints);
	   tdScores.add(trickNumberLabel);
	   
	   // Taker
	    JLabel takerScoreLabel = new JLabel(TaroTux.getMessage("Game.taker"));
	    takerScoreLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.BOLD, 12));
	    takerScoreLabel.setForeground(Color.red);
	    takerScoreLabel.setHorizontalAlignment(JLabel.CENTER);
	    TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 60, 50);
	    tdScoresBag.setConstraints(takerScoreLabel, constraints);
	    tdScores.add(takerScoreLabel);
	    // Defence
	     JLabel defenceScoreLabel = new JLabel(TaroTux.getMessage("Game.defence"));
	     defenceScoreLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.BOLD, 12));
	     defenceScoreLabel.setHorizontalAlignment(JLabel.CENTER);
	     defenceScoreLabel.setForeground(Color.blue);
	     TaroTux.buildConstraints(constraints, 0, 2, 1, 1, 0, 50);
	     tdScoresBag.setConstraints(defenceScoreLabel, constraints);
	     tdScores.add(defenceScoreLabel);
	     // Taker points
	      takerPointsLabel = new JLabel("0.0");
	      takerPointsLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.PLAIN, 12));
	      TaroTux.buildConstraints(constraints, 1, 1, 1, 1, 40, 0);
	      tdScoresBag.setConstraints(takerPointsLabel, constraints);
	      tdScores.add(takerPointsLabel);
	      // Defence points
	       defencePoints = (float)0;
	       defencePointsLabel = new JLabel("0.0");
	       defencePointsLabel.setFont(new Font(TaroTux.getTaroTuxFont(), Font.PLAIN, 12));
	       TaroTux.buildConstraints(constraints, 1, 2, 1, 1, 0, 0);
	       tdScoresBag.setConstraints(defencePointsLabel, constraints);
	       tdScores.add(defencePointsLabel);
	       
	       TaroTux.buildConstraints(constraints, 0, 5, 1, 2, 0, 0);
	       gridBag.setConstraints(tdScores, constraints);
	       gridPanel.add(tdScores);
	       
	       tdScores.revalidate();
	       tdScores.repaint();
	       }
	       */
	
	/**
	 * Displays score frame at the end of the 18 tricks
	 * @return points gained by taker
	 **/
	public void displayScoreFrame(int takerContract, String takerName, int takerBoutsCount, int takerPointsNeeded, float takerPoints, boolean won, int gain, int petitLast, int poignee, int chelem, String scoreMsg, int points)
	{
		String pointsMsg = " " + TaroTux.getMessage("Game.points");
		
		// Contract selected
		contractsButtons[takerContract - 1].setSelected(true);
		
		// Taker
		TaroTux.buildConstraints(constraints, 1, 0, 1, 1, 0, 0);
		takerLabel = new JLabel(takerName);
		scoreBag.setConstraints(takerLabel, constraints);
		scorePanel.add(takerLabel);
		
		// Bouts count
		TaroTux.buildConstraints(constraints, 1, 1, 1, 1, 0, 0);
		boutsCountLabel = new JLabel(new Integer(takerBoutsCount).toString());
		scoreBag.setConstraints(boutsCountLabel, constraints);
		scorePanel.add(boutsCountLabel);
		
		// Contract
		TaroTux.buildConstraints(constraints, 1, 2, 1, 1, 0, 0);
		contractLabel = new JLabel(new Integer(takerPointsNeeded).toString() + pointsMsg);
		scoreBag.setConstraints(contractLabel, constraints);
		scorePanel.add(contractLabel);
		
		// Points realized
		TaroTux.buildConstraints(constraints, 1, 3, 1, 1, 0, 0);
		pointsRealizedLabel = new JLabel(new Float(takerPoints).toString() + pointsMsg);
		scoreBag.setConstraints(pointsRealizedLabel, constraints);
		scorePanel.add(pointsRealizedLabel);
		
		// Gain
		TaroTux.buildConstraints(constraints, 1, 4, 1, 1, 0, 0);
		if(won)
			gainLabel = new JLabel(new Integer(gain).toString() + pointsMsg);
		else
			gainLabel = new JLabel(new Integer(-gain).toString() + pointsMsg);
		scoreBag.setConstraints(gainLabel, constraints);
		scorePanel.add(gainLabel);
		
		// Petit last
		TaroTux.buildConstraints(constraints, 1, 5, 1, 1, 0, 0);
		petitLastLabel = new JLabel(new Integer(petitLast).toString() + pointsMsg);
		scoreBag.setConstraints(petitLastLabel, constraints);
		scorePanel.add(petitLastLabel);
		
		// Poignee
		TaroTux.buildConstraints(constraints, 1, 6, 1, 1, 0, 0);
		poigneeLabel = new JLabel(new Integer(poignee).toString() + pointsMsg);
		scoreBag.setConstraints(poigneeLabel, constraints);
		scorePanel.add(poigneeLabel);
		
		// Chelem
		TaroTux.buildConstraints(constraints, 1, 7, 1, 1, 0, 0);
		chelemLabel = new JLabel(new Integer(chelem).toString() + pointsMsg);
		scoreBag.setConstraints(chelemLabel, constraints);
		scorePanel.add(chelemLabel);
		
		// Score
		TaroTux.buildConstraints(constraints, 1, 8, 3, 1, 0, 14);
		scoreLabel = new JLabel(scoreMsg + pointsMsg);
		scoreBag.setConstraints(scoreLabel, constraints);
		scorePanel.add(scoreLabel);
		
		// Result
		TaroTux.buildConstraints(constraints, 1, 9, 2, 1, 0, 12);
		String msg;
		Color msgColor;
		
		if(won)
		{
			msg = TaroTux.getMessage("Game.gameWon");
			msgColor = Color.red;
		}
		else
		{
			msg = TaroTux.getMessage("Game.gameLost");
			msgColor = Color.blue;
		}
		
		//for(int i=0 ; i<4 ; i++)
		if(players[myIndex].isHuman())
		{
			if(((won && players[myIndex].isAttacker()) || (!won && !players[myIndex].isAttacker())))
				resultLabel = new JLabel(msg + "  :-)");
			else
				resultLabel = new JLabel(msg + "  :-(");
		}
		
		resultLabel.setForeground(msgColor);
		
		resultLabel.setHorizontalAlignment(JLabel.CENTER);
		scoreBag.setConstraints(resultLabel, constraints);
		scorePanel.add(resultLabel);
		
		int weighty = 4;
		
		// Taker score
		// Label
		TaroTux.buildConstraints(constraints, 0, 11, 1, 1, 30, 0);
		takerScoreLabel = new JLabel(takerName + " : ");
		takerScoreLabel.setForeground(Color.red);
		takerScoreLabel.setHorizontalAlignment(JLabel.RIGHT);
		scoreBag.setConstraints(takerScoreLabel, constraints);
		scorePanel.add(takerScoreLabel);
		
		// Score
		TaroTux.buildConstraints(constraints, 1, 11, 1, 1, 30, 0);
		String takerPointsMsg = "( 3 * " + new Integer(points).toString() + " ) = ";
		if(won)
			takerPointsMsg += "+ ";
		takerScorePointsLabel = new JLabel(takerPointsMsg + new Integer(3*points).toString() + pointsMsg);
		scoreBag.setConstraints(takerScorePointsLabel, constraints);
		scorePanel.add(takerScorePointsLabel);
		
		// Defenders score
		int defender = 0;
		for(int i=0 ; i<4 ; i++)
		{
			if(! players[i].isAttacker())
			{
				// Label
				if(defender == 0)
					TaroTux.buildConstraints(constraints, 2, (10+defender), 1, 1, 15, weighty);
				else
					TaroTux.buildConstraints(constraints, 2, (10+defender), 1, 1, 0, weighty);
				defendersLabels[defender] = new JLabel(players[i].getName() + " : ");
				defendersLabels[defender].setForeground(Color.blue);
				defendersLabels[defender].setHorizontalAlignment(JLabel.RIGHT);
				scoreBag.setConstraints(defendersLabels[defender], constraints);
				scorePanel.add(defendersLabels[defender]);
				// Score
				if(defender == 0)
					TaroTux.buildConstraints(constraints, 3, (10+defender), 1, 1, 25, 0);
				else
					TaroTux.buildConstraints(constraints, 3, (10+defender), 1, 1, 0, 0);
				if(won)
					defendersPointsLabels[defender] = new JLabel(" - " + new Integer(points).toString() + pointsMsg);
				else
					defendersPointsLabels[defender] = new JLabel(" + " + new Integer(- points).toString() + pointsMsg);
				scoreBag.setConstraints(defendersPointsLabels[defender], constraints);
				scorePanel.add(defendersPointsLabels[defender]);
				
				defender++;
			}
		}
		
		//System.out.println("display !");
		
		/* Display */
		scoreFrame.pack();
		int scoreFrameWidth = new Float(0.68 * mainFrame.getDimension().width).intValue();
		int scoreFrameHeight = new Float(0.85 * mainFrame.getDimension().height).intValue();
		scoreFrame.setSize(scoreFrameWidth,scoreFrameHeight);
		scoreFrame.setModal(true);
		scoreFrame.setVisible(true);
		scoreFrame.toBack();    
	}
	
	
	public void displayScores(String[] names, int[] points)
	{
		int startIndex = -1;
		
		for(int i = 0; i < players.length; i++)
		{
			if(players[i].getName().compareTo(names[0]) == 0)
			{
				startIndex = i;
				break;
			}
		}
		
		for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
		{
			//pointsScoresLabels[players[i].getOrientation()].setText(new Integer(players[i].getPoints()).toString());
			//System.out.println("startIndex = " + startIndex + ", startIndex % 4 = "+ (startIndex % 4) + ", i = " + i);
			int tmp = startIndex % 4;
			pointsScoresLabels[players[tmp].getOrientation()].setText(new Integer(points[i]).toString());
			startIndex++;
		}
		
		
		playersScores.revalidate();
		playersScores.repaint();
	}
	
	
	/**
	 * Displays card played by one player
	 * @param card card played
	 * @param orientation player'takerMsg orientation
	 **/
	/*
	 private void displayCard(Icon image, int orientation)
	 {
	 cardsLabels[orientation].setIcon(image);
	 cardsLabels[orientation].revalidate();
	 cardsLabels[orientation].repaint();
	 }
	 */
	
	public void undisplayCardPlayed(int color, int value)
	{
		Card[] cards = players[myIndex].getHand().getArray();
		Card card = null;
		
		for(int i = 0; i < cards.length; i++)
		{
			if(cards[i].getColor() == color && cards[i].getValue() == value)
			{
				card = cards[i];
				break;
			}
		}
		
		undisplayCardPlayed(card);
	}
	
	public void reorganizePlayers(int turnToPlay)
	{
		for(int i = 0; i < players.length; i++)
		{
			if(players[i].getTurnToPlay() == turnToPlay)
			{
				reorganizePlayers(players[i]);
				break;
			}
		}
	}
	
	
	public void updateTakerDefenceScores(int trickNumber, float takerScore, float defencePoints)
	{
		if(trickNumber != 0)
			trickNumberLabel.setText(new Integer(trickNumber).toString());
		takerPointsLabel.setText(Float.toString(takerScore));
		defencePointsLabel.setText(Float.toString(defencePoints));
	}
	
	
	/**
	 * Undisplays taker and defence scores
	 **/
	/*
	 public void undisplayTakerDefenceScores()
	 {
	 gridPanel.remove(tdScores);
	 }
	 */
	
	/**
	 * Undisplays taker'takerMsg name
	 **/
	/*
	 public void undisplayTaker()
	 {
	 int orientation = taker.getOrientation();
	 namesLabels[orientation].setForeground(Color.blue);
	 namesScoresLabels[orientation].setForeground(Color.blue);
	 namesLabels[orientation].setToolTipText("");
	 namesLabels[orientation].revalidate();
	 namesLabels[orientation].repaint();
	 taker.resetScore();
	 }
	 */
	/*** END OF CLIENT METHODS ***/
	/*******************************************************************/
	
	
	/**
	 * Reorganize players array according to orientations and putting given player at first place (index 0)
	 * @param first player at first position
	 **/
	/*private*/ void reorganizePlayers(Player first)
	{
		if(first.getTurnToPlay() != TaroTux.FIRST)
		{
			String myName = players[myIndex].getName();
			
			int difference = (TaroTux.FIRST - first.getTurnToPlay());
			int i, newTurn;
			Player newArray[] = new Player[4];
			try
			{
				for(i = TaroTux.FIRST; i <= TaroTux.LAST; i++)
				{
					newTurn = (players[i].getTurnToPlay() + difference) % 4;
					if(newTurn < 0)
						newTurn = 4 + newTurn;
					
					//System.out.println("newTurn = " + newTurn);
					
					players[i].setTurnToPlay(newTurn);
					newArray[newTurn] = players[i];
				}
			}
			catch(PropertyVetoException e)
			{
				e.printStackTrace();
			}
			
			players = newArray;
			
			for(int j = 0; j < players.length; j++)
			{
				//System.out.println("players[" + j + "].getName() = " + players[j].getName());
				
				if(players[j].getName().compareTo(myName) == 0)
				{
					myIndex = j;
					//break;
				}
			}			
		}
	}
	
	/**
	 * Makes a pause
	 **/
	/*
	 static void pause()
	 {
	 int stop = (TaroTux.MAX_SPEED - speed) * 5000000;
	 for(int i=0 ; i<stop ; i ++);
	 }
	 */
	
	/************************************** Graphical methods ****************************************/
	
	
	/**
	 * Displays player'takerMsg names
	 **/
	
	public void displayNames()
	{
		int i, weighty = 3;
		String name;
		
		namesLabels = new JLabel[4];
		
		int index = myIndex;
		
		for(int j = 0; j < 4; j++)
		{	    
			//System.out.println("index = " + index);
			
			name = players[index].getName();
			//System.out.println("i = " + i + ", orientation = " + players[i].getOrientation());
			namesLabels[index] = new JLabel(name);
			namesLabels[index].setHorizontalAlignment(JLabel.CENTER);
			namesScoresLabels[index].setText("  " + name);
			pointsScoresLabels[index].setText("0 ");
			
			index++;
			index %= 4;
		}
		
		constraints.anchor = GridBagConstraints.CENTER;
		
		/* North name */
		TaroTux.buildConstraints(constraints, 4, 2, 1, 1, 0, weighty);
		gridBag.setConstraints(namesLabels[TaroTux.NORTH], constraints);
		
		/* West name */
		TaroTux.buildConstraints(constraints, 2, 4, 1, 1, 0, weighty);
		gridBag.setConstraints(namesLabels[TaroTux.WEST], constraints);
		
		/* East name */
		TaroTux.buildConstraints(constraints, 6, 4, 1, 1, 0, 0);
		gridBag.setConstraints(namesLabels[TaroTux.EAST], constraints);
		
		/* South name */
		TaroTux.buildConstraints(constraints, 4, 6, 1, 1, 0, weighty);
		gridBag.setConstraints(namesLabels[TaroTux.SOUTH], constraints);
		
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
		{
			gridPanel.add(namesLabels[i]);
			namesLabels[i].setFont(new Font(TaroTux.getTaroTuxFont(), Font.BOLD, 16));
			namesLabels[i].setForeground(Color.blue);
			namesScoresLabels[i].setFont(new Font(TaroTux.getTaroTuxFont(), Font.BOLD, 12));
			namesScoresLabels[i].setForeground(Color.blue);
			pointsScoresLabels[i].setFont(new Font(TaroTux.getTaroTuxFont(), Font.PLAIN, 11));
		}
		
	}
	
	/**
	 * Displays player'takerMsg avatar
	 **/
	public void displayAvatars()
	{
		int i, weightx = 8, weighty = 17;
		
		avatarsLabels = new JLabel[4];
		
		int index = myIndex;
		
		for(int j = 0; j < 4; j++)
		{	    
			//System.out.println("index = " + index);
			
			avatarsLabels[index] = players[index].getAvatar();
			
			index++;
			index %= 4;
		}
		
		
		constraints.anchor = GridBagConstraints.CENTER;
		
		/* North avatar */
		TaroTux.buildConstraints(constraints, 4, 1, 1, 1, weightx, weighty);
		gridBag.setConstraints(avatarsLabels[TaroTux.NORTH], constraints);
		
		/* West avatar */
		TaroTux.buildConstraints(constraints, 2, 3, 1, 1, weightx, weighty);
		gridBag.setConstraints(avatarsLabels[TaroTux.WEST], constraints);
		
		/* East avatar */
		TaroTux.buildConstraints(constraints, 6, 3, 1, 1, weightx, 0);
		gridBag.setConstraints(avatarsLabels[TaroTux.EAST], constraints);
		
		/* South avatar */
		TaroTux.buildConstraints(constraints, 4, 5, 1, 1, 0, weighty);
		gridBag.setConstraints(avatarsLabels[TaroTux.SOUTH], constraints);
		
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
			gridPanel.add(avatarsLabels[i]);
		
	}
	
	/**
	 * Displays taker'takerMsg name
	 **/
	/*
	 public void displayTaker()
	 {
	 int orientation = taker.getOrientation();
	 namesLabels[orientation].setForeground(Color.red);
	 namesScoresLabels[orientation].setForeground(Color.red);
	 namesLabels[orientation].setToolTipText(bidsNames[taker.getScore().getContract()]);
	 namesLabels[orientation].revalidate();
	 namesLabels[orientation].repaint();
	 }
	 */
	
	/**
	 * Hides all speak bubbles
	 **/
	/*
	 public void hideBubbles()
	 {
	 for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	 {
	 bubblesLabels[i].setVisible(false);
	 bubblesLabels[i].revalidate();
	 bubblesLabels[i].repaint();
	 }
	 }
	 */
	
	/**
	 * Displays a player'takerMsg bid
	 * @param orientation player'takerMsg orientation
	 * @param bid bid chosen
	 **/
	/*
	 public void displayBid(int orientation, int bid)
	 {
	 bubblesLabels[orientation].setText(bidsNames[bid]);
	 bubblesLabels[orientation].setVisible(true);
	 bubblesLabels[orientation].revalidate();
	 bubblesLabels[orientation].repaint();
	 pause();
	 }
	 */
	
	/**
	 * Initializes chien frame
	 **/
	/*
	 public void initializeChienFrame()
	 {
	 */
	/* Message */
	/*
	 String takerMsg = TaroTux.getMessage("Game.chienTitle");
	 
	 chienCardWidth = 40;
	 chienFrameWidth = 79 + 5 * chienCardWidth + 10;
	 chienFrameHeight = 246;
	 */
	/* Frame initialization */
	/*
	 int x = new Double(0.35*mainFrame.getDimension().getWidth()).intValue();
	 int y = new Double(0.29*mainFrame.getDimension().getHeight()).intValue();
	 chienFrame = new TaroTuxInternalFrame(takerMsg, x, y);
	 chienContainer = chienFrame.getContentPane();
	 chienBag = new GridBagLayout();
	 chienPanel = new JPanel(chienBag);
	 chienPanel.setBackground(TaroTux.newBlue);
	 chienPane = new JLayeredPane();
	 TaroTux.buildConstraints(constraints, 3, 3, 3, 3, 0, 0);
	 gridBag.setConstraints(chienFrame, constraints);
	 gridPanel.add(chienFrame);
	 */
	/* OK button */
	/*
	 TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	 TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 15);
	 chienBag.setConstraints(okButton, constraints);
	 chienPanel.add(okButton);
	 
	 okButton.addActionListener(new ActionListener()
	 { public void actionPerformed(ActionEvent actionevent)
	 { undisplayChienFrame(); }
	 });
	 }
	 */
	
	/**
	 * Undisplays chien frame
	 **/
	public void undisplayChienFrame()
	{
		chienContainer.remove(chienPanel);
		chienPanel.remove(chienPane);
		System.gc();
		chienFrame.setModal(false);
		chienFrame.setVisible(false);
		chienFrame.revalidate();
		chienFrame.repaint();
	}
	
	/**
	 * Initializes ecart frame
	 **/
	/*
	 public void initializeEcartFrame()
	 {
	 */
	/* Message */
	/*
	 String title = TaroTux.getMessage("Game.ecartTitle");
	 */
	/* Frame initialization */
	/*
	 int x = new Double(0.35*mainFrame.getDimension().getWidth()).intValue();
	 int y = new Double(0.29*mainFrame.getDimension().getHeight()).intValue();
	 ecartFrame = new TaroTuxInternalFrame(title, x, y);
	 ecartContainer = ecartFrame.getContentPane();
	 ecartBag = new GridBagLayout();
	 ecartPanel = new JPanel(ecartBag);
	 ecartPanel.setBackground(TaroTux.newBlue);
	 ecartPane = new JLayeredPane();
	 TaroTux.buildConstraints(constraints, 3, 3, 3, 3, 0, 0);
	 gridBag.setConstraints(ecartFrame, constraints);
	 gridPanel.add(ecartFrame);
	 */
	/* OK button */
	/*
	 okEcartButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	 TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 15);
	 ecartBag.setConstraints(okEcartButton, constraints);
	 ecartPanel.add(okEcartButton);
	 
	 okEcartButton.addKeyListener(new KeyAdapter() {
	 public void keyTyped(KeyEvent e)
	 {
	 System.out.println(e.getKeyChar() + "tape");
	 if(e.getKeyChar() == '\n')
	 undisplayEcartFrame();
	 }
	 });
	 okEcartButton.addActionListener(new ActionListener()
	 { public void actionPerformed(ActionEvent actionevent)
	 {
	 undisplayEcartFrame();
	 }
	 });
	 okEcartButton.setEnabled(false);
	 okEcartButton.setToolTipText(TaroTux.getMessage("Game.incompletedEcart"));
	 */
	/* ecart cards */
	/*
	 ecartCards = new JLabel[6];
	 
	 TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 100, 85);
	 ecartBag.setConstraints(ecartPane, constraints);
	 ecartPanel.add(ecartPane);
	 ecartContainer.add(ecartPanel);
	 }
	 */
	/**
	 * Undisplays ecart frame
	 **/
	/*
	 private void undisplayEcartFrame()
	 {
	 for(int i=0 ; i<6 ; i++)
	 ecartPane.remove(ecartCards[i]);
	 System.gc();
	 endEcart = true;
	 okEcartButton.setEnabled(false);
	 okEcartButton.setToolTipText(TaroTux.getMessage("Game.incompletedEcart"));
	 ecartFrame.setVisible(false);
	 ecartFrame.revalidate();
	 ecartFrame.repaint();
	 }
	 */
	/**
	 * Initializes bids frame
	 **/
	/*
	 public void initializeBidsFrame()
	 {
	 int bid;
	 */
	/* Messages */
	/*
	 String bidsTitle = TaroTux.getMessage("Game.bidsTitle");
	 String[] bidsMnemonics = {
	 TaroTux.getMessage("Game.passMnemonic"),
	 TaroTux.getMessage("Game.smallMnemonic"),
	 TaroTux.getMessage("Game.guardMnemonic"),
	 TaroTux.getMessage("Game.guardWithoutMnemonic"),
	 TaroTux.getMessage("Game.guardAgainstMnemonic") };
	 String[] bidsTips = {
	 TaroTux.getMessage("Game.passTip"),
	 TaroTux.getMessage("Game.smallTip"),
	 TaroTux.getMessage("Game.guardTip"),
	 TaroTux.getMessage("Game.guardWithoutTip"),
	 TaroTux.getMessage("Game.guardAgainstTip") };
	 */
	/* Bids menu */
	/*
	 bidsFrame = new TaroTuxInternalFrame(bidsTitle, 0, new Double(0.5 * mainFrame.getDimension().getHeight()).intValue());
	 bidsContainer = bidsFrame.getContentPane();
	 bidsBag = new GridBagLayout();
	 JPanel bidsPanel = new JPanel(bidsBag);
	 bidsPanel.setOpaque(false);
	 
	 bidsGroup = new ButtonGroup();
	 
	 bidsButtons = new JRadioButton[5];
	 for(bid = TaroTux.PASS; bid <= TaroTux.GUARD_AGAINST; bid++)
	 {
	 if(bid == TaroTux.PASS)
	 bidsButtons[bid] = new JRadioButton(bidsNames[bid] + "          ", true);
	 else
	 bidsButtons[bid] = new JRadioButton(bidsNames[bid], true);
	 bidsButtons[bid].setMnemonic(bidsMnemonics[bid].charAt(0));
	 bidsButtons[bid].setToolTipText(bidsTips[bid]);
	 
	 bidsGroup.add(bidsButtons[bid]);
	 }
	 */
	/* Pass */
	/*
	 TaroTux.buildConstraints(constraints, 0, 0, 2, 1, 0, 35);
	 bidsBag.setConstraints(bidsButtons[0], constraints);
	 */
	/* Small */
	/*
	 TaroTux.buildConstraints(constraints, 2, 0, 2, 1, 0, 0);
	 bidsBag.setConstraints(bidsButtons[1], constraints);
	 */
	/* Guard */
	/*
	 TaroTux.buildConstraints(constraints, 4, 0, 2, 1, 0, 0);
	 bidsBag.setConstraints(bidsButtons[2], constraints);
	 */
	/* Guard without chien */
	/*
	 TaroTux.buildConstraints(constraints, 0, 1, 3, 1, 0, 35);
	 bidsBag.setConstraints(bidsButtons[3], constraints);
	 */
	/* Guard against chien */
	/*
	 TaroTux.buildConstraints(constraints, 3, 1, 3, 1, 0, 0);
	 bidsBag.setConstraints(bidsButtons[4], constraints);
	 
	 for(bid = TaroTux.PASS; bid <= TaroTux.GUARD_AGAINST; bid++)
	 {
	 bidsPanel.add(bidsButtons[bid]);
	 bidsButtons[bid].setBackground(TaroTux.newBlue);
	 bidsButtons[bid].setForeground(TaroTux.newViolet);
	 }
	 */
	/* OK */
	/*
	 TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	 TaroTux.buildConstraints(constraints, 2, 2, 2, 1, 0, 30);
	 bidsBag.setConstraints(okButton, constraints);
	 bidsPanel.add(okButton);
	 */
	/* Action listener */
	/*
	 okButton.addActionListener(new ActionListener() {
	 public void actionPerformed(ActionEvent actionevent)
	 {
	 undisplayBidsFrame();
	 }
	 });
	 
	 bidsContainer.add(bidsPanel);
	 
	 TaroTux.buildConstraints(constraints, 0, 5, 3, 2, 0, 0);
	 gridBag.setConstraints(bidsFrame, constraints);
	 gridPanel.add(bidsFrame);
	 }
	 */
	
	/**
	 * Sets bid selected by a keyboard action
	 * @param key key typed
	 **/
	/*
	 private void setBidSelected(char key)
	 {
	 char mnemonic;
	 for(int i = TaroTux.PASS; i <= TaroTux.GUARD_AGAINST; i++)
	 {
	 mnemonic = Character.toLowerCase((char)bidsButtons[i].getMnemonic());
	 if(mnemonic == key)
	 bidSelected = i;
	 }
	 undisplayBidsFrame();
	 }
	 */
	/**
	 * Undisplays bids frame after player has chosen his bid
	 **/
	/*
	 private void undisplayBidsFrame()
	 {
	 for(int i = TaroTux.PASS; i <= TaroTux.GUARD_AGAINST; i++)
	 {
	 bidsButtons[i].setEnabled(true);
	 if((bidSelected == TaroTux.PASS) && (bidsButtons[i].isSelected()))
	 bidSelected = i;
	 }
	 bidsFrame.setModal(false);
	 bidsFrame.setVisible(false);
	 bidsFrame.revalidate();
	 bidsFrame.repaint();
	 }
	 */
	
	/**
	 * Initializes score frame
	 **/
	/*
	 public void initializeScoreFrame()
	 {
	 // Messages
	  String contractsNames[] = { small, guard, guardWithout, guardAgainst };
	  String path = "/tarotux/tux/images/buttons/" + TaroTux.getMessage("TaroTux.menuDirectory") +"/";
	  // Frame initialization
	   int x = new Double(0.15*mainFrame.getDimension().getWidth()).intValue();
	   int y = new Double(0.08*mainFrame.getDimension().getHeight()).intValue();
	   scoreFrame = new TaroTuxInternalFrame(TaroTux.getMessage("Game.scoreTitle"), x, y);
	   // Graphical elements
	    scoreContainer = scoreFrame.getContentPane();
	    scoreBag = new GridBagLayout();
	    scorePanel = new JPanel(scoreBag);
	    scorePanel.setOpaque(false);
	    
	    // Contracts coefficients
	     contractsGroup = new ButtonGroup();
	     contractsButtons = new JRadioButton[4];
	     for(int i = 0; i <= 3; i++)
	     {
	     contractsButtons[i] = new JRadioButton(contractsNames[i] + " (" + TaroTux.getCoefficient(i + 1) + ")");
	     contractsButtons[i].setEnabled(false);
	     contractsButtons[i].setBackground(TaroTux.newBlue);
	     TaroTux.buildConstraints(constraints, 3, i, 2, 1, 0, 0);
	     scoreBag.setConstraints(contractsButtons[i], constraints);
	     scorePanel.add(contractsButtons[i]);
	     contractsGroup.add(contractsButtons[i]);
	     }
	     
	     // Ecart
	      TaroTux.buildConstraints(constraints, 2, 3, 2, 1, 0, 0);
	      JLabel ecartLabel = new JLabel(TaroTux.getMessage("Game.ecart") + " : ");
	      ecartLabel.setForeground(TaroTux.newViolet);
	      scoreBag.setConstraints(ecartLabel, constraints);
	      scorePanel.add(ecartLabel);
	      
	      int weighty = 8;
	      
	      // Taker
	       TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 0, weighty);
	       JLabel takerLabel = new JLabel(TaroTux.getMessage("Game.taker") + " : ");
	       takerLabel.setForeground(TaroTux.newViolet);
	       takerLabel.setHorizontalAlignment(JLabel.RIGHT);
	       scoreBag.setConstraints(takerLabel, constraints);
	       scorePanel.add(takerLabel);
	       // Bouts count
	        TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, weighty);
	        JLabel boutsCountLabel = new JLabel(TaroTux.getMessage("Game.boutsCount") + " : ");
	        boutsCountLabel.setForeground(TaroTux.newViolet);
	        boutsCountLabel.setHorizontalAlignment(JLabel.RIGHT);
	        scoreBag.setConstraints(boutsCountLabel, constraints);
	        scorePanel.add(boutsCountLabel);
	        // Contract
	         TaroTux.buildConstraints(constraints, 0, 2, 1, 1, 0, weighty);
	         JLabel contractLabel = new JLabel(TaroTux.getMessage("Game.contract") + " : ");
	         contractLabel.setForeground(TaroTux.newViolet);
	         contractLabel.setHorizontalAlignment(JLabel.RIGHT);
	         scoreBag.setConstraints(contractLabel, constraints);
	         scorePanel.add(contractLabel);
	         // Points realized
	          TaroTux.buildConstraints(constraints, 0, 3, 1, 1, 0, weighty);
	          JLabel pointsRealizedLabel = new JLabel(TaroTux.getMessage("Game.pointsRealized") + " : ");
	          pointsRealizedLabel.setForeground(TaroTux.newViolet);
	          pointsRealizedLabel.setHorizontalAlignment(JLabel.RIGHT);
	          scoreBag.setConstraints(pointsRealizedLabel, constraints);
	          scorePanel.add(pointsRealizedLabel);
	          // Gain
	           TaroTux.buildConstraints(constraints, 0, 4, 1, 1, 0, weighty);
	           JLabel gainLabel = new JLabel(TaroTux.getMessage("Game.gain") + " : ");
	           gainLabel.setForeground(TaroTux.newViolet);
	           gainLabel.setHorizontalAlignment(JLabel.RIGHT);
	           scoreBag.setConstraints(gainLabel, constraints);
	           scorePanel.add(gainLabel);
	           // Petit last
	            TaroTux.buildConstraints(constraints, 0, 5, 1, 1, 0, weighty);
	            JLabel petitLastLabel = new JLabel(TaroTux.getMessage("Game.petitLast") + " : ");
	            petitLastLabel.setForeground(TaroTux.newViolet);
	            petitLastLabel.setHorizontalAlignment(JLabel.RIGHT);
	            scoreBag.setConstraints(petitLastLabel, constraints);
	            scorePanel.add(petitLastLabel);
	            // Poignee
	             TaroTux.buildConstraints(constraints, 0, 6, 1, 1, 0, weighty);
	             JLabel poigneeLabel = new JLabel(TaroTux.getMessage("Game.poignee") + " : ");
	             poigneeLabel.setForeground(TaroTux.newViolet);
	             poigneeLabel.setHorizontalAlignment(JLabel.RIGHT);
	             scoreBag.setConstraints(poigneeLabel, constraints);
	             scorePanel.add(poigneeLabel);
	             // Chelem
	              TaroTux.buildConstraints(constraints, 0, 7, 1, 1, 0, weighty);
	              JLabel chelemLabel = new JLabel(TaroTux.getMessage("Game.chelem") + " : ");
	              chelemLabel.setForeground(TaroTux.newViolet);
	              chelemLabel.setHorizontalAlignment(JLabel.RIGHT);
	              scoreBag.setConstraints(chelemLabel, constraints);
	              scorePanel.add(chelemLabel);
	              
	              constraints.anchor = GridBagConstraints.CENTER;
	              
	              // Score
	               TaroTux.buildConstraints(constraints, 0, 8, 1, 1, 0, 10);
	               JLabel scoreLabel = new JLabel(TaroTux.getMessage("Game.score") + " : ");
	               scoreLabel.setForeground(TaroTux.newViolet);
	               scoreLabel.setHorizontalAlignment(JLabel.RIGHT);
	               scoreBag.setConstraints(scoreLabel, constraints);
	               scorePanel.add(scoreLabel);
	               
	               // Buttons
	                JPanel scoreMenuPanel = new JPanel(new GridLayout(1,3,0,10));
	                scoreMenuPanel.setOpaque(false);
	                
	                // Menu button
	                 Icon menuIcon = new ImageIcon(getClass().getResource(path + "menuMiddleButton.gif"));
	                 Icon menuPressedIcon = new ImageIcon(getClass().getResource(path + "menuMiddleButton2.gif"));
	                 TaroTuxButton menuButton = new TaroTuxButton(menuIcon, menuPressedIcon, TaroTux.newBlue);
	                 scoreMenuPanel.add(menuButton);
	                 menuButton.addActionListener(new ActionListener()
	                 {
	                 public void actionPerformed(ActionEvent actionevent)
	                 {
	                 end = true;
	                 undisplayScoreFrame();
	                 }
	                 });
	                 
	                 // Continue button
	                  Icon continueIcon = new ImageIcon(getClass().getResource(path + "continueMiddleButton.gif"));
	                  Icon continuePressedIcon = new ImageIcon(getClass().getResource(path + "continueMiddleButton2.gif"));
	                  TaroTuxButton continueButton = new TaroTuxButton(continueIcon, continuePressedIcon, TaroTux.newBlue);
	                  scoreMenuPanel.add(continueButton);
	                  continueButton.addActionListener(new ActionListener()
	                  {
	                  public void actionPerformed(ActionEvent actionevent)
	                  {
	                  undisplayScoreFrame();
	                  }
	                  });
	                  
	                  // Exit button
	                   Icon exitIcon = new ImageIcon(getClass().getResource(path + "exitMiddleButton.gif"));
	                   Icon exitPressedIcon = new ImageIcon(getClass().getResource(path + "exitMiddleButton2.gif"));
	                   TaroTuxButton exitButton = new TaroTuxButton(exitIcon, exitPressedIcon, TaroTux.newBlue);
	                   scoreMenuPanel.add(exitButton);
	                   exitButton.addActionListener(new ActionListener()
	                   {
	                   public void actionPerformed(ActionEvent actionevent)
	                   {
	                   end = true;
	                   exit = true;
	                   undisplayScoreFrame();
	                   
	                   //FIXME : bad !!
	                    System.exit(1);
	                    }
	                    });
	                    
	                    TaroTux.buildConstraints(constraints, 0, 14, 4, 1, 0, 0);
	                    scoreBag.setConstraints(scoreMenuPanel, constraints);
	                    scorePanel.add(scoreMenuPanel);
	                    
	                    scoreContainer.add(scorePanel);
	                    TaroTux.buildConstraints(constraints, 1, 1, 6, 8, 0, 0);
	                    gridBag.setConstraints(scoreFrame, constraints);
	                    scoreFrame.setSize(mainFrame.getDimension());
	                    imagePanel.add(scoreFrame, BorderLayout.CENTER);
	                    
	                    defendersLabels = new JLabel[3];
	                    defendersPointsLabels = new JLabel[3];
	                    }
	                    */
	
	/**
	 * Undisplays score frame after player have seen it
	 **/
	/*
	 private void undisplayScoreFrame()
	 {
	 contractsButtons[taker.getScore().getContract() - 1].setSelected(false);
	 scorePanel.remove(takerLabel);
	 scorePanel.remove(boutsCountLabel);
	 scorePanel.remove(contractLabel);
	 scorePanel.remove(pointsRealizedLabel);
	 scorePanel.remove(gainLabel);
	 scorePanel.remove(petitLastLabel);
	 scorePanel.remove(poigneeLabel);
	 scorePanel.remove(chelemLabel);
	 scorePanel.remove(scoreLabel);
	 scorePanel.remove(resultLabel);
	 scorePanel.remove(takerScoreLabel);
	 scorePanel.remove(takerScorePointsLabel);
	 for(int i=0 ; i<3 ; i++)
	 {
	 scorePanel.remove(defendersLabels[i]);
	 scorePanel.remove(defendersPointsLabels[i]);
	 }
	 System.gc();
	 scoreFrame.setModal(false);
	 scoreFrame.pack();
	 scoreFrame.setVisible(false);
	 scoreFrame.toBack();
	 scoreFrame.revalidate();
	 scoreFrame.repaint();
	 }
	 */
}
