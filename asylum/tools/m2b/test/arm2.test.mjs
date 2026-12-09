// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Unit tests of the ARM2 interpreter (tools/m2b/arm2.mjs). Programs are encoded by the M1 D2 assembler
// (tools/m1/d2-asm.mjs, verified byte for byte against the shipped GameCode), so the encoding and the execution come
// from two independent pieces of code. Expected values are worked out by hand from the ARM2 rules (level 2).
// Run: node --test tools/m2b/test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assembleD2 } from '../../m1/d2-asm.mjs';
import { Arm2, N, Z, C, V, disasm } from '../arm2.mjs';

const BASE = 0x8000;

function run(asmLines, setup = () => {}) {
  const text = [
    '10 DIM code 4096',
    '20 FOR OPT=8 TO 10 STEP 2',
    '30 P%=code',
    '40 [OPT OPT',
    ...asmLines.map((l, i) => `${100 + i * 5} ${l}`),
    '9000 ]',
    '9010 NEXT',
  ].join('\n');
  const r = assembleD2(text, { codeAddress: BASE });
  const cpu = new Arm2({ memBytes: 1 << 20 });
  cpu.load(BASE, r.bytes);
  cpu.r[13] = 0x80000;
  setup(cpu, r);
  cpu.onSwi = (c, n) => { if (n === 0x11) c.exited = true; else throw new Error('swi ' + n); }; // OS_Exit
  cpu.pc = BASE;
  for (let i = 0; i < 100000 && !cpu.exited; i++) cpu.step();
  assert.ok(cpu.exited, 'program did not reach SWI &11');
  return cpu;
}
const flags = (cpu) => ['N', 'Z', 'C', 'V'].filter((f, i) => cpu.flags & [N, Z, C, V][i]).join('');

test('arithmetic flags', () => {
  let c = run(['MOV R0,#&80000000', 'ADDS R1,R0,R0', 'SWI &11']);
  assert.equal(c.r[1], 0); assert.equal(flags(c), 'ZCV');
  c = run(['MOV R0,#5', 'SUBS R1,R0,#7', 'SWI &11']);
  assert.equal(c.r[1], 0xfffffffe); assert.equal(flags(c), 'N'); // borrow: C clear
  c = run(['MOV R0,#7', 'CMP R0,#7', 'SWI &11']);
  assert.equal(flags(c), 'ZC');
  c = run(['MOV R0,#&7F000000', 'CMN R0,#&7F000000', 'SWI &11']);
  assert.equal(flags(c), 'NV');
  c = run(['MOV R0,#3', 'RSB R1,R0,#10', 'SWI &11']);
  assert.equal(c.r[1], 7);
  // 64-bit add &FFFFFFFF:1 + 1:1 with ADDS/ADC
  c = run(['MVN R0,#0', 'MOV R1,#1', 'MOV R2,#1', 'MOV R3,#1', 'ADDS R4,R0,R2', 'ADC R5,R1,R3', 'SWI &11']);
  assert.equal(c.r[4], 0); assert.equal(c.r[5], 3);
  // 64-bit subtract 1:0 - 0:1 with SUBS/SBC
  c = run(['MOV R0,#0', 'MOV R1,#1', 'MOV R2,#1', 'MOV R3,#0', 'SUBS R4,R0,R2', 'SBC R5,R1,R3', 'SWI &11']);
  assert.equal(c.r[4], 0xffffffff); assert.equal(c.r[5], 0);
});

test('shifter and logical carry', () => {
  let c = run(['MOV R0,#&80000001', 'MOVS R1,R0,LSR #32', 'SWI &11']);
  assert.equal(c.r[1], 0); assert.equal(flags(c), 'ZC');
  c = run(['MOV R0,#&80000000', 'MOVS R1,R0,ASR #4', 'SWI &11']);
  assert.equal(c.r[1], 0xf8000000); assert.equal(flags(c), 'N');
  c = run(['MOV R0,#3', 'MOVS R1,R0,ROR #1', 'SWI &11']);
  assert.equal(c.r[1], 0x80000001); assert.equal(flags(c), 'NC');
  c = run(['MOV R0,#1', 'CMP R0,#0', 'MOV R0,#2', 'MOVS R1,R0,RRX', 'SWI &11']); // C=1 in, bit 0 = 0 out
  assert.equal(c.r[1], 0x80000001); assert.equal(flags(c), 'N');
  c = run(['MOV R0,#1', 'MOV R2,#32', 'MOVS R1,R0,LSL R2', 'SWI &11']); // LSL by 32: 0, C = bit 0
  assert.equal(c.r[1], 0); assert.equal(flags(c), 'ZC');
  c = run(['MOV R0,#1', 'MOV R2,#33', 'MOVS R1,R0,LSL R2', 'SWI &11']); // LSL by 33: 0, C = 0
  assert.equal(c.r[1], 0); assert.equal(flags(c), 'Z');
  c = run(['MOV R0,#5', 'MOV R2,#&100', 'MOVS R1,R0,LSR R2', 'SWI &11']); // only the bottom byte of Rs: shift 0
  assert.equal(c.r[1], 5);
  c = run(['MOV R0,#&F0', 'MOV R3,#&F', 'ANDS R1,R0,R3', 'SWI &11']);
  assert.equal(c.r[1], 0); assert.equal(flags(c), 'Z');
  c = run(['MOV R0,#&FF', 'BIC R1,R0,#&F', 'EOR R2,R1,#&F0', 'ORR R3,R2,#1', 'MVN R4,#0', 'SWI &11']);
  assert.deepEqual([c.r[1], c.r[2], c.r[3], c.r[4]], [0xf0, 0, 1, 0xffffffff]);
});

