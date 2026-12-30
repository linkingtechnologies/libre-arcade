/*
 Copyright 2003-2005 Marie TONNELIER & Yvan NORSA
 Original version : Benjamin BURCKHART, Fanny KLIPFEL & Marie TONNELIER
 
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

package tarotux.tarot;

import java.beans.PropertyVetoException;

import javax.swing.JLabel;

import tarotux.TaroTux;
import tarotux.net.Server;
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Chien;
import tarotux.tarot.cards.Hand;

/**
 * A human player
 **/
public class NetworkPlayer extends tarotux.tarot.ai.ComputerPlayer
{
	Game mainFrame = null;
	
	private Server server;
	
	private int num;
	
	/**
	 * Creates a human player
	 * @param name player's name
	 * @param orientation player's orientation
	 * @param turnToPlay initial turn to play
	 * @param avatar player's avatar
	 **/
	public NetworkPlayer(String name, int orientation, int turnToPlay, JLabel avatar, Server server, int num)
	{
		super(name, true, orientation, turnToPlay, avatar);
		this.server = server;
		this.num = num;
	}
	
	/**
	 * Returns the card a human player choose to play
	 * @param n trick's number
	 * @param order player's order (for playing) (0 = first to play)
	 * @param game game
	 * @return card played
	 **/
	public Card playCard(int n, int order, Game game)
	{
		/*
		 Card card = null, cardIA=super.playCard(n,order,game);
		 try
		 { cardIA.setState(TaroTux.IN_HAND); }
		 catch(PropertyVetoException e)
		 { e.printStackTrace(); }
		 getHand().disableUnplayableCards(order, game.getTrick(n),n);
		 cardIA.getImage().setToolTipText(TaroTux.getMessage("HumanPlayer.ia"));
		 do
		 {
		 //mainFrame.played = false;
		  mainFrame.setPlayed(false);
		  //while(!mainFrame.played);
		   while(!mainFrame.getPlayed())
		   ;
		   
		   card = mainFrame.getCardPlayed();
		   }
		   while(!card.getImage().isEnabled());
		   getHand().enableCards();
		   try
		   {
		   card.setState(TaroTux.PLAYED);
		   }
		   catch(PropertyVetoException e)
		   { e.printStackTrace(); }
		   cardIA.getImage().setToolTipText(cardIA.toString());
		   return(card);
		   */
		
		String cardPlayed = server.playCard(getName(), n, order);
		int color = Integer.parseInt(cardPlayed.substring(0, cardPlayed.indexOf('|')));
		int value = Integer.parseInt(cardPlayed.substring(cardPlayed.indexOf('|') + 1));
		
		//System.out.println("color = " + color + ", value = " + value);
		
		Hand hand = getHand();
		int size = hand.getLength();
		Card card = null;
		
		try
		{
			for(int i = 0; i < size; i++)
			{
				card = hand.getCard(i);
				
				//System.out.println("searching.. color = " + card.getColor() + " , value = " + card.getValue());
				
				if(card.getColor() == color && card.getValue() == value)
				{
					//System.out.println("card found : " + card);
					hand.getCard(i).setState(TaroTux.PLAYED);
					break;
				}
			}
		}
		
		catch(PropertyVetoException vetoEx)
		{
			vetoEx.printStackTrace();
		}
		
		return(card);	
	}
	
	/**
	 * Makes human player's ecart
	 * @return ecart
	 **/
	public Chien makeEcart()
	{
		int i;
		Chien ecart = new Chien();
		Card card = null;
		mainFrame.displayHand(getHand());
		getHand().disableUnecartableCards();
		
		while(!mainFrame.getEndEcart());
		/*
		 {
		 do
		 {
		 mainFrame.played = false;
		 while(!mainFrame.played);
		 //				card = mainFrame.getCardPlayed();
		  }
		  while(!card.getImage().isEnabled());
		  
		  }
		  */
		getHand().enableCards();
		return(mainFrame.getEcart());
	}
	
	/**
	 * Determinates contract chosen by a human player
	 * @return contract choosen
	 **/
	public int chooseContract()
	{
		//return mainFrame.displayBidsFrame();
		return(server.chooseBid(getName()));
	}
	
	/**
	 * Manages declarations
	 **/
	public void chooseDeclarations()
	{
		int poignee = getHand().hasPoignee();
		//	if(poignee > TaroTux.NONE)
		if(poignee <= TaroTux.NONE)
		{
			;
		}
		System.out.println("TO DO : Class NetworkPlayer, method chooseDeclarations");
	}
	
	/**
	 * Manages chien : display it, put it in players's hand and get ecart
	 * @param chien chien
	 **/
	public void manageChien(Chien chien)
	{
		/*
		 getChien(chien);
		 mainFrame.displayEcartFrame();
		 getScore().setEcart(makeEcart());
		 getHand().updateAfterEcart();
		 mainFrame.displayHand(getHand());
		 */
		
		String[] newHand = server.manageChien(getName());
		Card[] newCards = new Card[18];
		
		getChien(chien);
		Hand hand = getHand();
		int size = hand.getLength();
		
		//System.out.println("size = " + size);
		
		for(int i = 0; i < 18; i++)
		{
			int color = Integer.parseInt(newHand[i].substring(0, newHand[i].indexOf('|')));
			int value = Integer.parseInt(newHand[i].substring(newHand[i].indexOf('|') + 1));
			
			//System.out.println("color = " + color + ", value = " + value);
			
			for(int j = 0; j < size; j++)
			{
				Card card = hand.getCard(j);
				
				//System.out.println("hand.getCard(" + j + ") : color = " + card.getColor() + ", value = " + card.getValue());
				
				if(card.getColor() == color && card.getValue() == value)
					newCards[i] = hand.getCard(j);
			}
		}
		
		Chien ecart = new Chien();
		Card[] ecartCards = new Card[6];
		int chienIndex = 0;
		
		for(int i = 0; i < size; i++)
		{
			Card card = hand.getCard(i);
			
			boolean ecarted = false;
			
			for(int j = 0; j < 18; j++)
			{
				if(newCards[j].getColor() == card.getColor() && newCards[j].getValue() == card.getValue())
				{
					ecarted = true;
					break;
				}
			}
			
			if(!ecarted)
				ecartCards[chienIndex++] = card;
		}
		
		ecart.setArray(ecartCards);
		getScore().setEcart(ecart);
		
		hand.setArray(newCards);
		
		//	  score.ajoutPointsChien(ecart);
	}
}
