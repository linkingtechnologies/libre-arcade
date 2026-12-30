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

import java.awt.BorderLayout;
import java.awt.Color;
import java.awt.Container;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GridBagConstraints;
import java.awt.GridBagLayout;
import java.awt.GridLayout;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.KeyAdapter;
import java.awt.event.KeyEvent;
import java.awt.event.MouseAdapter;
import java.awt.event.MouseEvent;
import java.beans.PropertyVetoException;

import javax.swing.BorderFactory;
import javax.swing.ButtonGroup;
import javax.swing.Icon;
import javax.swing.ImageIcon;
import javax.swing.JButton;
import javax.swing.JLabel;
import javax.swing.JLayeredPane;
import javax.swing.JPanel;
import javax.swing.JRadioButton;

import tarotux.TaroTux;
import tarotux.tarot.ai.Informations;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Cards;
import tarotux.tarot.cards.Chien;
import tarotux.tarot.cards.Hand;
import tarotux.tarot.cards.Trick;
import tarotux.tux.graphics.BubbleLabel;
import tarotux.tux.graphics.TaroTuxButton;
import tarotux.tux.graphics.TaroTuxInternalFrame;

public abstract class Game
{
	/* Protected attributes */
	protected static int speed;

    boolean played;

	// Tarot elements

	protected Player players[];
	protected Trick tricks[];
    
	protected Player taker;
    
	protected Chien chien;
	protected Cards cards;
	protected Informations informations;
	protected boolean end, take, firstTurn, exit, bidsTime;

	// Graphical elements
	
	protected TaroTux mainFrame;

	protected JPanel imagePanel;
    protected JPanel gridPanel;

	protected GridBagLayout gridBag;
	protected GridBagConstraints constraints;

	protected JLayeredPane handPane;

    protected Card cardPlayed;

	protected boolean gameStarted;
    
	protected JPanel playersScores;
	protected String[] bidsNames;
    
	protected JLabel arrowLabel;

	// General icons
	protected Icon cardBackIcon;

	protected Icon okIcon;
	protected Icon okPressedIcon;
    
	// Arrays
	protected JLabel namesLabels[];
	protected BubbleLabel bubblesLabels[];
    
	protected JLabel avatarsLabels[];

	protected JLabel cardsLabels[];

	// Players scores

	protected JLabel[] pointsScoresLabels;

    protected JLabel[] namesScoresLabels;

	// Taker/Defence scores
	
	protected JPanel tdScores;
    
    protected JLabel trickNumberLabel;
    
	protected JLabel takerPointsLabel;

	protected JLabel defencePointsLabel;

    protected float defencePoints;

	// Ecart

    	protected TaroTuxButton okEcartButton;
    
	protected int ecartCardsCount;
	protected boolean endEcart;
    protected Chien ecart;

	// Messages
	
	public String pass;
	public String small;
	public String guard;
	public String guardWithout;
	public String guardAgainst;

	// Bids frame
	protected TaroTuxInternalFrame bidsFrame;
	protected Container bidsContainer;
	protected GridBagLayout bidsBag;

	protected JRadioButton bidsButtons[];

    protected ButtonGroup bidsGroup;
	protected int bidSelected;

	// Chien frame
	protected TaroTuxInternalFrame chienFrame;
    
	protected JLayeredPane chienPane;
    
	protected JPanel chienPanel;
    protected Container chienContainer;
    
	protected GridBagLayout chienBag;

    protected int chienFrameWidth;
    
	protected int chienCardWidth;
    
	protected int chienFrameHeight;

	// Ecart frame
	
	protected TaroTuxInternalFrame ecartFrame;

	protected JLayeredPane ecartPane;
    
	protected JPanel ecartPanel;
	protected Container ecartContainer;
	protected GridBagLayout ecartBag;
    
	protected JLabel ecartCards[];

	// Score frame
	
	protected TaroTuxInternalFrame scoreFrame;

    protected Container scoreContainer;
    
	protected GridBagLayout scoreBag;
	protected JPanel scorePanel;

    protected ButtonGroup contractsGroup;

	protected JRadioButton contractsButtons[];
	protected JLabel takerLabel;
	protected JLabel boutsCountLabel;
	protected JLabel contractLabel;
	protected JLabel pointsRealizedLabel;
	protected JLabel gainLabel;
	protected JLabel petitLastLabel;
	protected JLabel poigneeLabel;
	protected JLabel chelemLabel;
    
	protected JLabel scoreLabel;

