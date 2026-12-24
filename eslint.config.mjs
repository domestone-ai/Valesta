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
// Lint of the app, the Windows app, the MCP server and the tests: the recommended rules of ESLint, run with
// `npx eslint src/js src/install desktop mcp tests e2e`.
import js from '@eslint/js';
import globals from 'globals';

// Modules of the app, published as globals in the page (and on `global` in Node).
const APP = Object.fromEntries(['AIPaste', 'AITools', 'AIReview', 'AppCore', 'AppHistory', 'ASSETS', 'Charts', 'Checks', 'DEFAULT_STATE', 'EXAMPLE_IT', 'ExampleLangs', 'Geo', 'Geocode', 'I18N', 'Link', 'MapView', 'Maps',
  'MCA', 'Method', 'Profiles', 'Providers', 'QR', 'QRRead', 'References', 'Report', 'Review', 'Rooms', 'Sealed', 'Sheet', 'Sync', 'Taxonomy', 'UI_I18N', 'ValestaStore', 'ValuePlot', 'Wire', 'Workflow', 'Zip'].map((n) => [n, 'readonly']));

export default [
  { ignores: ['dist/**', '**/node_modules/**', 'native/**', 'dev/**', 'tools/**', 'desktop/app/**', 'desktop/build/**'] },
  js.configs.recommended,
  {
    // App modules: plain scripts (UMD), loaded together in the page or with require() in Node.
    files: ['src/js/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, ...globals.node, ...APP } },
    // The texts have no-break spaces (\u00a0) on purpose, also inside templates: a percent sign or a French sign stays with its word.
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-irregular-whitespace': ['error', { skipTemplates: true }] },
  },
  {
    // The notice for a browser that is too old: that browser must be able to read it, so no JavaScript newer than 2009.
    files: ['src/js/oldbrowser.js'],
    languageOptions: { ecmaVersion: 5 },
  },
  {
    // The page that installs Valesta: its own small scripts, plus the QR code of the app.
    files: ['src/install/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: { ...globals.browser, module: 'readonly', Device: 'readonly', InstallTexts: 'readonly', QR: 'readonly' } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] },
  },
  {
    files: ['mcp/**/*.js', 'tests/**/*.js', 'desktop/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node, ...APP } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] },
  },
  {
    // End-to-end tests: Node, plus the page code passed to the browser (page.evaluate, waitForFunction).
    files: ['e2e/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser, ...APP } },
    rules: { 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }] },
  },
];
