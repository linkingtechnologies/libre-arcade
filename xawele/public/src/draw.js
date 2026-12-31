// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Paints the items of the board the way Tk's canvas does, in its own 670 by 230 units.

export const WIDTH = 670;
export const HEIGHT = 230;

function drawItem(context, item) {
  const [x1, y1, x2, y2] = item.coords;
  if (item.type === 'text') {
    context.fillStyle = item.fill;
    context.font = 'bold 13px Helvetica, Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(item.text, x1, y1 + 1);
    return;
  }
  context.beginPath();
  if (item.type === 'oval') context.ellipse((x1 + x2) / 2, (y1 + y2) / 2, (x2 - x1) / 2, (y2 - y1) / 2, 0, 0, 2 * Math.PI);
  else context.rect(x1, y1, x2 - x1, y2 - y1);
  if (item.fill) {
    context.fillStyle = item.fill;
    context.fill();
  }
  context.strokeStyle = item.outline;
  context.lineWidth = item.width;
  context.stroke();
}

export function drawItems(context, items) {
  context.fillStyle = 'chocolate';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  for (const item of items) drawItem(context, item);
}
