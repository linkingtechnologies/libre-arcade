/*
 Copyright 2003-2005 Marie TONNELIER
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
import tarotux.tarot.cards.Card;
import tarotux.tarot.cards.Chien;

/**
 * A human player
 **/
public class HumanPlayer extends tarotux.tarot.ai.ComputerPlayer
{
	
	private Game mainFrame;
	
	/**
	 * Creates a human player
	 * @param name player's name
	 * @param orientation player's orientation
	 * @param turnToPlay initial turn to play
	 * @param avatar player's avatar
	 **/
	public HumanPlayer(String name, int orientation, int turnToPlay, JLabel avatar, Game game)
	{
		super(name, true, orientation, turnToPlay, avatar);
		mainFrame = game;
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
		Card card = null, cardIA=super.playCard(n,order,game);
		try
		{ cardIA.setState(TaroTux.IN_HAND); }
		catch(PropertyVetoException e)
		{ e.printStackTrace(); }
		
		getHand().disableUnplayableCards(order, game.getTrick(n),n);
		cardIA.getImage().setToolTipText(TaroTux.getMessage("HumanPlayer.ia"));
		do
		{
			mainFrame.setPlayed(false);
			try {
				while(!mainFrame.getPlayed()){
					Thread.sleep(100);
				}
			}
			catch(InterruptedException e) {
				e.printStackTrace();
			}
			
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
		return mainFrame.displayBidsFrame();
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
		System.out.println("TO DO : Class HumanPlayer, method chooseDeclarations");
	}
	
	/**
	 * Manages chien : display it, put it in players's hand and get ecart
	 * @param chien chien
	 **/
	public void manageChien(Chien chien)
	{
		getChien(chien);
		mainFrame.displayEcartFrame();
		getScore().setEcart(makeEcart());
		getHand().updateAfterEcart();
		mainFrame.displayHand(getHand());
		//	  score.ajoutPointsChien(ecart);
	}
}
