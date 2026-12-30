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

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.ConnectException;
import java.net.Socket;
import java.net.UnknownHostException;

import javax.swing.JOptionPane;

import tarotux.TaroTux;
import tarotux.tarot.ClientGame;
import tarotux.tux.menu.GameClientSetup;

public class Client extends Thread
{
	private Socket socket;
	
	private String name;
	private String gameName;
	private int num;
	
	private BufferedReader in;
	private PrintWriter out;
	
	private GameClientSetup gameSetup;
	private ClientGame game;
	
	public Client(String ip, String name, GameClientSetup gameSetup)
	{
		try
		{
			socket = new Socket(ip, tarotux.tux.menu.MultiPlayer.PORT);
		}
		
		catch(UnknownHostException unknownEx)
		{
			unknownEx.printStackTrace();
		}
		
		catch(ConnectException connectEx)
		{
			JOptionPane.showMessageDialog(gameSetup.getMainFrame(), TaroTux.getMessage("Multi.failed1") + " \"" + ip + "\"" + TaroTux.getMessage("Multi.failed2"), TaroTux.getMessage("Multi.networkError"), JOptionPane.ERROR_MESSAGE);
			num = -1;
			
			return;
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		this.name = name;
		this.gameSetup = gameSetup;
		
		try
		{
			in = new BufferedReader(new InputStreamReader(socket.getInputStream()));
			out = new PrintWriter(socket.getOutputStream());
			
			//System.out.println("reading num..");
			num = Integer.parseInt(in.readLine());
			//System.out.println("num = " + num);
			
			if(num == -1)
			{
				JOptionPane.showMessageDialog(gameSetup.getMainFrame(), TaroTux.getMessage("Multi.noPlaceAvailable"), TaroTux.getMessage("Multi.networkError"), JOptionPane.ERROR_MESSAGE);
				
				return;
			}
			
			//System.out.println("reading gameName");
			gameName = in.readLine();
			//System.out.println("gameName = " + gameName);
			
			//System.out.println("sending name = " + name);
			out.println(name);
			out.flush();
			
			String res = in.readLine();
			
			if(res.compareTo("OK") != 0)
			{
				name = res;
				gameSetup.setName(res);
			}
		}
		
		catch(IOException e)
		{
			e.printStackTrace();
		}
	}
	
	public void run()
	{
		//System.out.println("run()");
		
		try
		{
			//System.out.println("reading nb...");
			int nb = Integer.parseInt(in.readLine());
			
			String playerName = null;
			String avatar = null;
			String type = null;
			Boolean ready = null;
			
			for(int i = 0; i < nb; i++)
			{
				// PLAYER x
				in.readLine();
				
				playerName = in.readLine();
				avatar = in.readLine();
				type = in.readLine();
				ready = Boolean.valueOf(in.readLine());
				
				gameSetup.setPlayerInfos(i, playerName, avatar, type, ready);
			}
			
			while(socket != null)
			{
				String line = null;
				
				if((line = in.readLine()) != null)
				{
					//System.out.println("read : \"" + line + "\"");
					
					if(line.startsWith("PLAYER"))
					{
						int num = Integer.parseInt(line.substring(line.indexOf(' ') + 1));
						
						name = in.readLine();
						avatar = in.readLine();
						type = in.readLine();
						ready = Boolean.valueOf(in.readLine());
						
						gameSetup.setPlayerInfos(num, name, avatar, type, ready);
					}
					
					else if(line.startsWith("GAMENAME"))
						gameSetup.setGameName(line.substring(line.indexOf(' ') + 1));
					
					else if(line.compareTo("START") == 0)
					{
						out.println("STARTED");
						out.flush();
						
						//System.out.println("start");
						gameSetup.clearPanel();
						
						TaroTux mainFrame = gameSetup.getMainFrame();
						gameSetup = null;
						
						game = new ClientGame(mainFrame);
						//game.start();			
						//Thread gameThread = new Thread(game, "client");
					}
					
					else if(line.compareTo("INIT") == 0)
						game.initGraphicalElements();
					
					else if(line.compareTo("INIT GAME") == 0)
						game.initGame();
					
					else if(line.compareTo("GAME INFOS") == 0)
					{
						int nb2 = Integer.parseInt(in.readLine());
						
						String[] names = new String[nb2];
						int[] orientations = new int[nb2];
						int[] turns = new int[nb2];
						String[] avatars = new String[nb2];
						
						for(int i = 0; i < nb2; i++)
						{
							names[i] = in.readLine();
							orientations[i] = Integer.parseInt(in.readLine());
							turns[i] = Integer.parseInt(in.readLine());
							avatars[i] = in.readLine();
						}
						
						game.initPlayers(names, orientations, turns, avatars, num);
						game.displayPlayers();
					}
					
					else if(line.compareTo("HAND") == 0)
					{
						int nbCards = Integer.parseInt(in.readLine());
						
						int[] colors = new int[nbCards];
						int[] values = new int[nbCards];
						
						for(int i = 0; i < nbCards; i++)
						{
							colors[i] = Integer.parseInt(in.readLine());
							values[i] = Integer.parseInt(in.readLine());
						}
						
						game.setHand(colors, values);
						game.displayPlayerHand();
					}		    
					
					else if(line.compareTo("HIDE HAND") == 0)
						game.undisplayHand();
					
					else if(line.startsWith("ARROW"))
						game.displayArrow(line.substring(line.indexOf(' ') + 1));
					
					else if(line.compareTo("BID") == 0)
					{
						//System.out.println("bid read..");
						int bid = game.chooseBid();
						//System.out.println("result = " + bid);
						
						out.println(/*"BID " + */bid);
						out.flush();
						
						//System.out.println("sent !");
					}
					
					else if(line.startsWith("SET BID"))
					{
						int secondSpace = line.indexOf('D') + 1;
						int lastSpace = line.lastIndexOf(' ');
						
						String name = line.substring(secondSpace + 1, lastSpace);
						int bid = Integer.parseInt(line.substring(lastSpace + 1));
						
						game.setBid(name, bid);
					}
					
					else if(line.compareTo("POSTBID") == 0)
						game.postBid();
					
					else if(line.compareTo("CHIEN") == 0)
					{
						int nbCards = Integer.parseInt(in.readLine());
						
						int[] colors = new int[nbCards];
						int[] values = new int[nbCards];
						
						for(int i = 0; i < nbCards; i++)
						{
							colors[i] = Integer.parseInt(in.readLine());
							values[i] = Integer.parseInt(in.readLine());
						}
						
						game.setChien(colors, values);
						game.displayChienFrame();
					}
					
					else if(line.compareTo("MANAGE CHIEN") == 0)
					{
						String[] cards = game.manageChien();
						
						out.println(cards.length);
						out.flush();
						
						for(int i = 0; i < cards.length; i++)
						{
							out.println(cards[i]);
							out.flush();
						}
					}
					
					else if(line.compareTo("REDISPLAY ARROW") == 0)
						game.redisplayArrow();
					
					else if(line.compareTo("DISPLAY CARDS BACKS") == 0)
						game.displayCardsBacks();
					
					else if(line.startsWith("PLAY"))
					{
						int firstSpace = line.indexOf(' ');
						int secondSpace = line.substring(firstSpace + 1).indexOf(' ') + firstSpace + 1;
						
						int n = Integer.parseInt(line.substring(firstSpace + 1, secondSpace));
						int order = Integer.parseInt(line.substring(secondSpace + 1));
						
						out.println(game.playCard(n, order));
						out.flush();
					}
					
					else if(line.compareTo("DISPLAY SCORES") == 0)
						game.displayTakerDefenceScores();
					
					else if(line.compareTo("DISPLAY SCORE FRAME") == 0)
					{
						int takerContract = Integer.parseInt(in.readLine());
						String takerName = in.readLine();
						int takerBoutsCount = Integer.parseInt(in.readLine());
						int takerPointsNeeded = Integer.parseInt(in.readLine());
						float takerPoints = Float.parseFloat(in.readLine());
						boolean won = Boolean.valueOf(in.readLine()).booleanValue();
						int gain = Integer.parseInt(in.readLine());
						int petitLast = Integer.parseInt(in.readLine());
						int poignee = Integer.parseInt(in.readLine());
						int chelem = Integer.parseInt(in.readLine());
						String scoreMsg = in.readLine();
						int points = Integer.parseInt(in.readLine());
						
						game.displayScoreFrame(takerContract, takerName, takerBoutsCount, takerPointsNeeded, takerPoints, won, gain, petitLast, poignee, chelem, scoreMsg, points);
					}
					
					else if(line.compareTo("DISPLAY END SCORES") == 0)
					{
						int nbScores = Integer.parseInt(in.readLine());
						
						String[] names = new String[nbScores];
						int[] points = new int[nbScores];
						
						for(int i = 0; i < nbScores; i++)
						{
							names[i] = in.readLine();
							points[i] = Integer.parseInt(in.readLine());
						}
						
						game.displayScores(names, points);
					}
					
					else if(line.startsWith("DISPLAY"))
					{
						int firstSpace = line.indexOf(' ');
						int secondSpace = line.substring(firstSpace + 1).indexOf(' ') + firstSpace + 1;
						
						int thirdSpace = line.substring(secondSpace + 1).indexOf(' ') + secondSpace + 1;
						int lastSpace = line.substring(thirdSpace + 1).indexOf(' ') + thirdSpace + 1;
						
						int n = Integer.parseInt(line.substring(firstSpace + 1, secondSpace));
						int color = Integer.parseInt(line.substring(secondSpace + 1, thirdSpace));
						int value = Integer.parseInt(line.substring(thirdSpace + 1, lastSpace));
						String player = line.substring(lastSpace + 1);
						
						game.displayCard(n, color, value, player);
					}
					
					else if(line.compareTo("UNDISPLAY ARROW") == 0)
						game.undisplayArrow();
					
					else if(line.startsWith("UNDISPLAY CARD"))
					{
						int firstSpace = line.indexOf(' ');
						int secondSpace = line.substring(firstSpace + 1).indexOf(' ') + firstSpace + 1;
						int lastSpace = line.substring(secondSpace + 1).indexOf(' ') + secondSpace + 1;
						
						int color = Integer.parseInt(line.substring(secondSpace + 1, lastSpace));
						int value = Integer.parseInt(line.substring(lastSpace + 1));
						
						game.undisplayCardPlayed(color, value);
					}
					
					else if(line.startsWith("REORGANIZE"))
					{
						int turnToPlay = Integer.parseInt(line.substring(line.indexOf(' ') + 1));
						
						game.reorganizePlayers(turnToPlay);
					}
					
					else if(line.startsWith("UPDATE SCORES"))
					{
						int firstSpace = line.indexOf(' ');
						int secondSpace = line.substring(firstSpace + 1).indexOf(' ') + firstSpace + 1;
						int thirdSpace = line.substring(secondSpace + 1).indexOf(' ') + secondSpace + 1;
						int lastSpace = line.substring(thirdSpace + 1).indexOf(' ') + thirdSpace + 1;
						
						int trickNumber = Integer.parseInt(line.substring(secondSpace + 1, thirdSpace));
						float takerScore = Float.parseFloat(line.substring(thirdSpace + 1, lastSpace));
						float defencePoints = Float.parseFloat(line.substring(lastSpace + 1));
						
						game.updateTakerDefenceScores(trickNumber, takerScore, defencePoints);
					}
					
					else if(line.compareTo("UNDISPLAY SCORES") == 0)
						game.undisplayTakerDefenceScores();
					
					else if(line.compareTo("UNDISPLAY TAKER") == 0)
						game.undisplayTaker();
					
					else if(line.compareTo("RESET TRICKS") == 0)
						game.resetTricks();
					
					//else
					//System.out.println("unknown msg :-\\");
				}
			}
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
	}
	
	public void close()
	{
		try
		{
			socket.close();
			
			out.close();
			in.close();
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
	}
	
	public String getInitialGameName()
	{
		return(gameName);
	}
	
	public int getNum()
	{
		return(num);
	}
	
	public void setPlayerName(String name)
	{
		//System.out.println("setPlayerName(" + name + ")");
		
		out.println("SET NAME " + num + " " + name);
		out.flush();
	}
	
	public void setPlayerReady(boolean ready)
	{
		//System.out.println("setPlayerReady(" + ready + ")");
		out.println("SET READY " + num + " " + ready);
		out.flush();
	}
}
