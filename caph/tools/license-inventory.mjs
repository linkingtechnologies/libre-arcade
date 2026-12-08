#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Writes docs/m1/LICENSE-INVENTORY.csv: every file of the Caph 1.1 release (reference/caph-1.1), with its SHA-256, the
// copyright and licence it carries, whether that is stated in the file itself ("explicit") or inferred from the rest
// of the release and the repository history ("inference"), and what this port does with it. docs/m1/LICENSE-AUDIT.md
// explains the inferences.
//   node tools/license-inventory.mjs [--stdout]

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REL = "reference/caph-1.1";

const walk = (dir) =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

const csvField = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

const DISPOSITION = {
  "src/phys.c": "translated: public/src/phys.mjs (M1)",
  "src/maps.c": "translated: public/src/maps.mjs (loader, M1); maps_save() reproduced by serializeMap()",
  "src/caph.c": "translated: public/src/game.mjs (loop, input, level progression, M2); configuration and data-folder functions not translated",
  "src/draw.c": "translated: public/src/render.mjs (OpenGL path, M2) and public/src/png.mjs (img_load_png); the software renderer is not translated",
  "include/phys.h": "reference: data structures and flags, transcribed into public/src/phys.mjs",
  "include/maps.h": "reference",
  "include/draw.h": "reference",
  "include/caph.h": "reference; included by tools/oracle/harness.c",
  "src/confg": "used unmodified to build the original; a patched copy in the build folder disables OpenGL (tools/oracle/confg-no-opengl.patch); tools/oracle/build-game-gl.sh uses it unpatched",
  "src/build": "used unmodified to build the original",
  "src/mkgen": "used unmodified to build the original",
  "doc/caph/COPYING": "copied unchanged to LICENSE",
  "doc/caph/README": "reference (controls, configuration, build)",
  "doc/caph/CHANGELOG": "reference (release history)",
  "share/caph/caph.conf": "reference (default 1024 768 0, used by the original build run and as the page's canvas size)",
  "share/caph/icon.png": "copied unchanged to public/img (M2)",
  "share/caph/brush.png": "copied unchanged to public/img (M2)",
  "share/caph/paper.png": "copied unchanged to public/img (M2), kept by the owner's decision of 2026-12-07 with its licence by inference",
};

function classify(rel, text) {
  const header = text.split("\n").slice(0, 20).join("\n");
  if (/Copyright \(C\) 2009 Roman Belov/.test(header) && /either version 3 of the License, or\s+\(at your option\) any later version/.test(header)) {
    return ["Copyright (C) 2009 Roman Belov", "GPL-3.0-or-later", "explicit: file header (GPL v3 'or (at your option) any later version')"];
  }
  if (rel === "doc/caph/COPYING") return ["Free Software Foundation (licence text)", "GPL-3.0 licence text", "explicit: the GNU GPL version 3 text itself"];
  if (rel.startsWith("share/caph/maps/")) {
    return ["Roman Belov (inferred)", "GPL-3.0-or-later (inferred)", "inference: no header in the format; part of the author's release under COPYING; committed by the author (87fe32b 'Added the data files' and later)"];
  }
  if (rel.endsWith(".png")) {
    return ["Roman Belov (inferred)", "GPL-3.0-or-later (inferred)", "inference: no author or licence metadata in the PNG chunks (only tIME, and 'Created with GIMP' in icon.png); committed by the author"];
  }
  return ["Roman Belov (inferred)", "GPL-3.0-or-later (inferred)", "inference: no notice in the file; part of the author's release under COPYING; committed by the author"];
}

export function licenseInventory() {
  const rows = [["path", "bytes", "sha256", "copyright", "license", "evidence", "provenance", "disposition"].join(",")];
  for (const p of walk(REL).sort()) {
    const rel = p.slice(REL.length + 1);
    const buf = readFileSync(join(ROOT, p));
    const [copyright, license, evidence] = classify(rel, buf.toString("latin1"));
    const disposition = DISPOSITION[rel] ?? (rel.startsWith("share/caph/maps/") ? "copied unchanged to public/maps" : "reference");
    rows.push([rel, buf.length, createHash("sha256").update(buf).digest("hex"), copyright, license, evidence, "caph-1.1.tar.bz2 (SourceForge, SHA-256 6415970e...7ae8)", disposition].map((x) => csvField(String(x))).join(","));
  }
  return rows.join("\n") + "\n";
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const csv = licenseInventory();
  if (process.argv.includes("--stdout")) process.stdout.write(csv);
  else writeFileSync(join(ROOT, "docs/m1/LICENSE-INVENTORY.csv"), csv);
}