	protected JLabel resultLabel;
	protected JLabel takerScoreLabel;
	protected JLabel takerScorePointsLabel;
	protected JLabel[] defendersLabels;
	protected JLabel[] defendersPointsLabels;

	protected JLabel handLabels[];


    /**
     * Gets the taker
     * @return taker or null value if there is no taker
     **/
    public Player getTaker()
    {
	for(int i = 0; i < 4; i++)
	    if(players[i].isAttacker())
		return(players[i]);

	return(null);
    }

	/* Get/Set methods */

	/* Trick */

	/**
	 * Gets a trick
	 * @param number trick'takerMsg number
	 * @return a trick
	 **/
	public Trick getTrick(int number)
	{
		return tricks[number];
	}

	/* Player */

	/**
	 * Gets a player
	 * @param orientation player'takerMsg orientation
	 * @return a player
	 **/
	public Player getPlayer(int orientation)
	{
		return players[orientation];
	}

	/* Informations */

	/**
	 * Gets game'takerMsg informations
	 * @return informations
	 **/
	public Informations getInformations()
	{
		return informations;
	}


	/**
	 * Gets card played or ecarted
	 * @return card card played or ecarted
	 **/
	public Card getCardPlayed()
	{
		return(cardPlayed);
	}

	/**
	 * Sets card played and during ecart, manages it
	 **/
	private void setCardPlayed(String cardName)
	{
	    //System.out.println("setCardPlayed(" + cardName + ")");

		Card card=null;
		int i;
		// Search of card clicked
		for(i=0 ; i<78 ; i++)
		{
			card = cards.getCard(i);
			if(card.toString().equals(cardName))
			{
				cardPlayed = card;
				//System.out.println("cardPlayed : " + cardPlayed);
				break;
			}
		}
		if(card.getImage().isEnabled())
		{
		    //System.out.println("enabled");

			// Card clicked during the game
			if(gameStarted)
			{
			    //System.out.println("gameStarted");
				played = true;
			}
			// Card clicked during Ecart
			else
			{
			    //System.out.println("!gameStarted");
			    //System.out.println("bidsTime = " + bidsTime);
			    //System.out.println("ecart = " + ecart);

				// Ecarted card to put again into hand
				if(card.getState() == TaroTux.ECARTED)
				{
					//System.out.println(card.toString()+" a reprendre");
					undisplayEcartedCard(card);
				}
				// Card to put into ecart
				else if(!bidsTime && ecart != null)
				{
					//System.out.println(card.toString()+" a ecarter");
					displayEcartedCard(card);
				}
			}
		}
	}

	/**
	 * Displays an ecarted card in ecart frame
	 * @param card card ecarted
	 **/
	public void displayEcartedCard(Card card)
	{
		try
		{
			card.setState(TaroTux.ECARTED);
			if(ecartCardsCount == 5)
			{
				okEcartButton.setEnabled(true);
				okEcartButton.setToolTipText("");
				taker.getHand().disableCards();
			}
			undisplayCardPlayed(card);

			/*
			ecart.setCard(ecartCardsCount,card);
			ecartCards[ecartCardsCount] = card.getImage();
			if(ecartCardsCount == 0)
				ecartCards[ecartCardsCount].setBounds(4, 10, 79, 123);
			else
				ecartCards[ecartCardsCount].setBounds(4 + chienCardWidth * ecartCardsCount, 10, 79, 123);
			ecartPane.add(ecartCards[ecartCardsCount], ecartCardsCount);
			*/

			for(int i = 0; i < ecartCards.length; i++)
			{
			    if(ecart.getCard(i) == null)
			    {
				ecart.setCard(i, card);
				ecartCards[i] = card.getImage();
				
				if(i == 0)
				    ecartCards[i].setBounds(4, 10, 79, 123);

				else
				    ecartCards[i].setBounds(4 + chienCardWidth * i, 10, 79, 123);

				ecartPane.add(ecartCards[i], i);

				break;
			    }
			}

			ecartCardsCount++;
		}
		catch(PropertyVetoException e)
			{ e.printStackTrace(); }
	}

