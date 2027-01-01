/* 
 * Copyright (C) 2003 Tim Martin
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 59 Temple Place - Suite 330, Boston, MA 02111-1307, USA
 */


#ifndef LANDVALUE_H
#define LANDVALUE_H

#include "map.h"
#include "tiles.h"

int government_calculate_onelandvalue(map_t *map, tiles_t *tiles, int x, int y);
int government_calculate_landvalues(map_t *map, tiles_t *tiles);
void government_enable_landvalue_cache(map_t *map);

void government_disable_landvalue_cache(void);


#endif /* LANDVALUE_H */
