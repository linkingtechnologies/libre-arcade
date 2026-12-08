// SPDX-FileCopyrightText: 2009 Roman Belov (drawing calls of src/draw.c, Caph 1.1, OpenGL renderer)
// SPDX-FileCopyrightText: 2007-2010 VMware, Inc. (rules transcribed from Mesa 22.3.6: llvmpipe's line and triangle
//   set-up, rasterization, interpolation and blending; draw's clipping. MIT licence, THIRD_PARTY_NOTICES.md)
// SPDX-FileCopyrightText: 1999-2005 Brian Paul (matrix arithmetic of Mesa's m_matrix.c, MIT licence)
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors (JavaScript renderer)
// SPDX-License-Identifier: GPL-3.0-or-later AND MIT
//
// draw.c's OpenGL renderer, drawn into a 1024×768 RGBA framebuffer by the rules of the OpenGL implementation the
// original was compared against: Mesa 22.3's llvmpipe (docs/m2/RENDERER.md). Only what Caph's draw.c uses:
//
//   clear()                  the paper: a textured quad, nearest sampling, repeat, no blending (draw_clear)
//   scale(xs, ys)            glLoadIdentity + glScalef (draw_scale)
//   line(x1, y1, x2, y2, c)  GL_LINES of width 2, 3 or 4, colour and blending by style code (draw_line)
//   brush(sx, sy, px, py, c) the brush texture on a rotated 32×32 quad, GL_MODULATE, blended (draw_brush)
//   overlay(r, g, b, a)      a translucent full-map quad (draw_fade, draw_fail, draw_time)
//
// Every float operation is rounded to single precision where the implementation computes in float: the vertex
// transform (Mesa's matrix code and its fixed-function vertex program), the line set-up (lp_setup_line.c), the
// triangle set-up (lp_setup_tri.c, lp_state_setup.c) and the interpolation (lp_bld_interp.c). Coverage is decided in
// 1/256-pixel fixed point with llvmpipe's edge functions and fill rule, blending in 8 bits as llvmpipe does.

const f = Math.fround;
const F_HALF = f(0.5);
const FIXED_ONE = 256;

// ---- float helpers ---------------------------------------------------------------------------------------------------

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

// fma in single precision: a * b + c rounded once (llvm.fmuladd lowered to an FMA instruction). Exact when a * b
// fits a double exactly (always so here: one factor is a small integer or the other has few bits).
function fma32(a, b, c) {
  const p = a * b;
  const s = p + c;
  const r = f(s);
  if (r === s) return r;
  const bb = s - p;
  const err = (p - (s - bb)) + (c - bb);
  if (err === 0) return r;
  // s is the double nearest to the exact sum; only when s is exactly halfway between two floats can rounding s
  // differ from rounding the exact value.
  const lo = r < s ? r : nextDown(r);
  const hi = r < s ? nextUp(r) : r;
  if (s - lo !== hi - s) return r;
  return err > 0 ? hi : lo;
}

function nextUp(x) {
  f32[0] = x;
  if (x === 0) { u32[0] = 1; return f32[0]; }
  u32[0] += x > 0 ? 1 : -1;
  return f32[0];
}

function nextDown(x) {
  return -nextUp(-x);
}

// util_iround() on x86-64 (not the x87 path): (int)(f + 0.5f), or (int)(f - 0.5f) for negative values
function iroundAway(x) {
  return x >= 0 ? Math.trunc(f(x + F_HALF)) : Math.trunc(f(x - F_HALF));
}

// _mm_cvtps_epi32: round half to even
function iroundEven(x) {
  const r = Math.round(x);
  if (Math.abs(x - Math.trunc(x)) === 0.5) return 2 * Math.round(x / 2);
  return r;
}

const floorf = Math.floor;

// ---- matrices (column-major Float32Array(16), Mesa's m_matrix.c arithmetic) -------------------------------------------

function identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

// matmul4(product, a, b): P(i,j) = ai0*B(0,j) + ai1*B(1,j) + ai2*B(2,j) + ai3*B(3,j), left to right in float
function matmul4(a, b) {
  const p = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    const ai0 = a[i], ai1 = a[4 + i], ai2 = a[8 + i], ai3 = a[12 + i];
    for (let j = 0; j < 4; j++) {
      p[4 * j + i] = f(f(f(f(ai0 * b[4 * j]) + f(ai1 * b[4 * j + 1])) + f(ai2 * b[4 * j + 2])) + f(ai3 * b[4 * j + 3]));
    }
  }
  return p;
}