	/**
	 * Undisplays an ecarted card in ecart frame
	 * @param card card to remove from ecart
	 **/
	public void undisplayEcartedCard(Card card)
	{
		if(ecartCardsCount == 6)
		{
			okEcartButton.setEnabled(false);
			okEcartButton.setToolTipText(TaroTux.getMessage("Game.incompletedEcart"));
			taker.getHand().enableCards();
			taker.getHand().disableUnecartableCards();
		}
		try
		{
		    //ecartCardsCount--;
		    
			//ecartPane.remove(ecartCards[ecartCardsCount]);
			for(int i = 0; i < ecartCards.length; i++)
			{
			    if(ecartCards[i] != null && ecartCards[i] == card.getImage())
			    {
				//System.out.println("remove(" + i + ")");
				ecartPane.remove(ecartCards[i]);
				ecart.setCard(i, null);
				break;
			    }
			}

			ecartCardsCount--;

			//ecart.setCard(ecartCardsCount,null);
			card.setState(TaroTux.IN_HAND);

			//todo 		reafficher carte dans la main;
			displayHand(taker.getHand());
		}
		catch(PropertyVetoException e)
			{ e.printStackTrace(); }
		ecartFrame.revalidate();
		ecartFrame.repaint();
	}

	/**
	 * Undisplays a card played (removes it from hand
	 **/
	public void undisplayCardPlayed(Card card)
	{
		for(int i = 0; i < handPane.getComponentCount(); i++)
			if(handPane.getComponent(i).getName().equals(card.toString()))
				handPane.remove(i);
		handPane.revalidate();
		handPane.repaint();
	}

	/**
	 * Displays hand
	 * @param hand player'takerMsg hand or null
	 **/
	public void displayHand(Hand hand)
	{
		int length = 0;
		int width = 0;
		int fill = 0;
		
		/* Hand cards */
		handPane = new JLayeredPane();
		
		if(hand != null)
		{
			length = hand.getLength();
			width = (mainFrame.getDimension().width - 79) / length;
			if(width > 79)
	    		width = 79;
			fill = (mainFrame.getDimension().width - 79 -((length-1) * width)) / 2;
			handPane.setPreferredSize(new Dimension(length * width + 79, 123));
		}
		else
			handPane.setPreferredSize(new Dimension((int)mainFrame.getDimension().getWidth(),0));

		//JLabel handLabels[] = new JLabel[length];
		handLabels = new JLabel[length];
		int j = 0;

		for(int i = 0; i < length; i++)
		{
		    //handLabels[i] = hand.getCard(i).getImage();

			if(hand.getCard(i).getState() == TaroTux.IN_HAND)
			{
			    handLabels[j] = hand.getCard(i).getImage();

			    //if(handLabels[i].getMouseListeners().length == 0)
			    if(handLabels[j].getMouseListeners().length == 0)
			    {
				//handLabels[i].addMouseListener(new MouseAdapter()
				handLabels[j].addMouseListener(new MouseAdapter()
				{
					public void mouseClicked(MouseEvent e)
					{
						//System.out.println(e.getComponent().getName() + " clicked");
						setCardPlayed(e.getComponent().getName());
					}
				});
			    }
				if(i == 0)
				    //handLabels[i].setBounds(fill, 0, 79, 123);
				    handLabels[j].setBounds(fill, 0, 79, 123);
				else
				    //handLabels[i].setBounds(fill + width * i, 0, 79, 123);
				    handLabels[j].setBounds(fill + width * i, 0, 79, 123);

				//handPane.add(handLabels[i], i);
				handPane.add(handLabels[j], j);

				//handPane.getComponent(i).setName(hand.getCard(i).toString());
				handPane.getComponent(j).setName(hand.getCard(i).toString());

			j++;
			}
			//handPane.getComponent(i).setName(hand.getCard(i).toString());
		}

		TaroTux.buildConstraints(constraints, 0, 8, 8, 1, 0, 24);
		gridBag.setConstraints(handPane, constraints);
		gridPanel.add(handPane);

		handPane.revalidate();
		handPane.repaint();
	}

	/**
	 * Gets boolean endEcart
	 * @return endEcart : a boolean set at true if ecart is made
	 **/
	public boolean getEndEcart()
	{
		return(endEcart);
	}

	/**
	 * Gets ecart made by taker
	 * @return ecart
	 **/
	public Chien getEcart()
	{
		return(ecart);
	}

