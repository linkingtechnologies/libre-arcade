// SPDX-License-Identifier: GPL-3.0-only
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const decksUrl = new URL("../public/assets/decks/", import.meta.url);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Walks the chunk list: a truncated file runs out of bytes before IEND.
function isCompletePng(bytes) {
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return false;
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const end = offset + 12 + bytes.readUInt32BE(offset);
    if (end > bytes.length) return false;
    if (bytes.toString("latin1", offset + 4, offset + 8) === "IEND") return true;
    offset = end;
  }
  return false;
}

test("every deck PNG is complete", async () => {
  const files = (await readdir(decksUrl, { recursive: true })).filter((name) => name.endsWith(".png"));
  assert.ok(files.length >= 82, `expected both decks, found ${files.length} PNG files`);
  const broken = [];
  for (const name of files) {
    const bytes = await readFile(new URL(name.replaceAll("\\", "/"), decksUrl));
    if (!isCompletePng(bytes)) broken.push(name);
  }
  assert.deepEqual(broken, []);
});
