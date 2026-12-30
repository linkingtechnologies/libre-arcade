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

package tarotux.net;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.Socket;

import tarotux.tux.menu.GameHostSetup;

public class Server extends Thread
{    
	private GameHostSetup gameSetup;
	
	private String gameName;
	
	private String[] playerName;
	private String[] avatar;
	private String[] type;
	private boolean[] ready;
	
	private Connection[] players;
	private int currentPlayer;
	
	private ServerSocket ttSocket;
	
	public Server(GameHostSetup gameSetup, String name)
	{
		this.gameSetup = gameSetup;
		gameName = name;
		
		playerName = new String[4];
		avatar = new String[4];
		type = new String[4];
		ready = new boolean[4];
		
		players = new Connection[3];
		currentPlayer = 0;
		
		try
		{
			ttSocket = new ServerSocket(tarotux.tux.menu.MultiPlayer.PORT);
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		start();
	}
	
	public void run()
	{
		while(true)
		{
			Socket client = null;
			
			try
			{
				//System.out.println("waiting for connection...");
				client = ttSocket.accept();
			}
			
			catch(IOException ioEx)
			{
				ioEx.printStackTrace();
			}
			
			int num = -1;
			
			for(int i = 1; i < 4; i++)
			{
				if(type[i].compareTo("Human") == 0)
				{
					num = i;
					break;
				}
			}
			
			//System.out.println("new client : #" + num);
			
			players[currentPlayer] = new Connection(this, client, num);
			
			if(players[currentPlayer].getNum() == -1)
				players[currentPlayer] = null;
			
			else
				currentPlayer++;
			
			try
			{
				sleep(1000);
			}
			
			catch(InterruptedException interruptE)
			{
				interruptE.printStackTrace();
			}
		}
		
		//ttSocket.close();
	}
	
	public void close()
	{
		stop();
		
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].close();
			
		try
		{
			ttSocket.close();
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
	}
	
	public void setGameName(String name)
	{	
		gameName = name;
		
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].setGameName(name);
	}
	
	public String getGameName()
	{
		return(gameName);
	}
	