	/**
	 * Displays bids frame and allow user to choose his bid
	 * @return bid chosen
	 **/
    public int displayBidsFrame()
    {
bidSelected = TaroTux.PASS;
		/* Disable under-bids */
		bidsButtons[0].setSelected(true);
		for(int bid = TaroTux.PASS; bid <= TaroTux.GUARD_AGAINST; bid++)
			if(bid != TaroTux.PASS && bid <= taker.getScore().getContract())
				bidsButtons[bid].setEnabled(false);
		/* Display */
		int bidsFrameWidth = new Double(0.35*mainFrame.getDimension().getWidth()).intValue();
		int bidsFrameHeight = new Double(0.2*mainFrame.getDimension().getHeight()).intValue();
		bidsFrame.setSize(bidsFrameWidth,bidsFrameHeight);
//??? bidsFrame.requestFocus();
		bidsFrame.pack();
		bidsFrame.setModal(true);
		bidsFrame.setVisible(true);
		return(bidSelected);
	}

    public void displayEcartFrame()
    {
	endEcart = false;
	ecart = new Chien();
	ecartCardsCount = 0;

	/* Display */
	ecartFrame.pack();
	int ecartFrameWidth = new Float(0.38 * mainFrame.getDimension().getWidth()).intValue();
	int ecartFrameHeight = new Float(0.38 * mainFrame.getDimension().getHeight()).intValue();
	ecartFrame.setSize(ecartFrameWidth,ecartFrameHeight);
	ecartFrame.setVisible(true);
	ecartFrame.revalidate();
	ecartFrame.repaint();
    }

    public boolean getPlayed()
    {
	return(played);
    }

    public void setPlayed(boolean played)
    {
	this.played = played;
    }

    public void postBid()
    {

				/* If someone choose to take : taker update */
				if(taker.getScore().getContract() > TaroTux.PASS)
				{
				    undisplayArrow();

				    bidsTime = false;
					take = true;
					taker.setAttacker(true);
					displayTaker();
				}
				/* Otherwise : players reorganization */
				else
				{
					if(firstTurn)
						firstTurn = false;
					reorganizePlayers(players[TaroTux.SECOND]);
				}
				hideBubbles();
    }

    public void resetTricks()
    {
	for(int i = 0; i < tricks.length; i++)
	    tricks[i].reset();
    }

	/**
	 * Undisplays arrow
	 **/
	public void undisplayArrow()
	{
		arrowLabel.setVisible(false);
	}

    /**
     * Redisplays arrow for bids or game
     **/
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

	/**
	 * Displays an arrow pointing given orientation
	 * @param orientation orientation to point
	 **/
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

    /**
     * Displays players
     **/
    public void displayPlayers()
    {
	displayNames();
	displayAvatars();
    }

	/**
	 * Displays taker'takerMsg name
	 **/
	public void displayTaker()
	{
		int orientation = taker.getOrientation();
		namesLabels[orientation].setForeground(Color.red);
		namesScoresLabels[orientation].setForeground(Color.red);
		namesLabels[orientation].setToolTipText(bidsNames[taker.getScore().getContract()]);
		namesLabels[orientation].revalidate();
		namesLabels[orientation].repaint();
	}

    abstract void reorganizePlayers(Player first);

	/**
	 * Hides all speak bubbles
	 **/
	public void hideBubbles()
	{
		for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
		{
			bubblesLabels[i].setVisible(false);
			bubblesLabels[i].revalidate();
			bubblesLabels[i].repaint();
		}
	}

    abstract void displayNames();
    abstract void displayAvatars();