// _math_matrix_translate
function translate(m, x, y, z) {
  m[12] = f(f(f(f(m[0] * x) + f(m[4] * y)) + f(m[8] * z)) + m[12]);
  m[13] = f(f(f(f(m[1] * x) + f(m[5] * y)) + f(m[9] * z)) + m[13]);
  m[14] = f(f(f(f(m[2] * x) + f(m[6] * y)) + f(m[10] * z)) + m[14]);
  m[15] = f(f(f(f(m[3] * x) + f(m[7] * y)) + f(m[11] * z)) + m[15]);
}

// _math_matrix_scale
function scaleMatrix(m, x, y, z) {
  for (let i = 0; i < 4; i++) {
    m[i] = f(m[i] * x);
    m[4 + i] = f(m[4 + i] * y);
    m[8 + i] = f(m[8 + i] * z);
  }
}

// ---- the renderer -----------------------------------------------------------------------------------------------------

export class GLRenderer {
  // paper, brush: decoded images ({ width, height, channels, data }, public/src/png.mjs)
  constructor({ width = 1024, height = 768, paper, brush, mapW = 1024, mapH = 768 } = {}) {
    this.W = width;
    this.H = height;
    this.fb = new Uint8ClampedArray(width * height * 4);
    this.paper = paper ? toRgba(paper) : null;
    // draw_load_bs() keeps the brush's alpha as it is for OpenGL (the < 16 cut is the software renderer's)
    this.brushTex = brush ? toRgba(brush) : null;
    this.mapW = mapW; // the background and overlay quads are map-sized (draw_clear reads map_w/map_h)
    this.mapH = mapH;
    // draw_init(): the projection matrix of the window
    const w = f(width), h = f(height);
    this.proj = new Float32Array([f(2 / w), 0, 0, 0, 0, f(-2 / h), 0, 0, 0, 0, 0, 0, -1, 1, -1, 1]);
    this.modelview = identity();
    // the viewport transform of the state tracker for a window drawn top-down (st_update_viewport, Y_0_TOP)
    this.vpScaleX = f(0.5 * width);
    this.vpTransX = f(0.5 * width);
    this.vpScaleY = f(-0.5 * height);
    this.vpTransY = f(height - f(0.5 * height));
    this.bottomEdgeRule = 1; // st_atom_rasterizer: Y_0_TOP framebuffer
    this.texCoord = [0, 0]; // the current texture coordinate (glTexCoord2f), which the next glVertex takes
    this.blendTables = new Map();
  }

  // ---- vertex processing ---------------------------------------------------------------------------------------------