	public void setPlayerInfos(int num, String playerName, String avatar, String type, boolean ready)
	{
		this.playerName[num] = playerName;
		this.avatar[num] = avatar;
		this.type[num] = type;
		this.ready[num] = ready;	
		
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null && players[i].isAlive() && players[i].getNum() != num)
			{
				players[i].setPlayerInfos(num, playerName, avatar, type, ready);
				break;
			}
		}
	}
	
	public String getPlayerName(int num)
	{
		return(playerName[num]);
	}
	
	private String generateName(int num, String name)
	{
		//System.out.println("generateName(" + num + ", " + name + ")");
		
		String newName = null;
		
		for(int i = 0; i < 4; i++)
		{
			//System.out.println("playerName[" + i + "] = " + playerName[i]);
			
			if(i != num && playerName[i].compareTo(name) == 0)
			{
				newName = name + num;
				break;
			}		
		}
		
		if(newName != null)
		{
			String next = null;
			
			while((next = generateName(num, newName)) != null)
				newName = next;
		}
		
		return(newName);
	}
	
	public String setPlayerName(int num, String playerName)
	{
		//System.out.println("setPlayerName()");
		
		String result = "OK";
		
		for(int i = 0; i < 4; i++)
		{
			if(i != num && this.playerName[i].compareTo(playerName) == 0)
			{
				//playerName = playerName + num;
				playerName = generateName(num, playerName);
				break;
			}
		}
		
		result = playerName;
		
		this.playerName[num] = playerName;
		
		//gameSetup.updateTable();
		gameSetup.setPlayerName(num, playerName);
		
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null && players[i].getNum() != num)
			{
				players[i].setPlayerName(num, playerName);
				break;
			}
		}
		
		return(result);
	}
	
	public String getPlayerAvatar(int num)
	{
		return(avatar[num]);
	}
	
	public String getPlayerType(int num)
	{
		return(type[num]);
	}
	
	public boolean getPlayerReady(int num)
	{
		return(ready[num]);
	}
	
	public void setPlayerReady(int num, boolean ready)
	{
		this.ready[num] = ready;
		
		//gameSetup.updateTable();
		gameSetup.setReady(num, ready);
		
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null && players[i].getNum() != num)
			{
				players[i].setPlayerReady(num, ready);
				break;
			}
		}
	}
	
	public boolean isPlayerHuman(int num)
	{
		//return(type[num].compareTo("Human") == 0);
		
		for(int i = 0; i < 3; i++)
			if(players[i] != null && players[i].getNum() == num){//System.out.println("player found ! i = " + i + ", num = " + num + ", name = " + playerName[i]);
				return(true);}
			
		return(false);
		
	}
	
	public boolean isHuman(String name)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
				return(true);
			
		return(false);
	}
	
	public void startPlayersGame()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].startGame();		
	}
	
	public void initPlayersGraphicalElements()
	{
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null)
			{
				players[i].initGraphicalElements();
				break;
			}
		}
	}
	
	public void displayPlayers(String[] names, int[] orientations, int[] turns, String[] avatars)
	{
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null)
			{
				players[i].displayPlayers(names, orientations, turns, avatars);
				break;
			}
		}
	}
	
	public void displayPlayerHand(String name, int[] colors, int[] values)
	{
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
			{
				players[i].displayHand(colors, values);
				break;
			}
		}
	}
	
	public void undisplayPlayerHand(String name)
	{
		for(int i = 0; i < 3; i++)
		{
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
			{
				players[i].undisplayHand();
				break;
			}
		}
	}
	
	public void displayArrow(String name)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayArrow(name);
	}
	
	public int chooseBid(String name)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
				return(players[i].chooseBid());
			
		return(-1);
	}
	
	public void setBid(String name, int bid)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].setBid(name, bid);
	}
	
	public void postBid()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].postBid();
	}
	
	public void displayChien(int[] colors, int[] values)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayChien(colors, values);
	}
	
	public String[] manageChien(String name)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
				return(players[i].manageChien());
			
		return(null);
	}
	
	public void redisplayArrow()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].redisplayArrow();
	}
	
	public void displayCardsBacks()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayCardsBacks();
	}
	
	public String playCard(String name, int n, int order)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
				return(players[i].playCard(n, order));
			
		return(null);
	}
	
	public void displayCard(int n, int color, int value, String name)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayCard(n, color, value, name);
	}
	
	public void undisplayArrow()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].undisplayArrow();
	}
	
	public void undisplayCardPlayed(String name, int color, int value)
	{
		//System.out.println("undisplay(" + name + ")");
		
		for(int i = 0; i < 3; i++)
		{
			//if(players[i] != null)
			//System.out.println("players[" + i + "].getPlayerName() = " + players[i].getPlayerName());
			
			if(players[i] != null && players[i].getPlayerName().compareTo(name) == 0)
			{
				//System.out.println("players[" + i + "].undisplay()");
				
				players[i].undisplayCardPlayed(color, value);
				break;
			}
		}
	}
	
	public void reorganizePlayers(int turnToPlay)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].reorganizePlayers(turnToPlay);
	}
	
	public void displayTakerDefenceScores()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayTakerDefenceScores();
	}
	
	public void updateTakerDefenceScores(int trickNumber, float takerScore, float defencePoints)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].updateTakerDefenceScores(trickNumber, takerScore, defencePoints);
	}
	
	public void displayScoreFrame(int takerContract, String takerName, int takerBoutsCount, int takerPointsNeeded, float takerPoints, boolean won, int gain, int petitLast, int poignee, int chelem, String scoreMsg, int points)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayScoreFrame(takerContract, takerName, takerBoutsCount, takerPointsNeeded, takerPoints, won, gain, petitLast, poignee, chelem, scoreMsg, points);
	}
	
	public void undisplayTakerDefenceScores()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].undisplayTakerDefenceScores();
	}
	
	public void undisplayTaker()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].undisplayTaker();
	}
	
	public void displayScores(String[] names, int[] points)
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].displayScores(names, points);
	}
	
	public void resetTricks()
	{
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].resetTricks();
	}
	
	public void initGame()
	{
		//System.out.println("initGame()");
		
		for(int i = 0; i < 3; i++)
			if(players[i] != null)
				players[i].initGame();
	}
}
