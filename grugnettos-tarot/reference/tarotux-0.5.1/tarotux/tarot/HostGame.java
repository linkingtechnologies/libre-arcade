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
import tarotux.net.Server;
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
public class HostGame extends Game implements Runnable
{
	// Tarot elements
	Player winner;
	
	private String defaultNames[];
	private Icon defaultAvatars[];
	
	private Server server;
	
	public HostGame(TaroTux tarotux, Server server)
	{
		this.server = server;
		
		// Tarot elements
		tricks = new Trick[18];
		for(int i = 0; i < 18; i++)
			tricks[i] = new Trick();
		
		chien = new Chien();
		cards = new Cards();
		informations = new Informations();
		
		/* Players initialisation */
		
		Icon[] defaultAvatars = new Icon[4];
		defaultAvatars[0] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/luxus.gif"));
		defaultAvatars[1] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/funny.gif"));
		defaultAvatars[2] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/tuxa.gif"));
		defaultAvatars[3] = new ImageIcon(getClass().getResource("/tarotux/tux/images/avatars/sleepy.gif"));
		
		
		players = new Player[4];
		
		players[0] = new HumanPlayer(server.getPlayerName(0), 0, 0, new JLabel(defaultAvatars[0]), this);
		
		for(int i = 1; i < 4; i++)
		{
			//if(server.isPlayerHuman(i))
			if(server.isHuman(server.getPlayerName(i)))
				players[i] = new NetworkPlayer(server.getPlayerName(i), i, i, new JLabel(defaultAvatars[i]), server, i);
			
			else
				players[i] = new ComputerPlayer(server.getPlayerName(i), i, i, new JLabel(defaultAvatars[i]));
		}
		
		// Graphical elements
		mainFrame = tarotux;
		initGraphicalElements();
		String subTitle = TaroTux.getMessage("Game.multiSubTitle");
		mainFrame.setTitle("TaroTux - " + subTitle);
		
		server.initPlayersGraphicalElements();
		
		displayPlayers();
		
		
		/***/
		
		String[] names = new String[4];
		int[] orientations = new int[4];
		int[] turns = new int[4];
		
		for(int i = 0; i < 4; i++)
		{
			names[i] = server.getPlayerName(i);
			orientations[i] = i;
			turns[i] = i;
		}
		
		server.displayPlayers(names, orientations, turns, new String[4]);
	}
	
