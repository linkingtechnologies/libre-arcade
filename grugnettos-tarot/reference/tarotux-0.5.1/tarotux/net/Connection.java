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
import java.net.Socket;

public class Connection extends Thread
{
	private Server server;
	private Socket socket;
	private int num;
	
	private BufferedReader in;
	private PrintWriter out;
	
	private String name;
	
	private boolean started;
	
	public Connection(Server server, Socket socket, int num)
	{
		this.server = server;
		this.socket = socket;
		this.num = num;
		
		start();
	}
	
	public void run()
	{
		try
		{
			out = new PrintWriter(socket.getOutputStream());
			in = new BufferedReader(new InputStreamReader(socket.getInputStream()));
			
			//System.out.println("sending num : " + num);
			out.println(num);
			out.flush();
			
			if(num == -1)
			{
				in.close();
				out.close();
				
				stop();
			}
			
			//System.out.println("sending gameName : " + server.getGameName());
			out.println(server.getGameName());
			out.flush();
			
			//server.setPlayerName(num, in.readLine());
			//System.out.println("reading name...");
			name = in.readLine();
			
			//System.out.println("name = " + name);
			
			String res = server.setPlayerName(num, name);
			out.println(res);
			
			//System.out.println("out.println(4) !");
			out.println(4);
			out.flush();
			
			//System.out.println("sending player infos..");
			
			for(int i = 0; i < 4; i++)
				setPlayerInfos(i, server.getPlayerName(i), server.getPlayerAvatar(i), server.getPlayerType(i), server.getPlayerReady(i));
			
			String line = null;
			
			//while(true)
			while(!started)
			{
				//System.out.println("started : " + started);
				
				if((line = in.readLine()) != null)
				{
					//line = in.readLine();
					//System.out.println("read : \"" + line + "\"");
					
					if(line.startsWith("SET READY"))
						server.setPlayerReady(Integer.parseInt(line.substring(line.indexOf('Y') + 2, line.indexOf('Y') + 3)), Boolean.valueOf(line.substring(line.indexOf('Y') + 4)).booleanValue());
					
					else if(line.startsWith("SET NAME"))
					{
						int firstSpace = line.indexOf(' ');
						int secondSpace = line.substring(firstSpace + 1).indexOf(' ') + firstSpace + 1;
						int thirdSpace = line.substring(secondSpace + 1).indexOf(' ') + secondSpace + 1;
						
						int num = Integer.parseInt(line.substring(secondSpace + 1, thirdSpace));
						name = line.substring(thirdSpace + 1);
						server.setPlayerName(num, name);
						
						//System.out.println("end of setPlayer !!");
						//System.out.println("and now ?");
					}
					
					else if(line.startsWith("STARTED"))
						break;
					
					//System.out.println("where am I ?");
					
					/*
					 else if(line.startsWith("BID"))
					 {
					 int bid = Integer.parseInt(line.substring(line.indexOf(' ') + 1));
					 server.setBid(num, bid);
					 }
					 }
					 */
				}
				//System.out.println("in the matrix ?");
			}    
			//System.out.println("hellp");
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		//System.out.println("end of run()");
	}
	
	public String getPlayerName()
	{
		return(name);
	}
	
	public void setGameName(String name)
	{
		//System.out.println("setGameName : " + name);
		out.println("GAMENAME " + name);
		out.flush();
	}
	
	public void setPlayerInfos(int num, String name, String avatar, String type, boolean ready)
	{
		//System.out.println("setPlayerInfos : num = " + num);
		
		out.println("PLAYER " + num);
		out.flush();
		
		out.println(name);
		out.flush();
		
		out.println(avatar);
		out.flush();
		
		out.println(type);
		out.flush();
		
		out.println(ready);
		out.flush();
	}
	
	public void setPlayerName(int num, String name)
	{
		//System.out.println("#" + this.num + " : setPlayerName(" + num + ", \"" + name + "\")");
		out.println("NAME " + num + " " + name);
		out.flush();
	}
	
	public void setPlayerReady(int num, boolean ready)
	{
		//System.out.println("setPlayerReady : "+ num + ", " + ready);
		out.println("READY " + num + " " + ready);
		out.flush();
	}
	
	public void startGame()
	{
		//System.out.println(num + " : startGame()");
		
		started = true;
		stop();
		
		out.println("START");
		out.flush();
	}
	
	public void initGraphicalElements()
	{
		out.println("INIT");
		out.flush();
	}
	
	public void displayPlayers(String[] names, int[] orientations, int[] turns, String[] avatars)
	{
		out.println("GAME INFOS");
		out.flush();
		
		out.println(names.length);
		out.flush();
		
		for(int i = 0; i < names.length; i++)
		{
			out.println(names[i]);
			out.flush();
			
			out.println(orientations[i]);
			out.flush();
			
			out.println(turns[i]);
			out.flush();
			
			out.println(avatars[i]);
			out.flush();
		}
	}
	
	public int getNum()
	{
		return(num);
	}
	
	public void close()
	{
		try
		{
			socket.close();
			
			in.close();
			out.close();
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
	}
	
	public void displayHand(int[] colors, int[] values)
	{
		out.println("HAND");
		out.flush();
		
		out.println(colors.length);
		out.flush();
		
		for(int i = 0; i < colors.length; i++)
		{
			out.println(colors[i]);
			out.flush();
			
			out.println(values[i]);
			out.flush();
		}
	}
	
	public void undisplayHand()
	{
		out.println("HIDE HAND");
		out.flush();
	}
	
	public void displayArrow(String name)
	{
		out.println("ARROW " + name);
		out.flush();
	}
	
	public int chooseBid()
	{
		out.println("BID");
		out.flush();
		
		int bid = -1;
		
		
		try
		{
			/*
			 System.out.println("Connection.chooseBid(), waiting to read..");
			 String line = in.readLine();
			 System.out.println("line = \"" + line + "\"");
			 */
			bid = Integer.parseInt(in.readLine());
			//bid = Integer.parseInt(line);
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		return(bid);
	}
	
	public void setBid(String name, int bid)
	{
		out.println("SET BID " + name + " " + bid);
		out.flush();
	}
	
	public void postBid()
	{
		out.println("POSTBID");
		out.flush();
	}
	
	public void displayChien(int[] colors, int[] values)
	{
		out.println("CHIEN");
		out.flush();
		
		out.println(colors.length);
		out.flush();
		
		for(int i = 0; i < colors.length; i++)
		{
			out.println(colors[i]);
			out.flush();
			
			out.println(values[i]);
			out.flush();
		}
	}
	
	public String[] manageChien()
	{
		out.println("MANAGE CHIEN");
		out.flush();
		
		String[] cards = null;
		
		try
		{
			int nbCards = Integer.parseInt(in.readLine());
			
			cards = new String[nbCards];
			
			for(int i = 0; i < nbCards; i++)
				cards[i] = in.readLine();
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		return(cards);
	}
	
	public void redisplayArrow()
	{
		out.println("REDISPLAY ARROW");
		out.flush();
	}
	
	public void displayCardsBacks()
	{
		out.println("DISPLAY CARDS BACKS");
		out.flush();
	}
	
	public String playCard(int n, int order)
	{
		out.println("PLAY " + n + " " + order);
		out.flush();
		
		String card = null;
		
		try
		{
			card = in.readLine();
		}
		
		catch(IOException ioEx)
		{
			ioEx.printStackTrace();
		}
		
		//System.out.println("card = " + card);
		
		return(card);
	}
	
	public void displayCard(int n, int color, int value, String name)
	{
		out.println("DISPLAY " + n + " " + color + " " + value + " " + name);
		out.flush();
	}
	
	public void undisplayArrow()
	{
		out.println("UNDISPLAY ARROW");
		out.flush();
	}
	
	public void undisplayCardPlayed(int color, int value)
	{
		//System.out.println("undisplayCardPlayed !!!");
		
		out.println("UNDISPLAY CARD " + color + " " + value);
		out.flush();
	}
	
	public void reorganizePlayers(int turnToPlay)
	{
		out.println("REORGANIZE " + turnToPlay);
		out.flush();
	}
	
	public void displayTakerDefenceScores()
	{
		out.println("DISPLAY SCORES");
		out.flush();
	}
	
	public void updateTakerDefenceScores(int trickNumber, float takerScore, float defencePoints)
	{
		out.println("UPDATE SCORES " + trickNumber + " " + takerScore + " " + defencePoints);
		out.flush();
	}
	
	public void displayScoreFrame(int takerContract, String takerName, int takerBoutsCount, int takerPointsNeeded, float takerPoints, boolean won, int gain, int petitLast, int poignee, int chelem, String scoreMsg, int points)
	{
		out.println("DISPLAY SCORE FRAME");
		out.flush();
		
		out.println(takerContract);
		out.flush();
		
		out.println(takerName);
		out.flush();
		
		out.println(takerBoutsCount);
		out.flush();
		
		out.println(takerPointsNeeded);
		out.flush();
		
		out.println(takerPoints);
		out.flush();
		
		out.println(won);
		out.flush();
		
		out.println(gain);
		out.flush();
		
		out.println(petitLast);
		out.flush();
		
		out.println(poignee);
		out.flush();
		
		out.println(chelem);
		out.flush();
		
		out.println(scoreMsg);
		out.flush();
		
		out.println(points);
		out.flush();
	}
	
	public void undisplayTakerDefenceScores()
	{
		out.println("UNDISPLAY SCORES");
		out.flush();
	}
	
	public void undisplayTaker()
	{
		out.println("UNDISPLAY TAKER");
		out.flush();
	}
	
	public void displayScores(String[] names, int[] points)
	{
		out.println("DISPLAY END SCORES");
		out.flush();
		
		out.println(names.length);
		out.flush();
		
		for(int i = 0; i < names.length; i++)
		{
			out.println(names[i]);
			out.flush();
			
			out.println(points[i]);
			out.flush();
		}
	}
	
	public void resetTricks()
	{
		out.println("RESET TRICKS");
		out.flush();
	}
	
	public void initGame()
	{
		out.println("INIT GAME");
		out.flush();
	}
}
