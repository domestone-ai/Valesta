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
// Writes the drawings of the documents (docs/images/<name>.<language>[.dark].svg): node tools/drawings/build.js [names…]
'use strict';
const fs = require('fs');
const path = require('path');
const { THEMES, picture } = require('./kit.js');
const { drawings } = require('./drawings.js');

const DIR = path.join(__dirname, '..', '..', 'docs', 'images');
// [{ file, svg }] of the drawings with these names (all when there are none).
function files(names = []) {
  return Object.entries(drawings).filter(([name]) => !names.length || names.includes(name)).flatMap(([name, { langs, draw }]) => langs.flatMap((lang) => Object.entries(THEMES).map(([theme, C]) => (
    { file: `${name}.${lang}${theme === 'dark' ? '.dark' : ''}.svg`, svg: picture(C, draw(C, lang)) }))));
}
if (require.main === module) for (const { file, svg } of files(process.argv.slice(2))) { fs.writeFileSync(path.join(DIR, file), svg); console.log(`${file}: ${Math.round(svg.length / 1024)} KB`); }

module.exports = { files, DIR };