	/**
	 * Create the single player frame
	 **/
	public void initGraphicalElements()
	{
		int i, weightx=0;

		// Speed
		speed = mainFrame.getSpeed();

		/* Icons */
		okIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/littleOK.gif"));
		okPressedIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/buttons/littleOK2.gif"));
		//frameIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/iconExcuse.jpg"));

		/* Messages */
		//String subTitle = TaroTux.getMessage("Game.subTitle");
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

		/* Frame initialisation */
		mainFrame.setTitle("TaroTux");// - " + subTitle);
		imagePanel = mainFrame.getImagePanel();
		imagePanel.setSize(mainFrame.getDimension());
		
		imagePanel.revalidate();
		imagePanel.repaint();

		Container singlePlayerContainer = mainFrame.getContentPane();

		gridBag = new GridBagLayout();
		constraints = new GridBagConstraints();

		gridPanel = new JPanel(gridBag);
		gridPanel.setOpaque(false);

		/* Deco */

		constraints.fill = GridBagConstraints.BOTH;
		constraints.anchor = GridBagConstraints.CENTER;

		/* Internal frames initializations */
		initializeBidsFrame();
		initializeChienFrame();
		initializeEcartFrame();
		initializeScoreFrame();

		/* Title */
		TaroTux.buildConstraints(constraints, 2, 0, 4, 1, 0, 15);
		ImageIcon titleIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/littleTitle.gif"));
		JLabel titleLabel = new JLabel(titleIcon);
		gridBag.setConstraints(titleLabel, constraints);
		gridPanel.add(titleLabel);

		weightx = 20;

		/* Tux left */
		TaroTux.buildConstraints(constraints, 0, 1, 1, 2, weightx, 0);
		JLabel tuxLeftLabel = new JLabel("");
		gridBag.setConstraints(tuxLeftLabel, constraints);
		gridPanel.add(tuxLeftLabel);

		/* Tux right */
		TaroTux.buildConstraints(constraints, 7, 1, 1, 2, weightx, 0);
		JLabel tuxRightLabel = new JLabel("");
		gridBag.setConstraints(tuxRightLabel, constraints);
		gridPanel.add(tuxRightLabel);

		/* Cards */
		cardBackIcon = new ImageIcon(getClass().getResource("/tarotux/tux/images/cards/78.gif"));
		cardsLabels = new JLabel[4];
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	    	cardsLabels[i] = new JLabel(cardBackIcon);

		constraints.anchor = GridBagConstraints.EAST;
		weightx = 12;

		/* North card */
		TaroTux.buildConstraints(constraints, 3, 1, 1, 2, weightx, 0);
		gridBag.setConstraints(cardsLabels[TaroTux.NORTH], constraints);

		/* West card */
		TaroTux.buildConstraints(constraints, 1, 3, 1, 2, weightx, 0);
		gridBag.setConstraints(cardsLabels[TaroTux.WEST], constraints);

		/* East card */
		TaroTux.buildConstraints(constraints, 5, 3, 1, 2, weightx, 0);
		gridBag.setConstraints(cardsLabels[TaroTux.EAST], constraints);

		/* South card */
		TaroTux.buildConstraints(constraints, 3, 5, 1, 2, 0, 0);
		gridBag.setConstraints(cardsLabels[TaroTux.SOUTH], constraints);

		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
			gridPanel.add(cardsLabels[i]);

		/* Bubbles */

		bubblesLabels = new BubbleLabel[4];
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
	    	bubblesLabels[i] = new BubbleLabel();

		constraints.fill = GridBagConstraints.NONE;
		constraints.anchor = GridBagConstraints.WEST;

		/* North bubble */
		TaroTux.buildConstraints(constraints, 5, 1, 1, 1, 0, 0);
		gridBag.setConstraints(bubblesLabels[TaroTux.NORTH], constraints);

		/* West bubble */
		TaroTux.buildConstraints(constraints, 3, 3, 1, 1, 0, 0);
		gridBag.setConstraints(bubblesLabels[TaroTux.WEST], constraints);

		/* East bubble */
		TaroTux.buildConstraints(constraints, 7, 3, 1, 1, 0, 0);
		gridBag.setConstraints(bubblesLabels[TaroTux.EAST], constraints);

		/* South bubble */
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

		/* Scores */

		/* Players scores */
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

		/* Empty line */
		TaroTux.buildConstraints(constraints, 0, 7, 8, 1, 0, 1);
		JLabel empty = new JLabel("  ");
		empty.setOpaque(false);
		empty.setBorder(null);
		gridBag.setConstraints(empty, constraints);
		gridPanel.add(empty);

		gridPanel.setSize(mainFrame.getDimension());
		imagePanel.add(gridPanel, BorderLayout.CENTER);
	}

