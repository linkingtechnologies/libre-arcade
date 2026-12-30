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
 along with TaroTux; if not, write to the Free Software
 Foundation, Inc., 59 Temple Place, Suite 330, Boston, MA  02111-1307  USA
 
 More informations on http://www.gnu.org/licenses/gpl.html
 */

package tarotux.tux.graphics;

import java.awt.AWTEvent;
import java.awt.ActiveEvent;
import java.awt.Component;
import java.awt.EventQueue;
import java.awt.MenuComponent;
import java.awt.event.MouseEvent;

import javax.swing.ImageIcon;
import javax.swing.JInternalFrame;
import javax.swing.SwingUtilities;

import tarotux.TaroTux;

/**
 * A TaroTuxInternalFrame is a JInternalFrame that can be modal
 **/
public class TaroTuxInternalFrame extends JInternalFrame
{
	/* Private attribute */
	private boolean modal;
	
	/**
	 * Creates an internal frame
	 * @param title title
	 */
	public TaroTuxInternalFrame(String title, int x, int y)
	{
		super(title, false, false, false, false);
		modal = false;
		setLocation(x, y);
		setFrameIcon(new ImageIcon(getClass().getResource(TaroTux.iconFile)));
		setBackground(TaroTux.newBlue);
	}
	
	/**
	 * Shows internal frame
	 **/
	public void show()
	{
		super.show();
		
		if(modal)
			startModal();
	}
	
	public void setVisible(boolean value)
	{
		super.setVisible(value);
		
		if(modal)
		{
			if(value)
				startModal();
			else
				stopModal();
		}
	}
	
	private synchronized void stopModal()
	{
		notifyAll();
	}
	
	public void setModal(boolean modal)
	{
		this.modal = modal;
	}
	
	public boolean isModal()
	{
		return(modal);
	}
	
	private synchronized void startModal()
	{
		try
		{		
			if(SwingUtilities.isEventDispatchThread())
			{		
				EventQueue eventqueue = getToolkit().getSystemEventQueue();
				
				while(isVisible()) 
				{
					AWTEvent event = eventqueue.getNextEvent();
					Object source = event.getSource();
					boolean dispatch = true;
					
					if(event instanceof MouseEvent)
					{
						MouseEvent e = (MouseEvent)event;
						MouseEvent m = SwingUtilities.convertMouseEvent((Component)e.getSource(), e, this);
						if(!contains(m.getPoint()) && e.getID() != MouseEvent.MOUSE_DRAGGED)
							dispatch = false;
					}
					
					if(dispatch)
					{
						if(event instanceof ActiveEvent)
							((ActiveEvent)event).dispatch();
						
						else
						{
							if(source instanceof Component)
								((Component)source).dispatchEvent(event);
							
							else
							{
								if(source instanceof MenuComponent)
									((MenuComponent)source).dispatchEvent(event);
								else
									System.err.println("Unable to dispatch: " + event);
							}
						}
					}
				}		    
			} 
			
			else
				while(isVisible())
					wait(500);		
		}
		
		catch(InterruptedException interruptedexception)
		{ 
		}
	}
}
