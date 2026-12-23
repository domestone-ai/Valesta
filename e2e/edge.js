/*
 * Copyright (C) 2026 Domestone S.r.l.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
'use strict';
// The same tests in Edge, on Windows:
//   node --require ./e2e/edge.js --test e2e/start.e2e.test.js
// It has the engine of Chrome, so it can do all that the tests ask; the name is its own.
const { chromium } = require('playwright-core');

process.env.VALESTA_NAME = 'Edge'; // the name that the app gives to it
const launch = chromium.launch.bind(chromium);
chromium.launch = (o) => launch(Object.assign({}, o, { channel: 'msedge' }));