  // The fixed-function vertex program: position = MVP * (x, y, 0, 1) as MUL + MAD (fmul then fadd, ffma is lowered).
  clipCoords(mvp, x, y) {
    const out = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      let t = f(x * mvp[c]);
      t = f(f(y * mvp[4 + c]) + t);
      t = f(f(0 * mvp[8 + c]) + t);
      t = f(f(1 * mvp[12 + c]) + t);
      out[c] = t;
    }
    return out;
  }

  // draw_llvm's viewport stage: 1/w (a division), then x * (1/w) * scale + translate with fmuladd
  toWindow(c) {
    const oow = f(1 / c[3]);
    const nx = f(c[0] * oow);
    const ny = f(c[1] * oow);
    return [fma32(nx, this.vpScaleX, this.vpTransX), fma32(ny, this.vpScaleY, this.vpTransY)];
  }

  project(mvp, x, y) {
    return this.toWindow(this.clipCoords(mvp, x, y));
  }

  // projection × modelview, kept while the modelview is the same array (scale() and brush() put a new one in place)
  mvp() {
    if (this.mvpOf !== this.modelview) {
      this.mvpCache = matmul4(this.proj, this.modelview);
      this.mvpOf = this.modelview;
    }
    return this.mvpCache;
  }

  // ---- draw.c ---------------------------------------------------------------------------------------------------------

  scale(xs, ys) {
    this.modelview = identity();
    scaleMatrix(this.modelview, f(xs), f(ys), 1);
  }

  clear(mapW = this.mapW, mapH = this.mapH) {
    this.mapW = mapW;
    this.mapH = mapH;
    // glColor4f(1, 1, 1, 1); bound to the paper; no blending. GL_MODULATE with white keeps the texel.
    if (!this.paper) {
      this.fb.fill(255);
      return;
    }
    // The paper's pixels depend only on the map size and the modelview (the current texture coordinate is always
    // (0, 0) here), so the frame keeps a copy and draws it again while they stay the same.
    const key = `${mapW},${mapH},${this.modelview.join()},${this.texCoord.join()}`;
    if (this.bgKey !== key) {
      this.coverage = new Uint8Array(this.W * this.H);
      const mw = f(this.mapW), mh = f(this.mapH);
      this.quad([[0, 0], [mw, 0], [mw, mh], [0, mh]], [this.texCoord, [1, 0], [1, 1], [0, 1]],
        { r: 255, g: 255, b: 255, a: 255 }, this.paper, false);
      this.bgFull = this.coverage.every((c) => c === 1);
      this.bgMask = this.bgFull ? null : this.coverage;
      this.bgImage = this.fb.slice();
      this.coverage = null;
      this.bgKey = key;
    } else if (this.bgFull) {
      this.fb.set(this.bgImage);
    } else {
      for (let i = 0, n = this.W * this.H; i < n; i++) {
        if (!this.bgMask[i]) continue;
        const o = 4 * i;
        this.fb[o] = this.bgImage[o]; this.fb[o + 1] = this.bgImage[o + 1];
        this.fb[o + 2] = this.bgImage[o + 2]; this.fb[o + 3] = this.bgImage[o + 3];
      }
    }
    this.texCoord = [0, 0];
  }

  line(x1, y1, x2, y2, col) {
    if (Number.isNaN(x1) || Number.isNaN(y1) || Number.isNaN(x2) || Number.isNaN(y2)) return;
    const s = lineStyle(col);
    const mvp = this.mvp();
    const c1 = this.clipCoords(mvp, f(x1), f(y1));
    const c2 = this.clipCoords(mvp, f(x2), f(y2));
    const m1 = clipMask(c1), m2 = clipMask(c2);
    if (m1 & m2) return; // both ends beyond the same plane: culled
    let v1, v2;
    if (!(m1 | m2)) {
      v1 = this.toWindow(c1);
      v2 = this.toWindow(c2);
    } else {
      // draw_pipe_clip.c, do_clip_line(): the ends outside move along the line to the planes they cross
      let t0 = 0, t1 = 0;
      for (let plane = 0; plane < 4; plane++) {
        if (!((m1 | m2) & (1 << plane))) continue;
        const dp0 = clipDist(c1, plane), dp1 = clipDist(c2, plane);
        if (!Number.isFinite(dp0) || !Number.isFinite(dp1)) return;
        if (dp1 < 0) t1 = Math.max(t1, f(dp1 / f(dp1 - dp0)));
        if (dp0 < 0) t0 = Math.max(t0, f(dp0 / f(dp0 - dp1)));
        if (f(t0 + t1) >= 1) return;
      }
      v1 = m1 ? this.clipToWindow(lerpClip(t0, c1, c2)) : this.toWindow(c1);
      v2 = m2 ? this.clipToWindow(lerpClip(t1, c2, c1)) : this.toWindow(c2);
    }
    this.rasterLine(v1, v2, s.width, s.color, s.blend);
  }

  // draw_pipe_clip.c, interp(): a clipped vertex's window position is computed in C, pos * oow * scale + trans
  clipToWindow(c) {
    const oow = f(1 / c[3]);
    return [f(f(f(c[0] * oow) * this.vpScaleX) + this.vpTransX), f(f(f(c[1] * oow) * this.vpScaleY) + this.vpTransY)];
  }

  brush(sx, sy, px, py, col) {
    if (!this.brushTex) return;
    const c = brushColor(col);
    const saved = this.modelview;
    const m = Float32Array.from(saved);
    translate(m, f(sx), f(sy), 0);
    translate(m, 0, 32, 0);
    const dx = f(sx - px);
    const dy = f(sy - py);
    const len = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
    if (len > f(0.001)) {
      const ux = f(dx / len);
      const uy = f(dy / len);
      const mx = new Float32Array([ux, uy, 0, 0, uy, -ux, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      this.modelview = matmul4(m, mx);
    } else {
      this.modelview = m;
    }
    translate(this.modelview, 0, -32, 0);
    this.quad([[0, 0], [32, 0], [32, 32], [0, 32]], [this.texCoord, [1, 0], [1, 1], [0, 1]], c, this.brushTex, true);
    this.texCoord = [0, 0];
    this.modelview = saved;
  }

  overlay(r, g, b, alpha) {
    // glColor4f(r, g, b, alpha), no texture, blended over the map-sized quad
    const a = Math.min(1, Math.max(0, f(alpha)));
    const col = { r: floatToUnorm8(f(r)), g: floatToUnorm8(f(g)), b: floatToUnorm8(f(b)), a: floatToUnorm8(f(a)) };
    const mw = f(this.mapW), mh = f(this.mapH);
    this.quad([[0, 0], [mw, 0], [mw, mh], [0, mh]], null, col, null, true);
  }

  // ---- primitives -----------------------------------------------------------------------------------------------------

  // GL_QUADS → triangles (0, 1, 2) and (0, 2, 3): the split the oracle shows (docs/m2/RENDERER.md). On the paper the
  // diagonal decides which texel row the float ties (rows where (y + 0.5) * 2/3 is an integer) land on.
  quad(pos, tc, col, tex, blend) {
    const mvp = this.mvp();
    const v = pos.map(([x, y], i) => {
      const c = this.clipCoords(mvp, f(x), f(y));
      const [wx, wy] = this.toWindow(c);
      return { c, mask: clipMask(c), x: wx, y: wy, s: tc ? f(tc[i][0]) : 0, t: tc ? f(tc[i][1]) : 0 };
    });
    this.clippedTriangle(v[0], v[1], v[2], col, tex, blend);
    this.clippedTriangle(v[0], v[2], v[3], col, tex, blend);
  }

  // draw_pipe_clip.c: clip_tri() and do_clip_tri(), the polygon clipped plane by plane (Sutherland-Hodgman, with
  // Mesa's choice of interpolation direction), then emit_poly()'s fan (v[i-1], v[i], v[0]) with the provoking vertex
  // last. Only a brush near the edge of the screen gets here.
  clippedTriangle(v0, v1, v2, col, tex, blend) {
    let clipmask = v0.mask | v1.mask | v2.mask;
    if (!clipmask) return this.triangle(v0, v1, v2, col, tex, blend);
    if (v0.mask & v1.mask & v2.mask) return;
    let inl = [v0, v1, v2];
    for (let plane = 0; plane < 4 && inl.length >= 3; plane++) {
      if (!(clipmask & (1 << plane))) continue;
      const n = inl.length;
      const out = [];
      let prev = inl[0];
      let dpPrev = clipDist(prev.c, plane);
      if (!Number.isFinite(dpPrev)) return;
      for (let i = 1; i <= n; i++) {
        const vert = inl[i % n];
        const dp = clipDist(vert.c, plane);
        if (!Number.isFinite(dp)) return;
        let differentSign;
        if (dpPrev >= 0) {
          out.push(prev);
          differentSign = dp < 0;
        } else differentSign = !(dp < 0);
        if (differentSign) {
          const denom = f(dp - dpPrev);
          let nv;
          if (dp < 0) {
            nv = -dp < dpPrev ? this.clipInterp(f(dp / denom), vert, prev) : this.clipInterp(f(-dpPrev / denom), prev, vert);
          } else {
            nv = -dpPrev < dp ? this.clipInterp(f(-dpPrev / denom), prev, vert) : this.clipInterp(f(dp / denom), vert, prev);
          }
          out.push(nv);
        }
        prev = vert;
        dpPrev = dp;
      }
      inl = out;
      clipmask &= ~(1 << plane);
    }
    for (let i = 2; i < inl.length; i++) this.triangle(inl[i - 1], inl[i], inl[0], col, tex, blend);
  }

  // draw_pipe_clip.c, interp(dst, t, out, in): clip position and texture coordinates out + t * (in - out); the window
  // position from the new clip position, in C
  clipInterp(t, out, inn) {
    const c = lerpClip(t, out.c, inn.c);
    const [x, y] = this.clipToWindow(c);
    return { c, mask: 0, x, y, s: f(out.s + f(t * f(inn.s - out.s))), t: f(out.t + f(t * f(inn.t - out.t))) };
  }

  triangle(v0, v1, v2, col, tex, blend) {
    // calc_fixed_position, SSE path: (v - 0.5) * 256, rounded half to even
    const snap = (a) => iroundEven(f(f(a - F_HALF) * FIXED_ONE));
    let p = [v0, v1, v2];
    let x = p.map((q) => snap(q.x));
    let y = p.map((q) => snap(q.y));
    const area = (x[0] - x[1]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[0] - y[1]);
    if (area === 0) return;
    if (area < 0) {
      // rotate_fixed_position_01, retry with (v1, v0, v2)
      p = [v1, v0, v2];
      x = [x[1], x[0], x[2]];
      y = [y[1], y[0], y[2]];
    }
    const planes = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const dcdx = y[i] - y[j];
      const dcdy = x[i] - x[j];
      let c = dcdx * x[i] - dcdy * y[i];
      if (dcdx < 0 || (dcdx === 0 && (this.bottomEdgeRule ? dcdy < 0 : dcdy >= 0))) c += 1;
      planes.push([c, dcdx, dcdy]);
    }
    const adj = this.bottomEdgeRule ? 1 : 0;
    const bx0 = Math.min(x[0], x[1], x[2]) >> 8;
    const bx1 = (Math.max(x[0], x[1], x[2]) - 1) >> 8;
    const by0 = (Math.min(y[0], y[1], y[2]) + adj) >> 8;
    const by1 = (Math.max(y[0], y[1], y[2]) - 1 + adj) >> 8;

    let coef = null;
    if (tex) coef = setupCoefficients(p);
    if (!tex) {
      this.fillPlanes(planes, bx0, bx1, by0, by1, (py, lo, hi) => this.fillSpan(py, lo, hi, col, blend));
      return;
    }
    this.fillPlanes(planes, bx0, bx1, by0, by1, (py, lo, hi) => {
      let o = (py * this.W + lo) * 4;
      for (let px = lo; px <= hi; px++, o += 4) {
        const s = fma32(coef.dsdy, py, fma32(coef.dsdx, px, coef.s0));
        const t = fma32(coef.dtdy, py, fma32(coef.dtdx, px, coef.t0));
        const tx = floorf(f(s * tex.width)) & (tex.width - 1);
        const ty = floorf(f(t * tex.height)) & (tex.height - 1);
        const k = (ty * tex.width + tx) * 4;
        if (this.coverage) this.coverage[o >> 2] = 1;
        this.write(o, modulate(tex.data[k], col.r), modulate(tex.data[k + 1], col.g), modulate(tex.data[k + 2], col.b),
          modulate(tex.data[k + 3], col.a), blend);
      }
    });
  }

  // lp_setup_line.c, try_setup_line(), the non-rectangular ("diamond exit") path of a GL line, for any width
  rasterLine(a, b, lineWidth, col, blend) {
    let v1 = a, v2 = b;
    const width = Math.max(1, lineWidth);
    let dx = f(v1[0] - v2[0]);
    let dy = f(v1[1] - v2[1]);
    const area = f(f(dx * dx) + f(dy * dy));
    if (area === 0) return;
    const pixelOffset = F_HALF;
    const snap = (q) => iroundAway(f(FIXED_ONE * q));
    const sign = (q) => (q >= 0 ? 1 : 0);
    const fracf = (q) => f(q - floorf(q));
    const fixedWidth = iroundAway(f(width)) * FIXED_ONE;
    let xOff = 0, yOff = 0, xOffEnd = 0, yOffEnd = 0;
    let x1diff = f(f(v1[0] - floorf(v1[0])) - F_HALF);
    let y1diff = f(f(v1[1] - floorf(v1[1])) - F_HALF);
    let x2diff = f(f(v2[0] - floorf(v2[0])) - F_HALF);
    let y2diff = f(f(v2[1] - floorf(v2[1])) - F_HALF);
    const x = [0, 0, 0, 0], y = [0, 0, 0, 0];
    let drawStart, drawEnd;

    if (Math.abs(dx) >= Math.abs(dy)) {
      const dydx = f(dy / dx);
      if (y2diff === -0.5 && dy < 0) y2diff = 0.5;

      if (f(Math.abs(x1diff) + Math.abs(y1diff)) < 0.5) drawStart = true;
      else if (sign(x1diff) === sign(-dx)) drawStart = false;
      else if (sign(-y1diff) !== sign(dy)) drawStart = true;
      else {
        const yi = f(fracf(v1[1]) + f(x1diff * dydx));
        drawStart = yi < 1 && yi > 0;
      }

      if (f(Math.abs(x2diff) + Math.abs(y2diff)) < 0.5) drawEnd = false;
      else if (sign(x2diff) !== sign(-dx)) drawEnd = false;
      else if (sign(-y2diff) === sign(dy)) drawEnd = true;
      else {
        const yi = f(fracf(v2[1]) + f(x2diff * dydx));
        drawEnd = yi < 1 && yi > 0;
      }

      const willDrawStart = sign(-x1diff) !== sign(dx);
      const willDrawEnd = sign(x2diff) === sign(-dx) || x2diff === 0;

      if (dx < 0) {
        [v1, v2] = [v2, v1];
        dx = -dx;
        dy = -dy;
        if (willDrawStart !== drawStart) {
          xOffEnd = f(-x1diff - 0.5);
          yOffEnd = f(xOffEnd * dydx);
        }
        if (willDrawEnd !== drawEnd) {
          xOff = f(-x2diff - 0.5);
          yOff = f(xOff * dydx);
        }
      } else {
        if (willDrawStart !== drawStart) {
          xOff = f(-x1diff + 0.5);
          yOff = f(xOff * dydx);
        }
        if (willDrawEnd !== drawEnd) {
          xOffEnd = f(-x2diff + 0.5);
          yOffEnd = f(xOffEnd * dydx);
        }
      }

      x[0] = snap(f(f(v1[0] + xOff) - pixelOffset));
      x[1] = snap(f(f(v2[0] + xOffEnd) - pixelOffset));
      x[2] = snap(f(f(v2[0] + xOffEnd) - pixelOffset));
      x[3] = snap(f(f(v1[0] + xOff) - pixelOffset));
      const hw = Math.trunc(fixedWidth / 2);
      y[0] = snap(f(f(v1[1] + yOff) - pixelOffset)) - hw;
      y[1] = snap(f(f(v2[1] + yOffEnd) - pixelOffset)) - hw;
      y[2] = snap(f(f(v2[1] + yOffEnd) - pixelOffset)) + hw;
      y[3] = snap(f(f(v1[1] + yOff) - pixelOffset)) + hw;
    } else {
      const dxdy = f(dx / dy);
      if (x2diff === -0.5 && dx < 0) x2diff = 0.5;

      if (f(Math.abs(x1diff) + Math.abs(y1diff)) < 0.5) drawStart = true;
      else if (sign(-y1diff) === sign(dy)) drawStart = false;
      else if (sign(x1diff) !== sign(-dx)) drawStart = true;
      else {
        const xi = f(fracf(v1[0]) + f(y1diff * dxdy));
        drawStart = xi < 1 && xi > 0;
      }

      if (f(Math.abs(x2diff) + Math.abs(y2diff)) < 0.5) drawEnd = false;
      else if (sign(-y2diff) !== sign(dy)) drawEnd = false;
      else if (sign(x2diff) === sign(-dx)) drawEnd = true;
      else {
        const xi = f(fracf(v2[0]) + f(y2diff * dxdy));
        drawEnd = xi < 1 && xi >= 0;
      }

      const willDrawStart = sign(y1diff) === sign(dy);
      const willDrawEnd = sign(-y2diff) === sign(dy) || y2diff === 0;

      if (dy > 0) {
        [v1, v2] = [v2, v1];
        dx = -dx;
        dy = -dy;
        if (willDrawStart !== drawStart) {
          yOffEnd = f(-y1diff + 0.5);
          xOffEnd = f(yOffEnd * dxdy);
        }
        if (willDrawEnd !== drawEnd) {
          yOff = f(-y2diff + 0.5);
          xOff = f(yOff * dxdy);
        }
      } else {
        if (willDrawStart !== drawStart) {
          yOff = f(-y1diff - 0.5);
          xOff = f(yOff * dxdy);
        }
        if (willDrawEnd !== drawEnd) {
          yOffEnd = f(-y2diff - 0.5);
          xOffEnd = f(yOffEnd * dxdy);
        }
      }

      const hw = Math.trunc(fixedWidth / 2);
      x[0] = snap(f(f(v1[0] + xOff) - pixelOffset)) - hw;
      x[1] = snap(f(f(v2[0] + xOffEnd) - pixelOffset)) - hw;
      x[2] = snap(f(f(v2[0] + xOffEnd) - pixelOffset)) + hw;
      x[3] = snap(f(f(v1[0] + xOff) - pixelOffset)) + hw;
      y[0] = snap(f(f(v1[1] + yOff) - pixelOffset));
      y[1] = snap(f(f(v2[1] + yOffEnd) - pixelOffset));
      y[2] = snap(f(f(v2[1] + yOffEnd) - pixelOffset));
      y[3] = snap(f(f(v1[1] + yOff) - pixelOffset));
    }

    const adj = this.bottomEdgeRule ? 1 : 0;
    const bx0 = (Math.min(...x) + (FIXED_ONE - 1)) >> 8;
    const bx1 = ((Math.max(...x) + (FIXED_ONE - 1)) >> 8) - 1;
    const by0 = (Math.min(...y) + (FIXED_ONE - 1) + adj) >> 8;
    const by1 = ((Math.max(...y) + (FIXED_ONE - 1) + adj) >> 8) - 1;

    const planes = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const dcdx = y[i] - y[j];
      const dcdy = x[i] - x[j];
      let c = dcdx * x[i] - dcdy * y[i];
      if (dcdx < 0) c += 1;
      else if (dcdx === 0) {
        if (this.bottomEdgeRule === 0) { if (dcdy > 0) c += 1; } else if (dcdy < 0) c += 1;
      }
      planes.push([c, dcdx, dcdy]);
    }
    this.fillPlanes(planes, bx0, bx1, by0, by1, (py, lo, hi) => this.fillSpan(py, lo, hi, col, blend));
  }

  // Calls fn(py, lo, hi) for every row's run of pixels of the box, inside the framebuffer, where every edge function
  // c + 256*dcdy*py - 256*dcdx*px is > 0 (lp_rast_tri: a pixel is out when c - 1 < 0). Row by row, with each edge's
  // limit worked out exactly in integers.
  fillPlanes(planes, bx0, bx1, by0, by1, fn) {
    const y0 = Math.max(by0, 0), y1 = Math.min(by1, this.H - 1);
    const xa = Math.max(bx0, 0), xb = Math.min(bx1, this.W - 1);
    if (xa > xb || y0 > y1) return;
    // per plane: A, the value at px = 0 of the current row (exact integers, well inside 2^53); dA per row; B per pixel
    const n = planes.length;
    const A = this.planeA ??= new Float64Array(4), dA = this.planeDA ??= new Float64Array(4);
    const B = this.planeB ??= new Float64Array(4);
    for (let i = 0; i < n; i++) {
      const [c, dcdx, dcdy] = planes[i];
      dA[i] = FIXED_ONE * dcdy;
      A[i] = c + dA[i] * y0;
      B[i] = FIXED_ONE * dcdx;
    }
    for (let py = y0; py <= y1; py++) {
      let lo = xa, hi = xb;
      for (let i = 0; i < n && lo <= hi; i++) {
        const a = A[i], bb = B[i];
        if (bb === 0) {
          if (!(a > 0)) hi = lo - 1;
        } else if (bb > 0) {
          // a - bb*px > 0  ⇔  px < a/bb; the division only guesses, the integer test decides
          let m = Math.ceil(a / bb) - 1;
          while (a - bb * (m + 1) > 0) m++;
          while (m >= lo && !(a - bb * m > 0)) m--;
          if (m < hi) hi = m;
        } else {
          // a - bb*px > 0  ⇔  px > a/bb (bb < 0)
          let m = Math.floor(a / bb) + 1;
          while (a - bb * (m - 1) > 0) m--;
          while (m <= hi && !(a - bb * m > 0)) m++;
          if (m > lo) lo = m;
        }
      }
      if (lo <= hi) fn(py, lo, hi);
      for (let i = 0; i < n; i++) A[i] += dA[i];
    }
  }

  // A span of one constant colour: written, or blended through per-channel tables (dst → blended dst) kept per colour
  fillSpan(py, lo, hi, col, blend) {
    const fb = this.fb;
    const o0 = (py * this.W + lo) * 4, o1 = (py * this.W + hi) * 4;
    if (!blend) {
      for (let o = o0; o <= o1; o += 4) {
        fb[o] = col.r; fb[o + 1] = col.g; fb[o + 2] = col.b; fb[o + 3] = col.a;
      }
      return;
    }
    const key = (col.r << 24 | col.g << 16 | col.b << 8 | col.a) >>> 0;
    let t = this.blendTables.get(key);
    if (!t) {
      t = new Uint8Array(1024);
      const ia = 255 - col.a;
      for (let d = 0; d < 256; d++) {
        t[d] = Math.min(255, MUL[(col.r << 8) | col.a] + MUL[(d << 8) | ia]);
        t[256 + d] = Math.min(255, MUL[(col.g << 8) | col.a] + MUL[(d << 8) | ia]);
        t[512 + d] = Math.min(255, MUL[(col.b << 8) | col.a] + MUL[(d << 8) | ia]);
        t[768 + d] = Math.min(255, MUL[(col.a << 8) | col.a] + MUL[(d << 8) | ia]);
      }
      this.blendTables.set(key, t);
    }
    for (let o = o0; o <= o1; o += 4) {
      fb[o] = t[fb[o]]; fb[o + 1] = t[256 + fb[o + 1]]; fb[o + 2] = t[512 + fb[o + 2]]; fb[o + 3] = t[768 + fb[o + 3]];
    }
  }

  // One fragment: written as is, or blended with GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA in 8 bits: src * a and
  // dst * (255 - a), each rounded as lp_build_mul_norm does, then added with saturation. The oracle's pixels fit
  // this exactly; a single rounded lerp does not (docs/m2/RENDERER.md).
  write(o, r, g, b, a, blend) {
    const fb = this.fb;
    if (!blend) {
      fb[o] = r; fb[o + 1] = g; fb[o + 2] = b; fb[o + 3] = a;
      return;
    }
    const ia = 255 - a;
    fb[o] = MUL[(r << 8) | a] + MUL[(fb[o] << 8) | ia]; // a Uint8ClampedArray: the sum saturates
    fb[o + 1] = MUL[(g << 8) | a] + MUL[(fb[o + 1] << 8) | ia];
    fb[o + 2] = MUL[(b << 8) | a] + MUL[(fb[o + 2] << 8) | ia];
    fb[o + 3] = MUL[(a << 8) | a] + MUL[(fb[o + 3] << 8) | ia];
  }
}

