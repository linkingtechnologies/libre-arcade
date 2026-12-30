/*
 Copyright 2003-2005 Marie TONNELIER
 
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

import java.awt.Dimension;
import java.awt.Image;
import java.awt.Toolkit;

import javax.swing.JEditorPane;
import javax.swing.JFrame;
import javax.swing.event.HyperlinkEvent;
import javax.swing.event.HyperlinkListener;
import javax.swing.text.html.HTMLDocument;
import javax.swing.text.html.HTMLFrameHyperlinkEvent;

import tarotux.TaroTux;

/**
 * Help frame class
 **/
public class Help extends JFrame
{
	/**
	 * Creates help frame
	 */
	public Help(Dimension d)
	{
		super("Tarotux - " + TaroTux.getMessage("Help.subTitle"));
		
		Image frameIcon = Toolkit.getDefaultToolkit().getImage(getClass().getResource(TaroTux.iconFile));
		setIconImage(frameIcon);
		
		try
		{
			JEditorPane help = new JEditorPane(getClass().getResource("/tarotux/tux/data/help/help.html"));
			help.setEditable(false);
			help.addHyperlinkListener(new HyperlinkListener()
					{
				public void hyperlinkUpdate(HyperlinkEvent e)
				{
					if (e.getEventType() == HyperlinkEvent.EventType.ACTIVATED)
					{
						JEditorPane pane = (JEditorPane) e.getSource();
						if (e instanceof HTMLFrameHyperlinkEvent)
						{
							HTMLFrameHyperlinkEvent  evt = (HTMLFrameHyperlinkEvent)e;
							HTMLDocument doc = (HTMLDocument)pane.getDocument();
							doc.processHTMLFrameHyperlinkEvent(evt);
						}
						else
						{
							try {
								pane.setPage(e.getURL());
							}
							catch (Throwable t) {
								t.printStackTrace();
							}
						}
					}
				}
					});			
			getContentPane().add(help);
		}
		catch (Exception e)
		{
			e.printStackTrace();
		}
		
		setSize(d.width, d.height);
		setLocation(50,50);
		setVisible(true);
	}
}