	/**
	 * Initializes bids frame
	 **/
	public void initializeBidsFrame()
	{
		int bid;

		/* Messages */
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

		/* Bids menu */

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

	/* Pass */
	TaroTux.buildConstraints(constraints, 0, 0, 2, 1, 0, 35);
	bidsBag.setConstraints(bidsButtons[0], constraints);

	/* Small */
	TaroTux.buildConstraints(constraints, 2, 0, 2, 1, 0, 0);
	bidsBag.setConstraints(bidsButtons[1], constraints);

	/* Guard */
	TaroTux.buildConstraints(constraints, 4, 0, 2, 1, 0, 0);
	bidsBag.setConstraints(bidsButtons[2], constraints);

	/* Guard without chien */
	TaroTux.buildConstraints(constraints, 0, 1, 3, 1, 0, 35);
	bidsBag.setConstraints(bidsButtons[3], constraints);

	/* Guard against chien */
	TaroTux.buildConstraints(constraints, 3, 1, 3, 1, 0, 0);
	bidsBag.setConstraints(bidsButtons[4], constraints);

	for(bid = TaroTux.PASS; bid <= TaroTux.GUARD_AGAINST; bid++)
	{
	    bidsPanel.add(bidsButtons[bid]);
		bidsButtons[bid].setBackground(TaroTux.newBlue);
		bidsButtons[bid].setForeground(TaroTux.newViolet);
	}

	/* OK */
	TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	TaroTux.buildConstraints(constraints, 2, 2, 2, 1, 0, 30);
	bidsBag.setConstraints(okButton, constraints);
	bidsPanel.add(okButton);

	/* Action listener */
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

	/**
	 * Initializes chien frame
	 **/
    public void initializeChienFrame()
    {
    	/* Message */
	String takerMsg = TaroTux.getMessage("Game.chienTitle");

	chienCardWidth = 40;
	chienFrameWidth = 79 + 5 * chienCardWidth + 10;
	chienFrameHeight = 246;

	/* Frame initialization */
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

	/* OK button */
	TaroTuxButton okButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 15);
	chienBag.setConstraints(okButton, constraints);
	chienPanel.add(okButton);

	okButton.addActionListener(new ActionListener()
		{ public void actionPerformed(ActionEvent actionevent)
			{ undisplayChienFrame(); }
	    	});
    }

	/**
	 * Initializes ecart frame
	 **/
	public void initializeEcartFrame()
	{
	/* Message */
	String title = TaroTux.getMessage("Game.ecartTitle");

	/* Frame initialization */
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

	/* OK button */
	okEcartButton = new TaroTuxButton(okIcon, okPressedIcon, TaroTux.newBlue);
	TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 15);
	ecartBag.setConstraints(okEcartButton, constraints);
	ecartPanel.add(okEcartButton);

	okEcartButton.addKeyListener(new KeyAdapter() {
		public void keyTyped(KeyEvent e)
				{
				    //System.out.println(e.getKeyChar() + "tape");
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

    /* ecart cards */
	ecartCards = new JLabel[6];

	TaroTux.buildConstraints(constraints, 0, 0, 1, 1, 100, 85);
	ecartBag.setConstraints(ecartPane, constraints);
	ecartPanel.add(ecartPane);
	ecartContainer.add(ecartPanel);
	}

	/**
	 * Initializes score frame
	 **/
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
				// ClientGame : System.exit(1);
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

	/**
	 * Undisplays bids frame after player has chosen his bid
	**/
	protected void undisplayBidsFrame()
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

    abstract void undisplayChienFrame();

	/**
	 * Undisplays ecart frame
	 **/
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

	/**
	 * Undisplays score frame after player have seen it
	 **/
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

    /**
     * Undisplays hand
     **/
    public void undisplayHand()
    {
	gridPanel.remove(handPane);
    }

	/**
	 * Displays cards'takerMsg backs
	 **/
	public void displayCardsBacks()
	{
		for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
			displayCard(cardBackIcon, i);
	}

	/**
	 * Displays Taker and Defence scores
	 **/
	public void displayTakerDefenceScores()
	{
		/* Attack/Defense scores */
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

	/**
	 * Displays card played by one player
	 * @param card card played
	 * @param orientation player'takerMsg orientation
	 **/
	protected void displayCard(Icon image, int orientation)
	{
		cardsLabels[orientation].setIcon(image);
		cardsLabels[orientation].revalidate();
		cardsLabels[orientation].repaint();
	}

	/**
	 * Undisplays taker and defence scores
	 **/
	public void undisplayTakerDefenceScores()
	{
		gridPanel.remove(tdScores);
	}

	/**
	 * Undisplays taker'takerMsg name
	 **/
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

	/**
	 * Makes a pause
	 **/
	static void pause()
	{
		try {
			Thread.sleep((TaroTux.MAX_SPEED - speed) * 20);
		}
		catch(InterruptedException e) {
			e.printStackTrace();
		}
	}

	/**
	 * Displays a player'takerMsg bid
	 * @param orientation player'takerMsg orientation
	 * @param bid bid chosen
	 **/
	public void displayBid(int orientation, int bid)
	{
	        bubblesLabels[orientation].setText(bidsNames[bid]);
		bubblesLabels[orientation].setVisible(true);
		bubblesLabels[orientation].revalidate();
		bubblesLabels[orientation].repaint();
		pause();
	}

	/**
	 * Sets bid selected by a keyboard action
	 * @param key key typed
	 **/
	protected void setBidSelected(char key)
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
}
