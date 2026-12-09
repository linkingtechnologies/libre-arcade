#!/usr/bin/env node
// Archaeological tool (M0 only, not game code): lists every member of a .zip or
// .tar.gz with its size, SHA-256 and the metadata the archive itself records.
// For zips written on RISC OS (SparkFS/!Zip, extra field 0x4341 "ARC0") it also
// decodes the RISC OS load/exec addresses into a filetype and a timestamp.
//
// Usage: node archive-manifest.mjs <archive> [--json]
// Reads the archive only; never writes next to it.

import { readFileSync } from 'node:fs';
import { createHash, } from 'node:crypto';
import { inflateRawSync, gunzipSync } from 'node:zlib';
import { basename } from 'node:path';

const sha256 = (b) => createHash('sha256').update(b).digest('hex');

// RISC OS stores a 40-bit centisecond count since 1900-01-01 00:00 UTC in the
// low byte of the load address (bits 32..39) and the whole exec address.
function riscosStamp(load, exec) {
  const cs = (BigInt(load & 0xff) << 32n) | BigInt(exec >>> 0);
  const epoch1900 = Date.UTC(1900, 0, 1);
  return new Date(epoch1900 + Number(cs) * 10).toISOString();
}

function riscosInfo(load, exec, attr) {
  const stamped = (load >>> 20) === 0xfff;
  return {
    load: '0x' + (load >>> 0).toString(16).padStart(8, '0'),
    exec: '0x' + (exec >>> 0).toString(16).padStart(8, '0'),
    attr: '0x' + (attr >>> 0).toString(16).padStart(8, '0'),
    filetype: stamped ? (load >>> 8 & 0xfff).toString(16).toUpperCase().padStart(3, '0') : null,
    stamped,
    riscos_time: stamped ? riscosStamp(load, exec) : null,
  };
}

function dosTime(date, time) {
  const y = (date >> 9) + 1980, mo = (date >> 5) & 15, d = date & 31;
  const h = time >> 11, mi = (time >> 5) & 63, s = (time & 31) * 2;
  const p = (n) => String(n).padStart(2, '0');
  return `${y}-${p(mo)}-${p(d)} ${p(h)}:${p(mi)}:${p(s)}`;
}

function listZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('no end-of-central-directory record');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central header at ' + p);
    const madeBy = buf.readUInt16LE(p + 4);
    const method = buf.readUInt16LE(p + 10);
    const time = buf.readUInt16LE(p + 12), date = buf.readUInt16LE(p + 14);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32);
    const ext = buf.readUInt32LE(p + 38);
    const lho = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString('latin1');
    const extra = buf.subarray(p + 46 + nlen, p + 46 + nlen + xlen);
    let riscos = null;
    for (let q = 0; q + 4 <= extra.length;) {
      const id = extra.readUInt16LE(q), len = extra.readUInt16LE(q + 2);
      if (id === 0x4341 && len >= 16 && extra.toString('latin1', q + 4, q + 8) === 'ARC0') {
        riscos = riscosInfo(extra.readUInt32LE(q + 8), extra.readUInt32LE(q + 12), extra.readUInt32LE(q + 16));
      }
      q += 4 + len;
    }
    p += 46 + nlen + xlen + clen;
    const isDir = name.endsWith('/');
    const entry = {
      name, dir: isDir, method, size: usize, compressed: csize,
      crc32: crc.toString(16).padStart(8, '0'), dos_time: dosTime(date, time),
      host_os: madeBy >> 8, external_attr: '0x' + (ext >>> 0).toString(16), riscos,
    };
    if (!isDir) {
      const lnlen = buf.readUInt16LE(lho + 26), lxlen = buf.readUInt16LE(lho + 28);
      const start = lho + 30 + lnlen + lxlen;
      const raw = buf.subarray(start, start + csize);
      let data;
      if (method === 0) data = raw;
      else if (method === 8) data = inflateRawSync(raw);
      else throw new Error(`unsupported method ${method} for ${name}`);
      if (data.length !== usize) throw new Error('size mismatch for ' + name);
      entry.sha256 = sha256(data);
    }
    out.push(entry);
  }
  return out;
}

function listTarGz(buf) {
  const tar = gunzipSync(buf);
  const out = [];
  let longName = null;
  for (let p = 0; p + 512 <= tar.length;) {
    const h = tar.subarray(p, p + 512);
    if (h.every((b) => b === 0)) break;
    const str = (a, b) => h.toString('latin1', a, b).replace(/\0.*$/s, '');
    const oct = (a, b) => parseInt(str(a, b).trim() || '0', 8);
    let name = str(0, 100);
    const prefix = str(345, 500);
    if (h.toString('latin1', 257, 262) === 'ustar' && prefix) name = prefix + '/' + name;
    const size = oct(124, 136), mtime = oct(136, 148), mode = oct(100, 108);
    const type = String.fromCharCode(h[156] || 48);
    const data = tar.subarray(p + 512, p + 512 + size);
    p += 512 + Math.ceil(size / 512) * 512;
    if (type === 'L') { longName = data.toString('latin1').replace(/\0.*$/s, ''); continue; }
    if (longName) { name = longName; longName = null; }
    const e = {
      name, dir: type === '5', type, size, mode: '0' + mode.toString(8),
      mtime: new Date(mtime * 1000).toISOString(), uname: str(265, 297), gname: str(297, 329),
    };
    if (type === '0' || type === '\0') e.sha256 = sha256(data);
    out.push(e);
  }
  return out;
}

const file = process.argv[2];
if (!file) { console.error('usage: archive-manifest.mjs <archive> [--json]'); process.exit(2); }
const buf = readFileSync(file);
// Detect by magic number: RISC OS zips (e.g. 2.02's "alllevs", filetype &DDC) carry no extension.
const entries = buf.readUInt32LE(0) === 0x04034b50 ? listZip(buf) : listTarGz(buf);
const result = { archive: basename(file), bytes: buf.length, sha256: sha256(buf), entries };
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`${result.archive}  ${result.bytes} bytes  sha256 ${result.sha256}  ${entries.length} entries`);
  for (const e of entries) {
    if (e.dir) continue;
    const ft = e.riscos?.filetype ? ` &${e.riscos.filetype} ${e.riscos.riscos_time}` : '';
    console.log(`${e.sha256}  ${String(e.size).padStart(8)}  ${e.dos_time || e.mtime}${ft}  ${e.name}`);
  }
}
