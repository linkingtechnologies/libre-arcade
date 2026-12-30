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
import java.util.Vector;

import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JScrollPane;
import javax.swing.JTable;
import javax.swing.ListSelectionModel;
import javax.swing.table.AbstractTableModel;

import tarotux.TaroTux;
import tarotux.net.Client;

public class GameClientSetup extends GameSetup
{
	private String ip;
	private int num;
	
	private Client client;
	
	private String newName;
	
	public GameClientSetup(TaroTux mainFrame, String ip)
	{
		super(mainFrame);
		
		this.ip = ip;
		newName = null;
		
		init();
	}
	
	private void init()
	{
		//System.out.println("ip = " + ip);
		
		//System.out.println("trying to connect...");
		client = new Client(ip, System.getProperty("user.name"), this);
		
		if(client.getNum() == -1)
		{
			imagePanel.remove(setupPanel);
			mainFrame.displayMenu();
			
			return;
		}
		
		//client.start();
		
		nameLabel = new JLabel(client.getInitialGameName());
		gamePanel.add(nameLabel);		
		
		TaroTux.buildConstraints(constraints, 0, 1, 1, 1, 0, 0);
		gridBag.setConstraints(gamePanel, constraints);
		setupPanel.add(gamePanel);
		
		num = client.getNum();
		//System.out.println("num = " + num);
		
		if(num == -1)
		{
			imagePanel.remove(setupPanel);
			mainFrame.displayMenu();
			
			return;
		}
		
		Vector data = new Vector();
		
		for(int i = 0; i < 4; i++)
		{
			Vector row = new Vector();
			
			if(i == num)
			{
				//row.add("");
				if(newName == null)
					row.add(System.getProperty("user.name"));
				
				else
					row.add(newName);
				
				//row.add("");
				row.add("Human");
				row.add(new Boolean(false));
			}
			
			else
			{
				//row.add("");
				row.add("");
				//row.add("");
				row.add("");
				row.add("");
			}
			
			data.add(row);
		}
		
		ClientTableModel dataModel = new ClientTableModel(cols, data);
		gameTable = new JTable(dataModel);
		gameTable.setSelectionMode(ListSelectionModel.SINGLE_SELECTION);
		
		scrollPane = new JScrollPane(gameTable);
		TaroTux.buildConstraints(constraints, 0, 2, 1, 1, 0, 0);
		gridBag.setConstraints(scrollPane, constraints);	
		setupPanel.add(scrollPane);
		
		imagePanel.revalidate();
		imagePanel.repaint();
		
		client.start();
	}
	
	public void setName(String name)
	{
		newName = name;
	}
	
	public void actionPerformed(ActionEvent e)
	{
		JComponent c = (JComponent)e.getSource();
		
		if(c == backButton)
		{
			client.close();
			
			imagePanel.remove(setupPanel);
			
			// TODO : display the multiplayer menu instead
			mainFrame.displayMenu();
		}
	}
	
	public TaroTux getMainFrame()
	{
		return(mainFrame);
	}
	
	public void clearPanel()
	{
		imagePanel.remove(setupPanel);
	}
	
	public void setGameName(String name)
	{
		nameLabel.setText(name);
	}
	
	public void setPlayerInfos(int num, String name, String avatar, String type, Boolean ready)
	{
		gameTable.setValueAt(name, num, 0);
		//gameTable.setValueAt(avatar, num, 2);
		gameTable.setValueAt(type, num, 1);
		gameTable.setValueAt(ready, num, 2);
	}
	
	public void setInfos(String[] playerName, String[] avatar, String[] type, Boolean[] ready)
	{
		for(int i = 0; i < 4; i++)
		{
			if(i == num)
				continue;
			
			gameTable.setValueAt(playerName[i], i, 0);
			//gameTable.setValueAt(avatar[i], i, 2);
			gameTable.setValueAt(type[i], i, 1);
			gameTable.setValueAt(ready[i], i, 2);
		}    
	}
	
	class ClientTableModel extends AbstractTableModel
	{
		private Vector cols;
		private int colsNumber;
		
		private Vector data;
		private int rowsNumber;
		
		ClientTableModel(Vector cols, Vector data)
		{
			this.cols = cols;
			colsNumber = cols.size();
			
			this.data = data;
			rowsNumber = data.size();
		}
		
		public boolean isCellEditable(int row, int column)
		{
			if((column == 0 || column == 2) && row == num)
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
				if(row == num && col == 0)
					client.setPlayerName((String)value);
				
				else if(row == num && col == 2)
					client.setPlayerReady(((Boolean)value).booleanValue());
				
				((Vector)data.get(row)).set(col, value);
				fireTableCellUpdated(row, col);
			}
		}
	}
}
