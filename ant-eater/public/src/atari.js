// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Names of the addresses the game uses. The port keeps every variable where the original keeps it,
// so that its memory can be compared byte for byte with the cartridge's.

// zero page
export const MXLOC = 0x80, MYLOC = 0x88, ROUND = 0x90, EGGS = 0x92, SCORE1 = 0x93, BONUS = 0x99, ANTS = 0x9d, DTVOL = 0x9f;
export const SCRN = 0xb0, TINKTIME = 0xb2, EXSCRN = 0xb3, EYSCRN = 0xb4, EGGFLAG = 0xb5, EGGX = 0xb6, EGGY = 0xb7, EGGTIME = 0xb8;
export const ROCKX = 0xb9, ROCKY = 0xba, ROCKTIME = 0xbb, CBFLAG = 0xbc, CUBE = 0xbd, DLVAR = 0xbf;
export const TEMP1 = 0xc0, TEMP2 = 0xc1, TEMP3 = 0xc2, TEMP4 = 0xc3, XLOC = 0xc4, YLOC = 0xc5, ANTROT = 0xc6;
export const XVEC = 0xc7, YVEC = 0xc8, XSCRN = 0xc9, YSCRN = 0xca, AMYSAVE = 0xcb, AMXSAVE = 0xcc, AMOFF = 0xcd, AMFLAG = 0xce;
export const EXLOC = 0xd0, EYLOC = 0xd3, EATROT = 0xd6, EXVEC = 0xd9, EYVEC = 0xdc, EMODE = 0xdf, ETEMP = 0xe2;
export const PTURN = 0xf0, VBIDEL = 0xf1, VBRYTH = 0xf2, NEWSCRN = 0xf3, ANTX = 0xf5, EATOVER = 0xf6, ANTOVER = 0xf7, ANTSPEED = 0xf8;
export const STEMP = 0xf9, DEMOFLAG = 0xfa, RECORD = 0xfb, BONENABLE = 0xfc, VBENABLE = 0xfd, VBIPL = 0xfe;

// operating system variables and shadows
export const DLBASE = 0x0230, DMACTL = 0x022f, PRIOR = 0x026f, CHBASE = 0x02f4, COLORS = 0x02c0;
export const TIMER2 = 0x021a, TIMER3 = 0x021c, TIMER3FLAG = 0x022a;
export const LEVEL = 0x0569, HSCORE = 0x05c0, PLAYER = 0x05e0;

// screens and players
export const STATUS = 0x0600, TITLESCREEN = 0x1000, SC2BASE = 0x1840, SCBASE = 0x1c40;
export const MBASE = 0x2300, PLR0 = 0x2400, FONT = 0x2a00;
export const RAM_SIZE = 0x3000;

// hardware and input, read through the environment
export const STICK = 0x0278, STRIG = 0x0284, CONSOL = 0xd01f, RANDOM = 0xd20a;
export const M0PL = 0xd008, P0PL = 0xd00c, P0PF = 0xd004;

export const TOP = 0x38;
