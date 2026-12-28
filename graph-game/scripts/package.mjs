#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Writes MANIFEST.sha256 for this folder, then the private playable package
// dist/graph-game-<version>.zip: the whole project, with its own manifest,
// and without the analytics snippet, so that it asks nothing of the network.
// Nothing is uploaded or published.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", ".cache", ".claude", ".eslintcache"]);
// Only at the top: the original archive has a dist/ folder of its own.
const SKIP_AT_TOP = new Set(["game", "dist", "MANIFEST.sha256"]);
const ANALYTICS = /\n?<!-- https: on purpose\.[\s\S]*?-->|\n?<script data-goatcounter=[^\n]*<\/script>/g;

function list(folder = "") {
  return readdirSync(join(root, folder))
    .filter((name) => !SKIP.has(name) && !(folder === "" && SKIP_AT_TOP.has(name)))
    .flatMap((name) => {
      const path = folder ? `${folder}/${name}` : name;
      return statSync(join(root, path)).isDirectory() ? list(path) : [path];
    })
    .sort();
}

const manifest = (files) =>
  files.map(([path, bytes]) => `${createHash("sha256").update(bytes).digest("hex")}  ${path}\n`).join("");

const files = list().map((path) => [path, readFileSync(join(root, path))]);
writeFileSync(join(root, "MANIFEST.sha256"), manifest(files));

const packaged = files.map(([path, bytes]) => {
  if (path !== "public/index.html") return [path, bytes];
  const html = bytes.toString("utf8").replace(ANALYTICS, "");
  if (html.includes("goatcounter")) throw new Error("the analytics snippet is still there");
  return [path, Buffer.from(html)];
});
packaged.push(["MANIFEST.sha256", Buffer.from(manifest(packaged))]);

// A plain ZIP archive: deflated entries, one fixed date so that the same
// files always give the same bytes.
const DATE = ((2026 - 1980) << 9) | (12 << 5) | 28;
function zip(entries) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [path, bytes] of entries) {
    const name = Buffer.from(`graph-game/${path}`);
    const data = deflateRawSync(bytes, { level: 9 });
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0); // version needed
    common.writeUInt16LE(0x0800, 2); // UTF-8 names
    common.writeUInt16LE(8, 4); // deflate
    common.writeUInt16LE(DATE, 8);
    common.writeUInt32LE(crc32(bytes), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(bytes.length, 18);
    common.writeUInt16LE(name.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04"), common, name, data]);
    const entry = Buffer.alloc(46);
    entry.write("PK\x01\x02", 0);
    entry.writeUInt16LE(20, 4);
    common.copy(entry, 6);
    entry.writeUInt32LE(offset, 42);
    directory.push(Buffer.concat([entry, name]));
    parts.push(local);
    offset += local.length;
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, central, end]);
}

const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const archive = zip(packaged);
mkdirSync(join(root, "dist"), { recursive: true });
const target = join(root, "dist", `graph-game-${version}.zip`);
writeFileSync(target, archive);
console.log(`MANIFEST.sha256: ${files.length} files`);
console.log(`${target}: ${packaged.length} files, ${archive.length} bytes`);
console.log(`SHA-256 ${createHash("sha256").update(archive).digest("hex")}`);
