// SPDX-FileCopyrightText: 2027 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The few things the original asks of OpenGL, on WebGL 2: a matrix stack, textured and plain triangles and points.

const VERTEX = `#version 300 es
in vec2 position; in vec2 uv; in vec4 colour;
out vec2 vUv; out vec4 vColour;
void main() { vUv = uv; vColour = colour; gl_PointSize = 1.0; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D image; uniform bool textured;
in vec2 vUv; in vec4 vColour; out vec4 colour;
void main() { colour = textured ? texture(image, vUv) * vColour : vColour; }`;

const FLOATS = 8;
const CAPACITY = 6 * 2048;

export class Painter {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.gl = gl;
    this.canvas = canvas;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.textured = gl.getUniformLocation(program, 'textured');
    this.data = new Float32Array(CAPACITY * FLOATS);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const attribute = (name, size, offset) => {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
    };
    attribute('position', 2, 0);
    attribute('uv', 2, 2);
    attribute('colour', 4, 4);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 1);
    this.count = 0;
    this.points = false;
    this.texture = null;
    this.blending = true;
    gl.enable(gl.BLEND);
    this.rgba = [1, 1, 1, 1];
    this.matrix = [1, 0, 0, 0, 1, 0];
    this.stack = [];
  }

  flush() {
    const { gl } = this;
    if (!this.count) return;
    gl.uniform1i(this.textured, this.texture ? 1 : 0);
    if (this.texture) gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * FLOATS);
    gl.drawArrays(this.points ? gl.POINTS : gl.TRIANGLES, 0, this.count);
    this.count = 0;
  }

  clear() {
    this.flush();
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }

  viewport(x, y, width, height) {
    this.flush();
    this.gl.viewport(x, y, width, height);
  }

  /** glLoadIdentity followed by glOrtho. */
  ortho(left, right, bottom, top) {
    const w = right - left;
    const h = top - bottom;
    this.matrix = [2 / w, 0, -(right + left) / w, 0, 2 / h, -(top + bottom) / h];
  }

  translate(x, y) {
    const m = this.matrix;
    m[2] += m[0] * x + m[1] * y;
    m[5] += m[3] * x + m[4] * y;
  }

  scale(x, y = x) {
    const m = this.matrix;
    m[0] *= x;
    m[3] *= x;
    m[1] *= y;
    m[4] *= y;
  }

  rotate(degrees) {
    const a = (degrees * Math.PI) / 180;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const m = this.matrix;
    const [a0, a1] = [m[0], m[1]];
    const [b0, b1] = [m[3], m[4]];
    m[0] = a0 * c + a1 * s;
    m[1] = a1 * c - a0 * s;
    m[3] = b0 * c + b1 * s;
    m[4] = b1 * c - b0 * s;
  }

  push() {
    this.stack.push([...this.matrix]);
  }

  pop() {
    this.matrix = this.stack.pop();
  }

  colour(r, g, b, a = 1) {
    this.rgba = [r, g, b, a];
  }

  state(texture, blending, points) {
    if (texture === this.texture && blending === this.blending && points === this.points) return;
    this.flush();
    this.texture = texture;
    this.points = points;
    if (blending !== this.blending) {
      this.blending = blending;
      if (blending) this.gl.enable(this.gl.BLEND);
      else this.gl.disable(this.gl.BLEND);
    }
  }

  vertex(x, y, u, v, rgba) {
    const m = this.matrix;
    const at = this.count * FLOATS;
    const d = this.data;
    d[at] = m[0] * x + m[1] * y + m[2];
    d[at + 1] = m[3] * x + m[4] * y + m[5];
    d[at + 2] = u;
    d[at + 3] = v;
    d[at + 4] = rgba[0];
    d[at + 5] = rgba[1];
    d[at + 6] = rgba[2];
    d[at + 7] = rgba[3];
    this.count++;
  }

  room(vertices) {
    if (this.count + vertices > CAPACITY) this.flush();
  }

  /** Corners in order round the quad: [x, y, u, v] each. */
  quad(texture, a, b, c, d, blending = true) {
    this.state(texture, blending, false);
    this.room(6);
    const { rgba } = this;
    for (const p of [a, b, c, a, c, d]) this.vertex(p[0], p[1], p[2], p[3], rgba);
  }

  /** An upright rectangle; (u1, v1) goes to its bottom left. */
  image(texture, x1, y1, x2, y2, u1, v1, u2, v2, blending = true) {
    this.quad(texture, [x1, y1, u1, v1], [x2, y1, u2, v1], [x2, y2, u2, v2], [x1, y2, u1, v2], blending);
  }

  rect(x1, y1, x2, y2) {
    this.image(null, x1, y1, x2, y2, 0, 0, 0, 0);
  }

  triangle(x1, y1, x2, y2, x3, y3) {
    this.state(null, true, false);
    this.room(3);
    this.vertex(x1, y1, 0, 0, this.rgba);
    this.vertex(x2, y2, 0, 0, this.rgba);
    this.vertex(x3, y3, 0, 0, this.rgba);
  }

  point(x, y) {
    this.state(null, true, true);
    this.room(1);
    this.vertex(x, y, 0, 0, this.rgba);
  }

  /** A texture of the given size; `smooth` filters it, `repeat` tiles it. */
  createTexture(width, height, { smooth = false, repeat = false } = {}) {
    const { gl } = this;
    this.flush();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const filter = smooth ? gl.LINEAR : gl.NEAREST;
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return texture;
  }

  /** Copies a part of a picture (ImageBitmap) or of raw RGBA bytes into a texture. */
  upload(texture, x, y, width, height, source, fromX = 0, fromY = 0) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, fromX);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, fromY);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
  }

  deleteTexture(texture) {
    this.flush();
    this.gl.deleteTexture(texture);
    this.texture = null;
  }
}