// lp_build_mul_norm for 8-bit unsigned normalised values: x * y / 255, rounded
function mulNorm(x, y) {
  let ab = x * y;
  ab += ab >> 8;
  ab += 128;
  return ab >> 8;
}

const MUL = new Uint8Array(65536);
for (let x = 0; x < 256; x++) for (let y = 0; y < 256; y++) MUL[(x << 8) | y] = mulNorm(x, y);

// The clip mask of draw_llvm's cliptest for the x and y planes: bit 0 x > w, bit 1 x < -w, bit 2 y > w, bit 3 y < -w
// (z is always -1 and w 1 here, inside the z planes).
function clipMask([x, y, , w]) {
  return (x > w ? 1 : 0) | (0 > f(x + w) ? 2 : 0) | (y > w ? 4 : 0) | (0 > f(y + w) ? 8 : 0);
}

// dot4(clip position, plane) for the planes (-1,0,0,1), (1,0,0,1), (0,-1,0,1), (0,1,0,1), in float
const PLANES = [[-1, 0, 0, 1], [1, 0, 0, 1], [0, -1, 0, 1], [0, 1, 0, 1]];
function clipDist(c, plane) {
  const p = PLANES[plane];
  return f(f(f(f(c[0] * p[0]) + f(c[1] * p[1])) + f(c[2] * p[2])) + f(c[3] * p[3]));
}

