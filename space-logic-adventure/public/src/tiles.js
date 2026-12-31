// SPDX-FileCopyrightText: 2017 Jakub Młokosiewicz (tileset.hpp, main.cpp, level.cpp)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript translation)
// SPDX-License-Identifier: MIT
//
// Where each shape is in tileset.png, and where each tile of a level goes on the window.

const f = Math.fround;

// x, y, width, height in assets/tileset.png
const SPRITES = {
  vertical: [248, 0, 76, 56], // metalTileConnectStraight_NE
  verticalOpenedTop: [292, 112, 72, 54], // metalTileConnectEnd_SE
  verticalOpenedBottom: [144, 112, 72, 54], // metalTileConnectEnd_NE
  horizontal: [152, 56, 76, 56], // metalTileConnectStraight_NW
  horizontalOpenedLeft: [375, 56, 72, 54], // metalTileConnectEnd_NW
  horizontalOpenedRight: [303, 56, 72, 54], // metalTileConnectEnd_SW
  upRight: [72, 112, 72, 56], // metalTileConnectCornerInner_SE
  leftUp: [0, 56, 76, 54], // metalTileConnectCornerInner_NW
  downRight: [400, 0, 76, 54], // metalTileConnectCornerInner_SW
  leftDown: [0, 112, 72, 56], // metalTileConnectCornerInner_NE
  closedTop: [76, 56, 76, 54], // metalTileConnectSide_SW
  closedRight: [216, 112, 76, 55], // metalTileConnectSide_NE
  closedBottom: [324, 0, 76, 55], // metalTileConnectSide_NW
  closedLeft: [364, 112, 76, 55], // metalTileConnectSide_SE
  all: [228, 56, 75, 54], // metalTileConnectCenter_NE
  fenceTopRight: [78, 168, 36, 58], // metalFenceCorner_SW
  fenceBottomLeft: [114, 168, 36, 58], // metalFenceCorner_NW
  hero0: [217, 0, 31, 47], // astronaut_NE
  hero1: [124, 0, 31, 47], // astronaut_SE
  hero2: [155, 0, 31, 47], // astronaut_SW
  hero3: [186, 0, 31, 47], // astronaut_NW
  ship: [0, 168, 78, 58], // spaceCraft3_NE
};

export const spriteOf = (look) => SPRITES[look];

// The shift of each shape from the corner of its cell.
const SHIFT = {
  downRight: [0, 2], upRight: [4, 0], horizontalOpenedRight: [4, 2], verticalOpenedTop: [4, 0],
  verticalOpenedBottom: [0, 2], closedRight: [0, 2], closedBottom: [0, 2], all: [1, 1], fenceTopRight: [38, -8],
  fenceBottomLeft: [2, -7], hero0: [20, -8], hero1: [20, -8], hero2: [20, -8], hero3: [20, -8],
};

export function isometric(column, row, look) {
  const [dx, dy] = SHIFT[look] ?? [0, 0];
  const x = (column - row) * 38;
  const y = f(f((column + row) / f(1.43)) * 38);
  return { x: f(x + dx), y: f(y + dy) };
}

// The tiles of a level, from the back to the front, and the shift that centres them on a window.
export function placeLevel(level, width, height) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const include = (x, y, look) => {
    const [, , w, h] = SPRITES[look];
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, f(x + w));
    bottom = Math.max(bottom, f(y + h));
  };
  const tiles = [...level.map.values()].map((field) => {
    const { x, y } = isometric(field.column, field.row, field.look);
    include(x, y, field.look);
    const fences = [];
    if (field.func === 'finish') include(x, y, 'ship');
    else if (field.fenced) {
      for (const look of ['fenceTopRight', 'fenceBottomLeft']) {
        const fence = { look, ...isometric(field.column, field.row, look) };
        include(fence.x, fence.y, look);
        fences.push(fence);
      }
    }
    return { field, x, y, fences };
  });
  return {
    tiles,
    x: f(f(f(width - f(right - left)) / 2) - left),
    y: f(f(f(height - f(bottom - top)) / 2) - top),
  };
}
