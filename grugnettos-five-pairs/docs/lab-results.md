# Tournaments between the AIs

Date: 2026-12-29. `node tools/bench.mjs --seeds 5`: 5 seeds per pair with colours
swapped (10 games), Node 24 on this PC. The sample is small.

| A | B | A-B | avg moves |
|---|---|---|---|
| Shubert 1 · Simple | Shubert 2 · Easy | 1-9 | 24 |
| Shubert 1 · Simple | Shubert 3 · Med | 0-10 | 14 |
| Shubert 1 · Simple | Shubert 4 · Hard | 0-10 | 12 |
| Shubert 1 · Simple | Shubert 5 · Expert | 0-10 | 14 |
| Shubert 1 · Simple | Shubert 6 · Master | 0-10 | 13 |
| Shubert 1 · Simple | Perceptron Pente (Rick Rutt) | 9-1 | 13 |
| Shubert 1 · Simple | Pente-AI · pattern | 1-9 | 14 |
| Shubert 1 · Simple | Pente-AI · threat | 0-10 | 12 |
| Shubert 2 · Easy | Shubert 3 · Med | 3-7 | 31 |
| Shubert 2 · Easy | Shubert 4 · Hard | 1-9 | 51 |
| Shubert 2 · Easy | Shubert 5 · Expert | 2-8 | 34 |
| Shubert 2 · Easy | Shubert 6 · Master | 0-10 | 32 |
| Shubert 2 · Easy | Perceptron Pente (Rick Rutt) | 10-0 | 15 |
| Shubert 2 · Easy | Pente-AI · pattern | 4-6 | 38 |
| Shubert 2 · Easy | Pente-AI · threat | 2-8 | 24 |
| Shubert 3 · Med | Shubert 4 · Hard | 2-8 | 33 |
| Shubert 3 · Med | Shubert 5 · Expert | 4-6 | 32 |
| Shubert 3 · Med | Shubert 6 · Master | 0-10 | 27 |
| Shubert 3 · Med | Perceptron Pente (Rick Rutt) | 10-0 | 12 |
| Shubert 3 · Med | Pente-AI · pattern | 9-1 | 22 |
| Shubert 3 · Med | Pente-AI · threat | 7-3 | 25 |
| Shubert 4 · Hard | Shubert 5 · Expert | 2-8 | 33 |
| Shubert 4 · Hard | Shubert 6 · Master | 1-9 | 41 |
| Shubert 4 · Hard | Perceptron Pente (Rick Rutt) | 10-0 | 14 |
| Shubert 4 · Hard | Pente-AI · pattern | 9-1 | 22 |
| Shubert 4 · Hard | Pente-AI · threat | 10-0 | 22 |
| Shubert 5 · Expert | Shubert 6 · Master | 4-6 | 34 |
| Shubert 5 · Expert | Perceptron Pente (Rick Rutt) | 10-0 | 12 |
| Shubert 5 · Expert | Pente-AI · pattern | 10-0 | 23 |
| Shubert 5 · Expert | Pente-AI · threat | 9-1 | 29 |
| Shubert 6 · Master | Perceptron Pente (Rick Rutt) | 10-0 | 13 |
| Shubert 6 · Master | Pente-AI · pattern | 9-1 | 22 |
| Shubert 6 · Master | Pente-AI · threat | 9-1 | 22 |
| Perceptron Pente (Rick Rutt) | Pente-AI · pattern | 0-10 | 17 |
| Perceptron Pente (Rick Rutt) | Pente-AI · threat | 0-10 | 12 |
| Pente-AI · pattern | Pente-AI · threat | 5-5 | 28 |

| player | won | played | share | ms per move |
|---|---|---|---|---|
| Shubert 6 · Master | 73 | 80 | 91% | 221.0 |
| Shubert 5 · Expert | 65 | 80 | 81% | 39.2 |
| Shubert 4 · Hard | 59 | 80 | 74% | 7.6 |
| Shubert 3 · Med | 49 | 80 | 61% | 0.6 |
| Pente-AI · threat | 38 | 80 | 48% | 75.6 |
| Pente-AI · pattern | 33 | 80 | 41% | 78.2 |
| Shubert 2 · Easy | 31 | 80 | 39% | 0.6 |
| Shubert 1 · Simple | 11 | 80 | 14% | 0.1 |
| Perceptron Pente (Rick Rutt) | 1 | 80 | 1% | 23.3 |

Perceptron Pente is trained on 9×9 and plays here on 19×19; it looks for neither
an immediate win nor a block. The result does not describe the original
program on its own board.

## Longer tournament between the mid-strength programs

`node tools/bench.mjs --seeds 25 --players shubert-2,shubert-3,penteai-pattern,penteai-threat`:
50 games per pair.

| A | B | A-B | avg moves |
|---|---|---|---|
| Shubert 2 · Easy | Shubert 3 · Med | 18-32 | 33 |
| Shubert 2 · Easy | Pente-AI · pattern | 14-36 | 38 |
| Shubert 2 · Easy | Pente-AI · threat | 13-37 | 28 |
| Shubert 3 · Med | Pente-AI · pattern | 41-9 | 25 |
| Shubert 3 · Med | Pente-AI · threat | 35-15 | 24 |
| Pente-AI · pattern | Pente-AI · threat | 25-25 | 28 |

| player | won | played | share | ms per move |
|---|---|---|---|---|
| Shubert 3 · Med | 108 | 150 | 72% | 1.1 |
| Pente-AI · threat | 77 | 150 | 51% | 191.7 |
| Pente-AI · pattern | 70 | 150 | 47% | 188.0 |
| Shubert 2 · Easy | 45 | 150 | 30% | 0.9 |

The two Pente-AIs are level with each other (25-25) and sit between Shubert 2 and Shubert 3.

The game's levels (`public/src/levels.js`) follow this order of strength.
