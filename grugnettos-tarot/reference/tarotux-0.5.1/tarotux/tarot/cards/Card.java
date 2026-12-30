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

package tarotux.tarot.cards;

import java.beans.PropertyChangeEvent;
import java.beans.PropertyVetoException;

import javax.swing.Icon;
import javax.swing.JLabel;

import tarotux.TaroTux;
import tarotux.tarot.Player;

/**
 * A card
 * <br>
 * This class contains all caracteristics of a card : value, points, image, color,
 * boolean bout, state, owner, boolean ecarted.
 **/
public class Card
{
	/* Private attributes */
	private int value;
	private float points;
	private JLabel image;
	private int color; /* CLUB, DIAMOND, HEART, SPADE, TRUMP or EXCUSE */
	private boolean bout;
	private int state; /* NON_DEALED, IN_HAND, PLAYED, ECARTED or TO_DOG */
	private Player owner;
	
	
	/**
	 * Checks if a card equals another
	 * @param another card to compare to
	 * @return boolean set at true if cards are equals, false otherwise
	 **/
	public boolean equals(Card another)
	{
		return (getValue() == another.getValue() && getColor() == another.getColor());
	}
	
	/**
	 * Puts a card in string format
	 * @return a string like "Ace of Club" (or "As de Carreau") or "2 of Diamond" or "12" (for a trump)
	 **/
	public String toString ()
	{
		String s = new String();
		
		switch (getColor())
		{
		/* Excuse */
		case TaroTux.EXCUSE :
			s = TaroTux.getMessage("Card.excuse");
		break;
		/* Trumps */
		case TaroTux.TRUMP :
			if(value == 1)
				s = TaroTux.getMessage("Card.petit");
			else
				s = String.valueOf(value);
		break;
		/* Other cards */
		default :
			/* Value */
			switch (getValue())
			{
			case TaroTux.ACE :
				s = TaroTux.getMessage("Card.ace");
			break;
			case TaroTux.JACK :
				s = TaroTux.getMessage("Card.jack");
			break;
			case TaroTux.KNIGHT :
				s = TaroTux.getMessage("Card.knight");
			break;
			case TaroTux.QUEEN :
				s = TaroTux.getMessage("Card.queen");
			break;
			case TaroTux.KING :
				s = TaroTux.getMessage("Card.king");
			break;
			default :
				s = String.valueOf(value);
			}
		s = s + " " + TaroTux.getMessage("Card.of") + " ";
		
		/* Color */
		s += getColorName();
		}
		return(s);
	}
	
	/**
	 * Checks if a card is higher than another one
	 * @param another card to compare to
	 * @return boolean set at true if the first card is higher than the another one (parameter)
	 */
	public boolean higher(Card another)
	{
		return(getValue() >= another.getValue());
	}
	
	/**
	 * Gets the color name
	 * @return name of the color of the card
	 **/
	public String getColorName()
	{
		switch(getColor())
		{
		case TaroTux.CLUB :
			return(TaroTux.getMessage("Card.club"));
		case TaroTux.DIAMOND :
			return(TaroTux.getMessage("Card.diamond"));
		case TaroTux.SPADE :
			return(TaroTux.getMessage("Card.spade"));
		case TaroTux.HEART :
			return(TaroTux.getMessage("Card.heart"));
		case TaroTux.TRUMP :
			return(TaroTux.getMessage("Card.trump"));
		default :
			return(TaroTux.getMessage("Card.excuse"));
		}
	}
	
	
	/* Get/Set methods */
	
	/* Value */
	
	/**
	 * Sets the value
	 * @param value of the card
	 **/
	public void setValue(int value) throws PropertyVetoException
	{
		if((value < 0) || ((value > 21) && (color == TaroTux.TRUMP)) || ((value > TaroTux.KING) && (color != TaroTux.TRUMP)))
			throw new PropertyVetoException("Invalid value!", new PropertyChangeEvent((Object)this, "value", new Integer(this.value), new Integer(value)));
		else
			this.value = value;
	}
	
	/**
	 * Gets the value
	 * @return value of the card
	 **/
	public int getValue()
	{
		return(value);
	}
	
	/* Points */
	
	/**
	 * Sets the points
	 * @param points of the card
	 **/
	public void setPoints(float points)
	{
		this.points = points;
	}
	
	/**
	 * Gets the value
	 * @return value of the card
	 **/
	public float getPoints()
	{
		return(points);
	}
	
	/* Image */
	
	/**
	 * Sets the image
	 * @param image of the card
	 **/
	public void setImage(Icon image)
	{
		this.image = new JLabel(image);
	}
	
	/**
	 * Gets the image
	 * @return image of the card
	 **/
	public JLabel getImage()
	{
		return(image);
	}
	
	/* Color */
	
	/**
	 * Sets the color
	 * @param color of the card
	 **/
	public void setColor(int color) throws PropertyVetoException
	{
		if((color != TaroTux.CLUB) && (color != TaroTux.DIAMOND) && (color != TaroTux.HEART) && (color != TaroTux.SPADE) && (color != TaroTux.TRUMP) && (color != TaroTux.EXCUSE))
			throw new PropertyVetoException("Invalid color!", new PropertyChangeEvent((Object)this, "color", new Integer(this.color), new Integer(color)));
		else
			this.color = color;
	}
	
	/**
	 * Gets the color
	 * @return color of the card
	 **/
	public int getColor()
	{
		return(color);
	}
	
	/* Bout */
	
	/**
	 * Sets the bout boolean
	 * @param bout true if the card is a bout
	 **/
	public void setBout(boolean bout)
	{
		this.bout = bout;
	}
	
	/**
	 * Gets the boolean bout
	 * @return true if card is a bout, false otherwise
	 **/
	public boolean isBout()
	{
		return(bout);
	}
	
	/* State */
	
	/**
	 * Sets the state
	 * @param state of the card
	 **/
	public void setState(int state) throws PropertyVetoException
	{
		if((state != TaroTux.NON_DEALED) && (state != TaroTux.IN_HAND) && (state != TaroTux.PLAYED) && (state != TaroTux.ECARTED) && (state != TaroTux.TO_DOG))
			throw new PropertyVetoException("Invalid state!", new PropertyChangeEvent((Object)this, "state", new Integer(this.state), new Integer(state)));
		else
			this.state = state;
	}
	
	/**
	 * Gets the state
	 * @return state of the card
	 **/
	public int getState()
	{
		return(state);
	}
	
	/* Owner */
	
	/**
	 * Sets the owner
	 * @param owner of the card
	 **/
	public void setOwner(Player owner)
	{
		this.owner = owner;
	}
	
	/**
	 * Gets the owner
	 * @return owner of the card
	 **/
	public Player getOwner()
	{
		return(owner);
	}
}

