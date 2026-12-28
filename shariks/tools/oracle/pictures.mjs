// SPDX-FileCopyrightText: 2026 Umberto Bresciani
// SPDX-License-Identifier: GPL-3.0-or-later

// Draws the same moments with the Java original and with the port in headless
// Chrome, and reports how far the pictures are apart. Also checks every sprite
// byte against Java and, with --record, stores their digests.
//
// Environment: JAVA, JAVAC, CHROME. Pictures are left in OUT (printed).

import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { play } from "../../test/trace.mjs";
import { openPage } from "./chrome.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const reference = join(root, "reference", "shariks-0.3.0-src");
const source = join(reference, "src", "com", "games1729");
const work = join(tmpdir(), "shariks-pictures");
const classes = join(work, "classes");
const out = join(work, "out");
rmSync(work, { recursive: true, force: true });
mkdirSync(classes, { recursive: true });
mkdirSync(out, { recursive: true });

const java = process.env.JAVA ?? "java";
const javac = process.env.JAVAC ?? "javac";
const sources = ["shariks", "util"].flatMap((pkg) =>
  readdirSync(join(source, pkg)).filter((n) => n.endsWith(".java") && n !== "Applet.java")
    .map((n) => join(source, pkg, n)));
execFileSync(javac, ["--release", "8", "-encoding", "ISO-8859-1", "-nowarn", "-d", classes, ...sources,
  join(reference, "res", "ResourceBuilder.java"),
  join(root, "tools", "oracle", "Oracle.java"), join(root, "tools", "oracle", "Pictures.java")]);
const resources = join(work, "default.bin");
execFileSync(java, ["-Djava.awt.headless=true", "-cp", classes, "ResourceBuilder",
  "Shariks Skin", resources, join(reference, "res", "skins", "default")], { stdio: "ignore" });

const SETUP = { seed: 4001, placement: 309, players: 4, frames: 1201 };
const FRAMES = [2, 300, 1200];
const port = play(SETUP);
process.stdout.write(execFileSync(java,
  ["-Djava.awt.headless=true", "--add-opens", "java.base/java.lang=ALL-UNNAMED", "-cp", classes,
    "com.games1729.shariks.Pictures", resources, out, ...FRAMES.map(String)],
  { input: port.script, encoding: "utf8" }));

const server = spawn(process.execPath, [join(root, "scripts", "serve.mjs"), join(root, "public"), "8139"]);
const page = await openPage("http://localhost:8139/");
try {
  await page.wait("window.shariks !== undefined");
  const result = await page.evaluate(`(async () => {
    const { JavaRandom } = await import('/src/java-random.js');
    const { Game } = await import('/src/game.js');
    const { Renderer, loadSkin } = await import('/src/renderer.js');
    const skin = await loadSkin();
    const canvas = document.createElement('canvas');
    canvas.width = 780; canvas.height = 546;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const renderer = new Renderer(context, skin);
    const script = ${JSON.stringify(port.script.trim().split("\n").slice(1))}.map((l) => l.split(' '));
    const game = new Game(new JavaRandom(${SETUP.seed}), new JavaRandom(${SETUP.placement}));
    game.startGame(${SETUP.players});
    const shots = {};
    let next = 0, frame = 0;
    for (const until of ${JSON.stringify(FRAMES)}) {
      for (; frame <= until; frame++) {
        while (next < script.length && Number(script[next][0]) === frame) {
          const [, type, key] = script[next++];
          if (type === 'P') game.keyPressed(Number(key)); else game.keyReleased(Number(key));
        }
        game.update();
      }
      renderer.render(game.field, null);
      shots['frame' + until] = canvas.toDataURL();
    }
    renderer.render(game.field, '*** Pause ***'); shots.pause = canvas.toDataURL();
    game.displayMenu();
    renderer.render(game.field, game.message); shots.menu = canvas.toDataURL();
    const sprites = {};
    for (const color of ['white', 'green', 'blue', 'red', 'black']) {
      for (const [kind, orientation] of [...[0,1,2,3,4,5,6,7].map((o) => ['player', o]), ['tail', 0], ['crazy', 0]]) {
        const sprite = renderer.sprite({ kind, orientation, look: { color } });
        const { areaScale, tint, COLORS } = await import('/src/skin.js');
        const src = kind === 'player' ? skin.head[orientation] : skin[kind];
        sprites[kind + orientation + color] = Array.from(areaScale(tint(src.data, COLORS[color]),
          src.width, src.height, sprite.width, sprite.height));
      }
    }
    const diff = {};
    for (const name of Object.keys(shots)) {
      const read = async (url) => {
        const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' });
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, 780, 546).data;
      };
      const theirs = await read('data:image/png;base64,' + window.java[name]);
      const ours = await read(shots[name]);
      let sum = 0, big = 0;
      for (let i = 0; i < theirs.length; i += 4) {
        const d = Math.max(Math.abs(theirs[i] - ours[i]), Math.abs(theirs[i+1] - ours[i+1]), Math.abs(theirs[i+2] - ours[i+2]));
        sum += d; if (d > 32) big++;
      }
      diff[name] = { meanMaxChannel: +(sum / (780 * 546)).toFixed(3), pixelsOver32: big };
    }
    return { shots, sprites, diff };
  })()`, {
    before: `window.java = ${JSON.stringify(Object.fromEntries([...FRAMES.map((n) => `frame${n}`), "pause", "menu"]
      .map((n) => [n, readFileSync(join(out, `${n}.png`)).toString("base64")])))}`,
  });

  for (const [name, url] of Object.entries(result.shots)) {
    writeFileSync(join(out, `${name}-port.png`), Buffer.from(url.split(",")[1], "base64"));
  }
  console.log(result.diff);
  const names = [];
  const bytes = [];
  let exact = 0;
  let worst = 0;
  for (const [name, pixels] of Object.entries(result.sprites)) {
    const theirs = readFileSync(join(out, `${name}.rgba`));
    const difference = Math.max(...pixels.map((v, i) => Math.abs(v - theirs[i])));
    if (difference === 0) exact++;
    worst = Math.max(worst, difference);
    names.push(name);
    bytes.push(theirs);
  }
  console.log(`sprites identical: ${exact}/${names.length}, largest byte difference ${worst}`);
  if (process.argv.includes("--record")) {
    writeFileSync(join(root, "test", "java-sprites.json"), JSON.stringify(names) + "\n");
    writeFileSync(join(root, "test", "java-sprites.rgba"), Buffer.concat(bytes));
  }
  console.log(`pictures in ${out}`);
} finally {
  await page.close();
  server.kill();
}
