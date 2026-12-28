import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLOCK, Pokey } from '../public/src/pokey.js';

function samples(registers, count = 48000) {
  const pokey = new Pokey(48000), out = new Float32Array(count);
  pokey.write(new Uint8Array(registers));
  pokey.render(out);
  return out;
}

test('a pure tone has the pitch of its divider', () => {
  const audf = 100, out = samples([audf, 0xa8, 0, 0, 0, 0, 0, 0]);
  let rises = 0;
  for (let i = 1000; i < out.length; i++) if (out[i - 1] <= 0 && out[i] > 0) rises++;
  const expected = CLOCK / 28 / (2 * (audf + 1)) * (out.length - 1000) / 48000;
  assert.ok(Math.abs(rises - expected) <= 2, `${rises} against ${expected.toFixed(1)}`);
});

test('noise sounds, and silence is silent', () => {
  assert.ok(samples([55, 0x0f, 0, 0, 0, 0, 0, 0]).some((v) => Math.abs(v) > 0.05));
  assert.ok(samples([100, 0xa0, 50, 0x00, 0, 0, 0, 0]).every((v) => v === 0));
});
