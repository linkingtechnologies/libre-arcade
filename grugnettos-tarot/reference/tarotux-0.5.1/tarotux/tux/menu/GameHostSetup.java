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

package tarotux.tux.menu;

import java.awt.event.ActionEvent;
import java.awt.event.KeyEvent;
import java.awt.event.KeyListener;
import java.util.Vector;

import javax.swing.DefaultCellEditor;
import javax.swing.JButton;
import javax.swing.JComboBox;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.JTextField;
import javax.swing.ListSelectionModel;
import javax.swing.table.AbstractTableModel;

import tarotux.TaroTux;
import tarotux.net.Server;
import tarotux.tarot.HostGame;

public class GameHostSetup extends GameSetup implements KeyListener
{
	private JTextField nameField;
	private Server server;
	
	private JButton goButton;
	
	//private JCheckBox[] types;
	private JComboBox typeBox;
	
	public GameHostSetup(TaroTux mainFrame)
	{
		super(mainFrame);
		
		init();
	}
	
	private void init()
	{
		nameLabel = new JLabel("Game name :");
		gamePanel.add(nameLabel);
		
		nameField = new JTextField(10);
		nameField.addKeyListener(this);
		nameField.setText("MyGame");
		gamePanel.add(nameField);
		
		goButton = new JButton("Go !");
		goButton.setEnabled(false);
		goButton.addActionListener(this);
		gamePanel.add(goButton);
		
		TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 0);
		gridBag.setConstraints(gamePanel, constraints);
		setupPanel.add(gamePanel);
		
		/*
		 types = new JCheckBox[3];
		 
		 types[0] = new JCheckBox("Player 2", false);
		 types[0].addActionListener(this);
		 setupPanel.add(types[0]);
		 
		 types[1] = new JCheckBox("Player 3", false);
		 types[1].addActionListener(this);
		 setupPanel.add(types[1]);
		 
		 types[2] = new JCheckBox("Player 4", false);
		 types[2].addActionListener(this);
		 setupPanel.add(types[2]);
		 */
		
		server = new Server(this, nameField.getText());;
		
		server.setPlayerInfos(0, /*"Moi"*/System.getProperty("user.name"), "", "Human", true);
		server.setPlayerInfos(1, "Fanny", "", "Computer", true);
		server.setPlayerInfos(2, "Tux", "", "Computer", true);
		server.setPlayerInfos(3, "Benjamin", "", "Computer", true);
		
		//cols.add(TaroTux.getMessage("Multi.kick"));
		
		typeBox = new JComboBox();
		typeBox.addItem("Computer");
		typeBox.addItem("Human");
		
		Vector data = new Vector();
		
		for(int i = 0; i < 4; i++)
		{
			Vector row = new Vector();
			//row.add("");
			row.add("");
			//row.add("");
			
			row.add("");
			//row.add(typeBox);
			
			row.add("");
			//row.add("");
			
			data.add(row);
		}
		
		//gameTable = new JTable(data, cols);
		HostTableModel dataModel = new HostTableModel(cols, data);
		gameTable = new JTable(dataModel);
		gameTable.getColumnModel().getColumn(1).setCellEditor(new DefaultCellEditor(typeBox));
		gameTable.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
		
		scrollPane = new JScrollPane(gameTable);
		TaroTux.buildConstraints(constraints, 0, 2, 1, 1, 0, 0);
		gridBag.setConstraints(scrollPane, constraints);	
		setupPanel.add(scrollPane);
		
		updateTable();
		
