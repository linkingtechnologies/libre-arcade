const COLORS = ['#3478c8','#d04a47','#5aa55a','#d39832','#885ab3','#2ba6a0','#b66d31'];
export class Renderer {
  constructor(canvas) { this.canvas=canvas; this.ctx=canvas.getContext('2d'); this.w=256; this.h=240; }
  // The original draws the city sideways on the phone's upright screen (ground on the left, plane moving down), to be played with
  // the phone turned. Here the playfield is turned back: original pixel (x,y) is shown at (y, 240-x). Rules keep original coordinates.
  clear(bg='#c5c5c5') { const c=this.ctx; c.fillStyle=bg; c.fillRect(0,0,this.w,this.h); }
  startup() {
    const c=this.ctx; this.clear('#c5c5c5'); c.fillStyle='#008080'; c.fillRect(32,0,192,240);
    c.fillStyle='#000080'; c.textAlign='center'; c.font='bold 22px monospace'; c.fillText('BOMBER',128,125);
  }
  title(g, strings) {
    const c=this.ctx; this.clear('#c5c5c5');
    c.fillStyle='#008080'; c.fillRect(32,0,192,240);
    c.textAlign='center'; c.textBaseline='alphabetic'; c.fillStyle='#000080'; c.font='bold 18px monospace'; c.fillText('BOMBER',128,30);
    c.font='12px monospace'; c.fillText(strings.originalBy,128,50); c.fillText('JOSEPH DUFFY',128,70); c.fillText(strings.adaptationBy,128,90); c.fillText('JUAN J LUNA',128,110);
    c.textAlign='left'; c.fillText(`${strings.score}: ${g.score}`,42,132); c.fillText(`${strings.landings}: ${g.landings}`,42,152); c.fillText(`${strings.hiscore}: ${g.scoreRecord}`,42,172);
    c.textAlign='center'; c.fillText(strings.press,128,210);
  }
  game(g, bg='#c5c5c5') {
    const c=this.ctx; this.clear(bg);
    c.fillStyle='#000'; c.fillRect(0,216,256,8);
    for (let row=0; row<26; row++) {
      const h=g.buildingHeights[row];
      for (let x=0; x<h; x++) this.block(24+row*8,208-x*8,g.buildingColours[row],x===h-1?g.buildingCaps[row]:0);
    }
    this.plane(g.planeY*8,208-g.planeX*8,g.planeFrame||0);
    if (g.bombStatus) this.bomb(g.bombY*8,208-g.bombX*8);
  }
  block(x,y,color,cap) {
    const c=this.ctx; c.fillStyle=COLORS[color%COLORS.length]; c.fillRect(x,y,8,8);
    c.fillStyle='#0005'; c.fillRect(x+1,y+1,1,6); c.fillRect(x+1,y+6,6,1);
    c.fillStyle='#fff6'; if(cap===1)c.fillRect(x+2,y,4,1); else if(cap===2){c.fillRect(x+3,y,2,2);} else if(cap===3){c.fillRect(x+1,y,2,2);c.fillRect(x+5,y+1,2,1);} else c.fillRect(x+1,y,6,1);
  }
  plane(x,y,frame) {
    const c=this.ctx; c.save(); c.translate(x,y);
    c.fillStyle=frame?'#8b1e1e':'#e8e8e8'; c.fillRect(2,3,19,3); c.fillRect(1,0,3,4); c.fillRect(9,5,7,3);
    c.fillStyle='#222'; c.fillRect(20,3,3,3); c.fillRect(15,3,3,1); c.restore();
  }
  bomb(x,y){const c=this.ctx;c.fillStyle='#111';c.beginPath();c.arc(x+4,y+4,3,0,Math.PI*2);c.fill();c.fillStyle='#eee';c.fillRect(x+3,y,2,2);}
  black() { this.clear('#000'); }
}