test('R15 as an operand', () => {
  let c = run(['ADD R0,PC,#0', 'SWI &11']);
  assert.equal(c.r[0], BASE + 8); // Rn: PC+8, no PSR
  c = run(['MOV R1,#0', 'CMP R1,#0', 'MOV R0,PC', 'SWI &11']); // Rm: PC+8 with PSR (Z C set)
  assert.equal(c.r[0], (BASE + 16 | Z | C) >>> 0);
  c = run(['MOV R2,#0', 'MOV R0,PC,LSL R2', 'SWI &11']); // register shift: PC+12
  assert.equal(c.r[0], BASE + 16);
});

test('loads and stores', () => {
  const c = run([
    'ADR R0,data', 'LDR R1,[R0]', 'LDR R2,[R0,#1]', 'LDRB R3,[R0,#2]', 'LDR R4,[R0],#4', 'LDR R5,[R0,#4]!',
    'MOV R6,#&AB', 'STRB R6,[R0,#1]', 'LDR R7,[R0]', 'MOV R8,#1', 'LDR R9,[R0,-R8,LSL #2]',
    'SWI &11', '.data', 'EQUD &44332211', 'EQUD &88776655', 'EQUD &CCBBAA99',
  ]);
  assert.equal(c.r[1], 0x44332211);
  assert.equal(c.r[2], 0x11443322); // ARM2: rotated by 8
  assert.equal(c.r[3], 0x33);
  assert.equal(c.r[4], 0x44332211);
  assert.equal(c.r[5], 0xccbbaa99);
  assert.equal(c.r[7], 0xccbbab99);
  assert.equal(c.r[9], 0x88776655);
});

test('stack, BL and flag-restoring returns', () => {
  const c = run([
    'MOV R0,#0', 'CMP R0,#0', 'BL sub', 'MOVEQ R5,#1', 'BL sub2', 'MOVEQ R6,#1', 'SWI &11',
    '.sub', 'STMFD R13!,{R0-R3,R14}', 'MOV R1,#1', 'CMP R1,#0', 'LDMFD R13!,{R0-R3,PC}^', // ^ restores Z
    '.sub2', 'STMFD R13!,{R14}', 'MOV R1,#1', 'CMP R1,#0', 'LDMFD R13!,{PC}', // no ^: Z stays clear
  ]);
  assert.equal(c.r[5], 1); assert.equal(c.r[6], 0); assert.equal(c.r[13], 0x80000);
  const d = run(['MOV R0,#0', 'CMP R0,#0', 'BL s', 'MOVNE R5,#1', 'SWI &11', '.s', 'CMP R0,#1', 'MOVS PC,R14']);
  assert.equal(d.r[5], 0); // MOVS PC,R14 restored Z
  const e = run(['MOV R0,#0', 'CMP R0,#0', 'BL s', 'MOVNE R5,#1', 'SWI &11', '.s', 'CMP R0,#1', 'MOV PC,R14']);
  assert.equal(e.r[5], 1); // MOV PC,R14 keeps the new flags
  const f = run(['MOV R0,#1', 'MOV R1,#2', 'MOV R2,#3', 'STMIA R13,{R0-R2}', 'LDMIB R13,{R3,R4}', 'STMDB R13!,{R0,R1}', 'LDMIA R13!,{R5,R6}', 'SWI &11']);
  assert.deepEqual([f.r[3], f.r[4], f.r[5], f.r[6], f.r[13]], [2, 3, 1, 2, 0x80000]);
  const g = run(['MOV R0,#1', 'CMP R0,#0', 'TEQP PC,#0', 'MOVEQ R5,#1', 'SWI &11']);
  assert.equal(g.r[5], 0); assert.equal(flags(g), ''); // TEQP PC,#0 clears all flags (Rn = PC has no PSR), so EQ fails
});

test('conditions, multiply and a loop', () => {
  const c = run([
    'MOV R0,#0', 'MOV R1,#100', '.loop', 'ADD R0,R0,R1', 'SUBS R1,R1,#1', 'BNE loop',
    'MOV R2,#7', 'MOV R3,#6', 'MUL R4,R2,R3', 'MLA R5,R2,R3,R0', 'MOV R6,#0', 'MOVS R7,#0', 'MOVMI R6,#1', 'MOVPL R6,#2',
    'SWI &11',
  ]);
  assert.equal(c.r[0], 5050); assert.equal(c.r[4], 42); assert.equal(c.r[5], 5092); assert.equal(c.r[6], 2);
});

test('disassembler', () => {
  assert.equal(disasm(0xe1a0000d, 0), 'MOV R0,R13');
  assert.equal(disasm(0xe8bd8000, 0), 'LDMIA R13!,{PC}');
  assert.equal(disasm(0xeb000000, 0x8000), 'BL &8008');
  assert.equal(disasm(0xef000011, 0, (n) => (n === 0x11 ? 'OS_Exit' : null)), 'SWI OS_Exit');
});