// LINTERP(t, out, in) = out + t * (in - out), per component, in float
function lerpClip(t, out, inn) {
  return out.map((o, i) => f(o + f(t * f(inn[i] - o))));
}

// The attribute set-up of lp_state_setup.c (calc_coef4) for the two texture coordinates, in float, and the
// interpolation origin at the first vertex's pixel centre.
function setupCoefficients([v0, v1, v2]) {
  const dx01 = f(v0.x - v1.x), dy01 = f(v0.y - v1.y);
  const dx20 = f(v2.x - v0.x), dy20 = f(v2.y - v0.y);
  const e = f(dx01 * dy20);
  const ff = f(dy01 * dx20);
  const ooa = f(1 / f(e - ff));
  const dx20o = f(dx20 * ooa), dy20o = f(dy20 * ooa);
  const dx01o = f(dx01 * ooa), dy01o = f(dy01 * ooa);
  const x0c = f(v0.x - F_HALF), y0c = f(v0.y - F_HALF);
  const coef = (a0, a1, a2) => {
    const da01 = f(a0 - a1), da20 = f(a2 - a0);
    const dadx = f(f(da01 * dy20o) - f(da20 * dy01o));
    const dady = f(f(da20 * dx01o) - f(da01 * dx20o));
    const at0 = f(a0 - f(f(dadx * x0c) + f(dady * y0c)));
    return [at0, dadx, dady];
  };
  const [s0, dsdx, dsdy] = coef(v0.s, v1.s, v2.s);
  const [t0, dtdx, dtdy] = coef(v0.t, v1.t, v2.t);
  return { s0, dsdx, dsdy, t0, dtdx, dtdy };
}

