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
import java.awt.event.ActionListener;

import javax.swing.JButton;
import javax.swing.JDialog;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JTextField;

import tarotux.TaroTux;

public class IPDialog extends JDialog implements ActionListener
{
	private JPanel panel;
	private JLabel ipLabel;
	private JTextField ipField;
	private JButton okButton;
	private JButton cancelButton;
	
	private String ip;
	
	public IPDialog(TaroTux mainFrame)
	{
		super(mainFrame, TaroTux.getMessage("Multi.ipTitle"),true);
		setModal(true);
		int x = mainFrame.getLocation().x + new Double(0.3*mainFrame.getDimension().getWidth()).intValue();
		int y = mainFrame.getLocation().y + new Double(0.4*mainFrame.getDimension().getHeight()).intValue();
		setLocation(x, y);
		
		panel = new JPanel();
		panel.setBackground(TaroTux.newBlue);
		
		ipLabel = new JLabel(TaroTux.getMessage("Multi.ip"));
		panel.add(ipLabel);
		
		ipField = new JTextField("127.0.0.1");
		panel.add(ipField);
		
		okButton = new JButton(TaroTux.getMessage("Multi.ok"));
		okButton.addActionListener(this);
		panel.add(okButton);
		
		cancelButton = new JButton(TaroTux.getMessage("Multi.cancel"));
		cancelButton.addActionListener(this);
		panel.add(cancelButton);
		
		getContentPane().add(panel);
		
		pack();
		setVisible(true);
	}
	
	public String getIP()
	{
		return(ip);
	}
	
	public void actionPerformed(ActionEvent e)
	{
		JButton button = (JButton)e.getSource();
		
		if(button == okButton)
			ip = ipField.getText();
		
		else if(button == cancelButton)
			ip = null;
		
		hide();
	}
}