	/**
	 * Plays tarot game
	 **/
	public void run()
	{
		int i, j;
		end = false;
		exit = false;
		
		while(!end)
		{
			/* Initializations */
			gameStarted = false;
			firstTurn = true;
			take = false;
			bidsTime = true;
			// Reset Informations for new game
			informations = new Informations();
			taker = players[0];
			
			server.initGame();
			
			/* While nobody takes : cards deal */
			while(!take)
			{
				//System.out.println("cards.deal()");
				cards.deal(players, chien);
				
				for(i = 0; i < 4; i++)
				{			
					//if(i != 0 && server.isPlayerHuman(i))
					if(/*i != 0 && */server.isHuman(players[i].getName()))
					{
						System.out.println(players[i].getName() + " is network :)");
						
						if(!firstTurn)
						{
							System.out.println("undisplay");
							server.undisplayPlayerHand(players[i].getName());
						}
						
						Card[] cards = players[i].getHand().getArray();
						int[] colors = new int[cards.length];
						int[] values = new int[cards.length];
						
						for(int k = 0; k < cards.length; k++)
						{
							colors[k] = cards[k].getColor();
							values[k] = cards[k].getValue();
							
							//System.out.println("sending : color = " + colors[k] + ", value = " + values[k]);
						}
						
						server.displayPlayerHand(players[i].getName()/*players[i].getTurnToPlay()*/, colors, values);
					}
					
					else if(players[i].isHuman())
					{
						// System.out.println(players[i].getName() + " is human");
						
						if(!firstTurn)
							undisplayHand();
						displayHand(players[i].getHand());
					}
					
					//else
						//System.out.println(players[i].getName() + " is computer");
				}
				
				/* For each player : bid choose */
				for(j = 0; j < 4; j++)
				{
					server.displayArrow(players[j].getName());
					displayArrow(players[j].getOrientation());
					
					chooseBid(j);
				}
				
				server.postBid();
				
				
				
				/*** post bid ***/
				pause();
				
				
				postBid();
				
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
				 */
				/*** post bid ***/
				
			} /* End of bids part */
			
			
			
			/* Chien management */
			if(taker.getScore().showChien())
			{
				Card[] cards = chien.getArray();
				int[] colors = new int[cards.length];
				int[] values = new int[cards.length];
				
				for(i = 0; i < cards.length; i++)
				{
					colors[i] = cards[i].getColor();
					values[i] = cards[i].getValue();
				}
				
				server.displayChien(colors, values);
				
				displayChienFrame();
				taker.manageChien(chien);
			}
			
			/* Chien points management */
			if(taker.getScore().getContract() == TaroTux.GUARD_WITHOUT)
				taker.getScore().setEcart(chien);
			
			/* Taker strategy determination */
			taker.chooseStrategy();
			
			gameStarted = true;
			
			server.redisplayArrow();
			redisplayArrow();
			
			/*****************/
			
			/* 18 tricks play */
			for(i = 0; i < 18; i++)
			{
				System.out.println("Trick " + (i+1) + ":");
				played = false;
				// Taker /Defence scores
				if(i == 0)
				{
					server.displayTakerDefenceScores();
					displayTakerDefenceScores();
				}
				else
					updateTakerDefenceScores(i+1);
				
				
				server.displayCardsBacks();
				displayCardsBacks();
				
				server.displayArrow(players[0].getName());
				displayArrow(players[0].getOrientation());
				
				pause();
				
				/* For each player */
				for(j = 0; j < 4; j++)
				{
					//System.out.println("players[" + j + "].getName() =" + players[j].getName());
					
					/* Declarations managment */
					if(i == 0)
						players[j].getScore().getDeclarations();
					
					/* Card play */
					//System.out.println("players[" + j + "].playCard(), name = " + players[j].getName());
					Card card = players[j].playCard(i, j, this);
					System.out.println("\t" + players[j].getName() + " played " + card.toString());
					
					//System.out.println("tricks[" + i + "].setCard(" + j + ", card.getColor() = " + card.getColor());
					tricks[i].setCard(j, card);
					
					//if(j != 0 && server.isPlayerHuman(j))
					if(/*j != 0 && */server.isHuman(players[j].getName())) {
						//System.out.println("\"" + players[j].getName() + "\" is human !");
						//System.out.println("undisplay !!");
						server.undisplayCardPlayed(players[j].getName(), card.getColor(), card.getValue());
					}
					
					else if(players[j].isHuman()) {
						//System.out.println("\"" + players[j].getName() + "\" is NOT human !! (not network, at least)");
						undisplayCardPlayed(card);
					}
					
					//else
					//  System.out.println("\"" + players[j].getName() + "\" is NOT human !!");
					
					server.displayCard(i, tricks[i].getCard(j).getColor(), tricks[i].getCard(j).getValue(), players[j].getName());
					displayCard(tricks[i].getCard(j).getImage().getIcon(), players[j].getOrientation());
					
					if(j<3)
					{
						server.displayArrow(players[j + 1].getName());
						displayArrow(players[j+1].getOrientation());
					}
					
					pause();
				}
				
				/* Players update */
				winner = tricks[i].getMaster();
				
				server.reorganizePlayers(winner.getTurnToPlay());
				reorganizePlayers(winner);
				
				/* Informations update */
				informations.update(tricks[i]);
				
				/* Points calculation */
				if(winner.equals(taker))
				{
					taker.getScore().addPoints(tricks[i].pointsCount());
					try
					{
						if(tricks[i].getBoutsCount() > 0)
							taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() + tricks[i].getBoutsCount());
					}
					catch(PropertyVetoException e)
					{
						e.printStackTrace();
					}
					if((i == 17) && (tricks[i].hasPetit()))
					{
						taker.getScore().setPetitLast(true);
					}
				}
				else
					defencePoints += tricks[i].pointsCount();
				if(tricks[i].hasExcuse())
					manageExcuse(i, winner);
			}/* End of the 18 tricks */
			
			server.displayCardsBacks();
			displayCardsBacks();
			
			server.undisplayArrow();
			undisplayArrow();
			
			/* Scores calculation and display */
			if(taker.getScore().getContract() != TaroTux.GUARD_AGAINST)
				taker.getScore().addChienPoints();
			else
				defencePoints += chien.pointsCount();
			
			updateTakerDefenceScores(0);
			
			int points = displayScoreFrame();
			
			taker.setPoints(taker.getPoints() + (points * 3));
			for(i = 0; i < 4; i++)
				if(!players[i].equals(taker))
					players[i].setPoints(players[i].getPoints() - points);
				
				/* Undisplay */
			server.undisplayTakerDefenceScores();
			undisplayTakerDefenceScores();
			
			displayScores();
			
			server.undisplayTaker();
			undisplayTaker();
			
			server.resetTricks();
			
			/*
			 for(int t=0; t<18 ; t++)
			 tricks[t].reset();
			 */
			resetTricks();
			
		}
		winner = getGameWinner();
		System.out.println("And the winner is... " + winner.getName());
		pause();
		if(exit)
			mainFrame.quit();
		undisplayGameFrame();
		mainFrame.displayMenu();
		//stop(); // Deprecated (Threads suck)
	}
	
	/**
	 * Determinates the winner at the end of a game
	 * @return winner
	 **/
	public Player getGameWinner()
	{
		Player winner = players[0];
		int max = players[0].getPoints();
		for(int i = 1; i < 4; i++)
			if(players[i].getPoints() > max)
			{
				max = players[i].getPoints();
				winner = players[i];
			}
			
		return(winner);
	}
	
	/**
	 * Initialize human players
	 * @param humanPlayersCount human players count
	 **/
	private void initializeHumanPlayers(int humanPlayersCount)
	{
		for(int i = 0; i < humanPlayersCount; i++)
			players[i] = new HumanPlayer(defaultNames[i], i, i, new JLabel(defaultAvatars[i]), this);
	}
	
	/**
	 * Initialize computer players
	 * @param computerPlayersCount computer players count
	 **/
	private void initializeComputerPlayers(int computerPlayersCount)
	{
		for(int i = 4 - computerPlayersCount; i < 4; i++)
			players[i] = new ComputerPlayer(defaultNames[i], i, i, new JLabel(defaultAvatars[i]));
	}
	
	/**
	 * Determinates the bid chosen by player at given index
	 * @param index player index
	 * @return bid choosen
	 **/
	private int chooseBid(int index)
	{
		//System.out.println("chooseBid(" + index + ")");
		
		int bid;
		
		bid = players[index].chooseContract();
		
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
		displayBid(players[index].getOrientation(), bid);
		
		server.setBid(players[index].getName(), bid);
		
		return(bid);
	}
	
	/**
	 * Reorganize players array according to orientations and putting given player at first place (index 0)
	 * @param first player at first position
	 **/
	/*private*/ void reorganizePlayers(Player first)
	{
		if(first.getTurnToPlay() != TaroTux.FIRST)
		{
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
					players[i].setTurnToPlay(newTurn);
					newArray[newTurn] = players[i];
				}
			}
			catch(PropertyVetoException e)
			{
				e.printStackTrace();
			}
			
			players = newArray;
		}
	}
	
	/**
	 * Manages Excuse (at the last trick)
	 * @param trickNumber trick'takerMsg number
	 * @param winner winner
	 **/
	private void manageExcuse(int trickNumber, Player winner)
	{
		try
		{
			// If the taker has won the trick
			if(winner.equals(taker))
			{
				// Excuse doesn't comes to the taker
				if((trickNumber != 17) && !cards.getCard(56).getOwner().equals(taker))
				{
					taker.getScore().setPoints(taker.getScore().getPoints() - (float)4.5);
					defencePoints += (float)4.5;
					taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() - 1);
				}
				// Excuse played at the last trick by the taker and Chelem not announced
				else if(trickNumber == 17 && !taker.getScore().getDeclarations().getChelem() && cards.getCard(56).getOwner().equals(taker))
				{
					taker.getScore().setPoints(taker.getScore().getPoints() - (float)4.5);
					defencePoints += (float)4.5;
					taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() - 1);
				}
			}
			// Trick lost by the taker but Excuse comes to the taker
			else if(cards.getCard(56).getOwner().equals(taker))
			{
				taker.getScore().setPoints(taker.getScore().getPoints() + (float)4.5); //??? 4?
				defencePoints -= (float)4.5;
				taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() + 1);
			}
		}
		catch(PropertyVetoException e)
		{
			e.printStackTrace();
		}
	}
	
	/**
	 * Manages Petit (method to call at last trick)
	 * @param winner winner
	 **/
	private void managePetit(Player winner)
	{
		try
		{
			if(!cards.getCard(57).getOwner().equals(taker) && !winner.equals(taker))
			{
				taker.getScore().setPoints(taker.getScore().getPoints() - 4);
				taker.getScore().setBoutsCount(taker.getScore().getBoutsCount() - 1);
			}
			else
				taker.getScore().setPetitLast(true);
		}
		catch(PropertyVetoException e)
		{
			e.printStackTrace();
		}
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
	/**
	 * Displays players scores
	 **/
	public void displayScores()
	{
		String[] names = new String[players.length];
		int[] points = new int[players.length];
		
		for(int i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
		{
			pointsScoresLabels[players[i].getOrientation()].setText(new Integer(players[i].getPoints()).toString());
			
			names[i] = players[i].getName();
			points[i] = players[i].getPoints();
		}
		
		server.displayScores(names, points);
		
		playersScores.revalidate();
		playersScores.repaint();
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
	
	/*
	 * Create the single player frame
	 **/
	/*
	 private void initGraphicalElements()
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
	 * Undisplays game frame
	 **/
	public void undisplayGameFrame()
	{
		imagePanel.remove(gridPanel);
		imagePanel.revalidate();
		imagePanel.repaint();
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
	 * Displays player'takerMsg names
	 **/
	public void displayNames()
	{
		int i, weighty = 3;
		String name;
		
		namesLabels = new JLabel[4];
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
		{
			name = players[i].getName();
			namesLabels[i] = new JLabel(name);
			namesLabels[i].setHorizontalAlignment(JLabel.CENTER);
			namesScoresLabels[i].setText("  " + name);
			pointsScoresLabels[i].setText("0 ");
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
		for(i = TaroTux.SOUTH; i <= TaroTux.WEST; i++)
			avatarsLabels[i] = players[i].getAvatar();
		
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
	 * Displays Taker and Defence scores
	 **/
	/*
	 private void displayTakerDefenceScores()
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
	 * Displays new taker and defence scores
	 * @param trickNumber trick number
	 **/
	private void updateTakerDefenceScores(int trickNumber)
	{
		if(trickNumber != 0)
			trickNumberLabel.setText(new Integer(trickNumber).toString());
		takerPointsLabel.setText(new Float(taker.getScore().getPoints()).toString());
		defencePointsLabel.setText(Float.toString(defencePoints));
		
		server.updateTakerDefenceScores(trickNumber, taker.getScore().getPoints(), defencePoints);
	}
	
	/**
	 * Undisplays taker and defence scores
	 **/
	/*
	 private void undisplayTakerDefenceScores()
	 {
	 gridPanel.remove(tdScores);
	 }
	 */
	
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
	 * Undisplays hand
	 **/
	/*
	 public void undisplayHand()
	 {
	 gridPanel.remove(handPane);
	 }
	 */
	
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
	 * Displays score frame at the end of the 18 tricks
	 * @return points gained by taker
	 **/
	public int displayScoreFrame()
	{
		String pointsMsg = " " + TaroTux.getMessage("Game.points");
		// Points calculation
		int gain = ((int)taker.getScore().getPoints()) - taker.getScore().pointsNeeded();
		boolean won = (gain >= 0);
		if(!won)
			gain = - gain;
		int petitLast = 0;
		if(taker.getScore().getPetitLast())
			petitLast = 10;
		int poignee = 10 * taker.getScore().getDeclarations().getPoignee();
		int chelem = 0;
		if(taker.getScore().getDeclarations().getChelem())
			chelem = 200;
		int coef = TaroTux.getCoefficient(taker.getScore().getContract());
		if(!won)
			poignee = -poignee;
		int points = (25 + gain + petitLast) * coef + poignee + chelem;
		if(!won)
			points = -points;
		
		// Contract selected
		contractsButtons[taker.getScore().getContract() - 1].setSelected(true);
		
		// Taker
		TaroTux.buildConstraints(constraints, 1, 0, 1, 1, 0, 0);
		takerLabel = new JLabel(taker.getName());
		scoreBag.setConstraints(takerLabel, constraints);
		scorePanel.add(takerLabel);
		
		// Bouts count
		TaroTux.buildConstraints(constraints, 1, 1, 1, 1, 0, 0);
		boutsCountLabel = new JLabel(new Integer(taker.getScore().getBoutsCount()).toString());
		scoreBag.setConstraints(boutsCountLabel, constraints);
		scorePanel.add(boutsCountLabel);
		
		// Contract
		TaroTux.buildConstraints(constraints, 1, 2, 1, 1, 0, 0);
		contractLabel = new JLabel(new Integer(taker.getScore().pointsNeeded()).toString() + pointsMsg);
		scoreBag.setConstraints(contractLabel, constraints);
		scorePanel.add(contractLabel);
		
		// Points realized
		TaroTux.buildConstraints(constraints, 1, 3, 1, 1, 0, 0);
		pointsRealizedLabel = new JLabel(new Float(taker.getScore().getPoints()).toString() + pointsMsg);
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
		String scoreMsg = "";
		if(!won)
			scoreMsg = scoreMsg + " - ";
		scoreMsg += " ( ( 25 + " + gain + " + " + petitLast + " ) * " + coef + " ) + ";
		scoreMsg += poignee + "  + " + chelem + " = " + points;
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
		
		for(int i=0 ; i<4 ; i++)
			if(players[i].isHuman())
			{
				if(((won && players[i].isAttacker()) || (!won && !players[i].isAttacker())))
					resultLabel = new JLabel(msg + "  :-)");
				else
					resultLabel = new JLabel(msg + "  :-(");
				break;
			}
			
		resultLabel.setForeground(msgColor);
		
		resultLabel.setHorizontalAlignment(JLabel.CENTER);
		scoreBag.setConstraints(resultLabel, constraints);
		scorePanel.add(resultLabel);
		
		int weighty = 4;
		
		// Taker score
		// Label
		TaroTux.buildConstraints(constraints, 0, 11, 1, 1, 30, 0);
		takerScoreLabel = new JLabel(taker.getName() + " : ");
		takerScoreLabel.setForeground(Color.red);
		takerScoreLabel.setHorizontalAlignment(JLabel.RIGHT);
		scoreBag.setConstraints(takerScoreLabel, constraints);
		scorePanel.add(takerScoreLabel);
		
		// Score
		TaroTux.buildConstraints(constraints, 1, 11, 1, 1, 30, 0);
		String takerPoints = "( 3 * " + new Integer(points).toString() + " ) = ";
		if(won)
			takerPoints += "+ ";
		takerScorePointsLabel = new JLabel(takerPoints + new Integer(3*points).toString() + pointsMsg);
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
		
		
		server.displayScoreFrame(taker.getScore().getContract(), taker.getName(), taker.getScore().getBoutsCount(), taker.getScore().pointsNeeded(), taker.getScore().getPoints(), won, gain, petitLast, poignee, chelem, scoreMsg, points);
		
		/* Display */
		scoreFrame.pack();
		int scoreFrameWidth = new Float(0.68 * mainFrame.getDimension().width).intValue();
		int scoreFrameHeight = new Float(0.85 * mainFrame.getDimension().height).intValue();
		scoreFrame.setSize(scoreFrameWidth,scoreFrameHeight);
		scoreFrame.setModal(true);
		scoreFrame.setVisible(true);
		scoreFrame.toBack();
		
		return(points);
	}
	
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
	/**
	 * Displays an arrow pointing given orientation
	 * @param orientation orientation to point
	 **/
	/*
	 private void displayArrow(int orientation)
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
	 * Undisplays arrow
	 **/
	/*
	 private void undisplayArrow()
	 {
	 arrowLabel.setVisible(false);
	 }
	 */
	
	/**
	 * Redisplays arrow for bids or game
	 **/
	/*
	 private void redisplayArrow()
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
}