		imagePanel.revalidate();
	}
	
	public void keyReleased(KeyEvent e)
	{
		server.setGameName(nameField.getText());
	}
	
	public void actionPerformed(ActionEvent e)
	{
		JComponent c = (JComponent)e.getSource();
		
		if(c == backButton)
		{
			server.close();
			
			imagePanel.remove(setupPanel);
			
			// TODO : display the multiplayer menu instead
			mainFrame.displayMenu();
		}
		
		else if(c == goButton)
		{
			imagePanel.remove(setupPanel);
			
			server.startPlayersGame();
			
			HostGame game = new HostGame(mainFrame, server);
			//game.start();
			Thread gameThread = new Thread(game, "host");
			gameThread.start();
		}
		
		/*
		 else if(c == types[0])
		 {
		 if(types[0].isSelected())
		 server.setPlayerInfos(1, "", "", "Human", false);
		 
		 else
		 server.setPlayerInfos(1, "Fanny", "", "Computer", true);
		 
		 updateTable();
		 }
		 
		 else if(c == types[1])
		 {
		 if(types[1].isSelected())
		 server.setPlayerInfos(2, "", "", "Human", false);
		 
		 else
		 server.setPlayerInfos(2, "Tux", "", "Computer", true);
		 
		 updateTable();
		 }
		 
		 else if(c == types[2])
		 {
		 if(types[2].isSelected())
		 server.setPlayerInfos(3, "", "", "Human", false);
		 
		 else
		 server.setPlayerInfos(3, "Benjamin", "", "Computer", true);
		 
		 updateTable();
		 }	
		 */
	}
	
	public void updateTable()
	{
		boolean allReady = true;
		
		for(int i = 0; i < 4; i++)
		{
			String playerName = server.getPlayerName(i);
			
			if(playerName == null)
				allReady = false;
			
			//System.out.println("gameTable.setValueAt(" + playerName + ", " + i + ", 1)");
			gameTable.setValueAt(playerName, i, 0);
			//gameTable.setValueAt(server.getPlayerAvatar(i), i, 2);
			
			gameTable.setValueAt(server.getPlayerType(i), i, 1);
			//System.out.println(i + " : setSelectedItem(" + server.getPlayerType(i) + ")");
			//((JComboBox)gameTable.getValueAt(i, 3)).setSelectedItem(server.getPlayerType(i));
			
			boolean ready = server.getPlayerReady(i);
			//System.out.println("getPlayerReady(" + i + ") : " + ready);
			gameTable.setValueAt(new Boolean(ready), i, 2);
			
			if(!ready)
				allReady = false;
			
			/*
			 if(i != 0 && playerName != null && playerName.compareTo("") != 0 && server.isPlayerHuman(i))
			 gameTable.setValueAt("Kick", i, 5);
			 
			 else
			 gameTable.setValueAt("", i, 5);
			 */
		}
		
		if(allReady)
			goButton.setEnabled(true);
		
		else
			goButton.setEnabled(false);
	}
	
	private void checkReady()
	{
		boolean allReady = true;
		
		for(int i = 0; i < 4; i++)
		{
			String playerName = server.getPlayerName(i);
			
			if(playerName == null)
				allReady = false;
			
			boolean ready = server.getPlayerReady(i);
			
			if(!ready)
				allReady = false;
		}
		
		if(allReady)
			goButton.setEnabled(true);
		
		else
			goButton.setEnabled(false);
	}
	
	public void keyPressed(KeyEvent e)
	{
	}
	
	public void keyTyped(KeyEvent e)
	{
	}
	
	public void setPlayerName(int num, String name)
	{
		gameTable.setValueAt(name, num, 0);
	}
	
	public void setReady(int num, boolean ready)
	{
		gameTable.setValueAt(new Boolean(ready), num, 2);
		checkReady();
	}
	
	class HostTableModel extends AbstractTableModel
	{
		private Vector cols;
		private int colsNumber;
		
		private Vector data;
		private int rowsNumber;
		
		HostTableModel(Vector cols, Vector data)
		{
			this.cols = cols;
			colsNumber = cols.size();
			
			this.data = data;
			rowsNumber = data.size();
		}
		
		public boolean isCellEditable(int row, int column)
		{
			if((column == 0 && (row == 0 || ((Vector)data.get(row)).get(1) != null && ((String)((Vector)data.get(row)).get(1)).compareTo("Computer") == 0)) || (column == 1 && row != 0))
				return(true);
			
			return(false);
		}
		
		public String getColumnName(int col) 
		{
			return((String)cols.get(col));
		}
		
		public Class getColumnClass(int c) 
		{
			switch(c)
			{
			case 0:
			case 1:
				//case 2:
				//case 3:		  
				//case 5:
				return(String.class);
				
				//case 4:
			case 2:
				return(Boolean.class);
				
			default:
				return(Object.class);
			}
		}
		
		public int getColumnCount()
		{
			return(colsNumber);
		}
		
		public int getRowCount()
		{
			return(rowsNumber);
		}
		
		public Object getValueAt(int row, int column)
		{
			return(((Vector)data.get(row)).get(column));
		}
		
		public void setValueAt(Object value, int row, int col) 
		{
			if(value != null)
			{
				//System.out.println("setValueAt(" + value + ", " + row + ", " + col + ")");
				
				if(row == 0 && col == 0)
					setTableInfos(row, (String)value, "", "Human", true);
				
				else if(row != 0)
				{
					if(col == 0)
					{
						if(((String)getValueAt(row, 1)).compareTo("Computer") == 0)
							setTableInfos(row, (String)value, "", (String)getValueAt(row, 1), ((Boolean)getValueAt(row, 2)).booleanValue());
						
						/*
						 if(getValueAt(row, 2) != null)
						 server.setPlayerInfos(row, (String)value, (String)getValueAt(row, 1), ((Boolean)getValueAt(row, 2)).booleanValue());
						 
						 else
						 server.setPlayerInfos(row, (String)value, (String)
						 */
						
						/*
						 ((Vector)data.get(row)).set(0, "");
						 fireTableCellUpdated(row, 0);
						 */
						/*
						 ((Vector)data.get(row)).set(0, (String)value);
						 fireTableCellUpdated(row, 0);
						 */
						
					}
					
					else if(col == 1)
					{
						if(((String)value).compareTo("Human") == 0)
						{
							//System.out.println("human !");
							setTableInfos(row, "", "", "Human", false);
						}
						
						else
						{
							
							switch(row)
							{
							case 1:
								setTableInfos(1, "Fanny", "", "Computer", true);
								break;
								
							case 2:
								setTableInfos(2, "Tux", "", "Computer", true);
								break;
								
							case 3:
								setTableInfos(3, "Benjamin", "", "Computer", true);
								break;
							}
						}
						
						checkReady();
					}
				}
				
				((Vector)data.get(row)).set(col, value);
				fireTableCellUpdated(row, col);
			}
		}
		
		private void setTableInfos(int row, String playerName, String avatar, String type, boolean ready)
		{
			//System.out.println("setTableInfos()");
			
			server.setPlayerInfos(row, playerName, avatar, type, ready);
			
			/*
			 ((Vector)data.get(row)).set(0, "");
			 fireTableCellUpdated(row, 0);
			 */
			
			((Vector)data.get(row)).set(0, playerName);
			fireTableCellUpdated(row, 0);
			
			/*
			 ((Vector)data.get(row)).set(2, avatar);
			 fireTableCellUpdated(row, 2);
			 */
			
			((Vector)data.get(row)).set(1, type);
			fireTableCellUpdated(row, 1);
			
			((Vector)data.get(row)).set(2, new Boolean(ready));
			fireTableCellUpdated(row, 2);
		}
	}
}
