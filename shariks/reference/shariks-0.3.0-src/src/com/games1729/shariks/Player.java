/*
 *  Copyright 2003-2014  Mikhail Kryshen <mikhail@kryshen.net>
 *
 *  This program is free software: you can redistribute it and/or modify
 *  it under the terms of the GNU General Public License as published by
 *  the Free Software Foundation, either version 3 of the License, or
 *  (at your option) any later version.
 *
 *  This program is distributed in the hope that it will be useful,
 *  but WITHOUT ANY WARRANTY; without even the implied warranty of
 *  MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *  GNU General Public License for more details.
 *
 *  You should have received a copy of the GNU General Public License
 *  along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */

package com.games1729.shariks;

import java.awt.*;

public class Player extends Sharik {
    final static int NORTH = 0;
    final static int NORTHEAST = 1;
    final static int EAST = 2;
    final static int SOUTHEAST = 3;
    final static int SOUTH = 4;
    final static int SOUTHWEST = 5;
    final static int WEST = 6;
    final static int NORTHWEST = 7;

    //final static float DRIVING_FORCE = 12f;
    final static float DRIVING_FORCE = 18f;
    final static float P_DRIVING_FORCE = DRIVING_FORCE / (float)Math.sqrt(2d);
    //final static float MASS = 30000f;
    final static float MASS = 34000f;
    final static float RADIUS = 12f;

    private int orientation = NORTH;

    private String name;

//     public Player(final Field field) {
// 	this(field, Color.GRAY, "Anonymous");
//     }
    
    public Player(final Field field, final Color color, String name) {
	super(field);

	this.m = MASS;
	this.r = RADIUS;

	this.name = name;

	look = new DefaultSharikLook(color);
    }

    public String getName() {
	return name;
    }

    protected int getDirection() {
	return -1;
    }    

    int getOrientation() {
	return orientation;
    }

    void start() {}
    void stop() {}

    Vector2D getDrivingForce() {
	Vector2D f = super.getDrivingForce();

	//// TEST: ���������� � ������ ����.
	//f.add(0.01f * (field.width / 2f - getX()),
	//      0.01f * (field.height / 2f - getY()));

	int direction = getDirection();	
	if (direction < 0) return f;
	
	orientation = direction;

	switch (direction) {
	case NORTH:
	    f.add(0f, -DRIVING_FORCE);
	    break;
	case NORTHEAST:
	    f.add(P_DRIVING_FORCE, -P_DRIVING_FORCE);
	    break;
	case EAST:
	    f.add(DRIVING_FORCE, 0f);
	    break;
	case SOUTHEAST:
	    f.add(P_DRIVING_FORCE, P_DRIVING_FORCE);
	    break;
	case SOUTH:
	    f.add(0f, DRIVING_FORCE);
	    break;
	case SOUTHWEST:
	    f.add(-P_DRIVING_FORCE, P_DRIVING_FORCE);
	    break;
	case WEST:
	    f.add(-DRIVING_FORCE, 0f);
	    break;
	case NORTHWEST:
	    f.add(-P_DRIVING_FORCE, -P_DRIVING_FORCE);
	    break;
	}

	return f;
    }
}
