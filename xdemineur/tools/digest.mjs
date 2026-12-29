// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The recorded fixture keeps a short hash of each state line of the original.

import { createHash } from 'node:crypto';

export const digest = (line) => createHash('sha256').update(line).digest('hex').slice(0, 16);
