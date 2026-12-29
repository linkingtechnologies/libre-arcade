// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later

// Pixel comparison in two halves, so that the X server can be anywhere.
//
//   node tools/pixels.mjs write DIR    plays some scenarios; writes DIR/<name>.trace
//                                      and the port's own pictures, <name>.<n>.js.rgb
//   (run tools/oracle/replay DIR/<name>. < DIR/<name>.trace for each name)
//   node tools/pixels.mjs check DIR    compares them with the server's <name>.<n>.rgb

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createScreen } from "../public/src/screen.js";
import { createSession } from "./trace-host.mjs";
import { SCENARIOS, makeScript } from "./scripts.mjs";

const [mode, dir = "pixels"] = process.argv.slice(2);
const NAMES = ["random-1", "carver-1", "levels-1", "levels-2", "levels-3"];
const SNAPS = Number(process.env.XONIX_SNAPS ?? 12);

const rgb = (pixels) => {
  const out = Buffer.alloc(pixels.length * 3);
  pixels.forEach((v, i) => out.writeUIntBE(v, i * 3, 3));
  return out;
};

if (mode === "write") {
  mkdirSync(dir, { recursive: true });
  for (const scenario of SCENARIOS.filter((s) => NAMES.includes(s.name))) {
    const script = makeScript(scenario);
    const lines = [];
    const screen = createScreen();
    const session = createSession({ seed: scenario.seed, screen, emit: (l) => lines.push(l) });
    const every = Math.floor(script.length / SNAPS);
    let n = 0;
    const snap = () => {
      lines.push(`SNAP ${n}`);
      writeFileSync(join(dir, `${scenario.name}.${n}.js.rgb`), rgb(screen.pixels));
      n++;
    };
    snap(); // the title screen
    script.forEach((command, i) => {
      session.run(command);
      // At regular steps, and on every screen that waits for a key.
      const text = lines.at(-2) ?? "";
      if (i % every === every - 1 || (n < SNAPS * 3 && /^S .*(Game Over|Total score)/.test(text))) snap();
    });
    writeFileSync(join(dir, `${scenario.name}.trace`), `${lines.join("\n")}\n`);
    console.log(`${scenario.name}: ${n} pictures`);
  }
} else if (mode === "check") {
  let total = 0;
  let bad = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".js.rgb"))) {
    const ours = readFileSync(join(dir, file));
    const theirs = readFileSync(join(dir, file.replace(".js.rgb", ".rgb")));
    let differing = 0;
    let first = null;
    for (let i = 0; i < ours.length; i += 3)
      if (ours.readUIntBE(i, 3) !== theirs.readUIntBE(i, 3)) {
        differing++;
        first ??= `(${(i / 3) % 800}, ${Math.floor(i / 2400)}) X ${theirs.readUIntBE(i, 3).toString(16)} port ${ours.readUIntBE(i, 3).toString(16)}`;
      }
    total++;
    if (differing) {
      if (bad++ < 8) console.log(`${file}: ${differing} pixels differ, first ${first}`);
    }
  }
  console.log(`${total} pictures compared, ${bad} with differences`);
  process.exit(bad || !total ? 1 : 0);
} else console.log("usage: node tools/pixels.mjs write|check DIR");