// float → unorm8 the way llvmpipe converts a fragment colour (lp_build_clamped_float_to_unsigned_norm): x * 255/256
// plus 2^15, whose float keeps the rounded result in its lowest 8 bits.
const F_255_256 = f(255 / 256);
export function floatToUnorm8(x) {
  if (!(x > 0)) return 0;
  if (x >= 1) return 255;
  f32[0] = f(f(x * F_255_256) + 32768);
  return u32[0] & 255;
}

const F_1_255 = f(1 / 255);
// GL_MODULATE: texel (unorm8 → float as texel * (1/255)) times the vertex colour (glColor4ub: u / 255.0f), in float
function modulate(texel, colour) {
  return floatToUnorm8(f(f(texel * F_1_255) * f(colour / 255)));
}

function toRgba(img) {
  if (img.channels === 4) return { width: img.width, height: img.height, data: img.data };
  const data = new Uint8Array(img.width * img.height * 4);
  for (let i = 0, j = 0; i < img.width * img.height; i++, j += 3) {
    data[4 * i] = img.data[j];
    data[4 * i + 1] = img.data[j + 1];
    data[4 * i + 2] = img.data[j + 2];
    data[4 * i + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}

// draw_setup_color(col, 0) of the OpenGL renderer: colour, alpha, line width and blending by style code (col.a)
export function lineStyle(col) {
  const { r, g, b } = col;
  switch (col.a) {
    case 1: return { color: { r, g, b, a: 100 }, width: 4, blend: true };
    case 2:
      return { color: r < 150 || g < 150 ? { r, g, b, a: 255 } : { r: 255, g: 255, b: 0, a: 255 }, width: 3, blend: false };
    case 3: return { color: { r, g, b, a: 100 }, width: 2, blend: true };
    case 4:
      return {
        color: r < 150 || g < 150 || b < 150 ? { r, g, b, a: 60 } : { r: 255, g: 255, b: 255, a: 200 },
        width: 4, blend: true,
      };
    default: return { color: { r, g, b, a: 255 }, width: 2, blend: false };
  }
}

// draw_setup_color(col, 1) for the brush: style 0 is lightened by 100; the alpha by style as for lines
export function brushColor(col) {
  let { r, g, b } = col;
  if (col.a === 0) {
    r = r < 155 ? r + 100 : 255;
    g = g < 155 ? g + 100 : 255;
    b = b < 155 ? b + 100 : 255;
  }
  return lineStyle({ r, g, b, a: col.a }).color;
}
