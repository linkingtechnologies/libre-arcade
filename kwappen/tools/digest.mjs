// SPDX-FileCopyrightText: 2026 Libre Arcade contributors
// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto';

export const digest = (line) => createHash('sha256').update(line).digest('hex').slice(0, 12);
