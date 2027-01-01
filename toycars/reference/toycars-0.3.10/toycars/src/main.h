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
 *  Created by Ruben Henner Zilibowitz on 16/08/06.
 */

#ifdef HAVE_CONFIG_H
#include "config.h"
#endif

Tileset* loadTileset(const char* tilesetFilename, short border = 0, short seperation = 0, bool blend = false);
void readPointsFromString(const char* str, Tuple* points, short& count);
