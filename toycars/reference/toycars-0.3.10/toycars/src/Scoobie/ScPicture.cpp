/*
	Copyright (C) 2005 by Ruben Henner Zilibowitz <rzilibowitz@users.sourceforge.net>
	Part of the Toy Cars Project http://toycars.sourceforge.net

	This program is free software; you can redistribute it and/or modify
	it under the terms of the license.
	This program is distributed in the hope that it will be useful,
	but WITHOUT ANY WARRANTY.

	See the COPYING file for more details.
*/

/*
 *  ScPicture.cpp
 *  Scoobie
 *
 *  Created by Ruben Henner Zilibowitz on 11/12/04.
 *
 */

#include "ScPicture.h"

ScPicture::ScPicture(const ScRect& inBounds, short border, const ScPixelData& pixelData)
	:	ScPanel(inBounds),
		image(border, pixelData),
		imageWidth(pixelData.width - 2*border),
		imageHeight(pixelData.height - 2*border)
{
}
	
void ScPicture::doDraw()
{
	glColor4ub(255, 255, 255, 255);
	glPushMatrix();
	glTranslated(bounds.left, bounds.bottom, 1.0);
	glScaled(	(bounds.right - bounds.left) / imageWidth,
				(bounds.top - bounds.bottom) / imageHeight,
				1.0);
	image.draw(0, 0);
	glPopMatrix();
}
