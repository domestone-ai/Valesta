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
// The same tests in the Firefox that is installed on the computer: nothing to download.
//   node --require ./e2e/firefox-installed.js --test e2e/start.e2e.test.js
// It has an empty profile of its own, in the temporary folder: the Firefox of the person is not touched. Nothing goes to a printer.
// This Firefox answers the tests with a protocol (WebDriver BiDi) that cannot do all that they ask: here they get it in another way.
// Two things are not possible in a page that is open already: to ask for less movement, and to see it as on paper. Two tests fail: "motion"
// (app.e2e.test.js) and "the closed panel" (phone.e2e.test.js).
const { setTimeout: pause } = require('node:timers/promises');
const { chromium, firefox } = require('playwright-core');
const { KNOWN, SETTINGS } = require('./firefox.js');
const onlyChrome = require('./only-chrome.js');

process.env.VALESTA_PRINTERS = 'real'; // print.e2e.test.js: a print without its window could come out of one of them
const COARSE = 1; // a finger
const FINE = 6; // a mouse, that can also stay over a button
// What a test asks for a page, this Firefox has only as a setting of the whole browser: one browser for each set.
const settings = (o) => ({
  ...SETTINGS,
  'javascript.enabled': o.javaScriptEnabled !== false,
  'layout.css.prefers-color-scheme.content-override': o.colorScheme === 'dark' ? 0 : 1,
  'ui.prefersReducedMotion': o.reducedMotion === 'reduce' ? 1 : 0,
  'ui.primaryPointerCapabilities': o.hasTouch ? COARSE : FINE,
  'ui.allPointerCapabilities': o.hasTouch ? COARSE : FINE,
  'dom.maxtouchpoints.testing.value': o.hasTouch ? 5 : 0,
  'dom.w3c_touch_events.enabled': o.hasTouch ? 1 : 0,
});
// A request that is refused: this protocol calls it an error of the page.
const REFUSED = /Same Origin Policy disallows|Cross-Origin Request Blocked/;

// A field is written with the keys, as a person does: what the protocol writes by itself does not say that the field changed. A long text
// is pasted, as before. And a finger gives a click: here it would give only the events of a touch.
let own = null;
async function fill(selector, value, o) {
  const all = this.locator(selector);
  const field = o && o.strict ? all : all.first();
  await field.waitFor({ timeout: 40000, ...o, strict: undefined });
  const typed = await field.evaluate((e) => e.matches('input') && /^(text|search|tel|url|email|password|number)$/.test(e.type) && !e.readOnly && !e.disabled);
  if (!typed || value.length > 200) return own.fill.call(this, selector, value, o);
  await field.evaluate((e) => { e.focus(); e.select(); });
  const { keyboard } = this.page();
  return value ? keyboard.type(value) : keyboard.press('Delete');
}
function tap(selector, o) { return this.click(selector, o); }

// The scripts of a test also run in the empty page that is there before the first address, where nothing can be kept.
const inPages = (add) => (script, x) => add(typeof script === 'function' ? { content: `if (/^(https?|file):$/.test(location.protocol)) (${script})(${JSON.stringify(x)});` } : script);

// The protocol does not give the body of a request: the page tells it just before it asks.
async function bodies(context) {
  const sent = new Map();
  await context.exposeBinding('__asks', (_, url, body) => { sent.set(url, body); });
  await context.addInitScript(() => {
    const ask = window.fetch;
    window.fetch = async (url, o) => {
      if (o && typeof o.body === 'string') await window.__asks(new URL(url, location.href).href, o.body);
      return ask(url, o);
    };
  });
  const route = context.route.bind(context);
  context.route = (url, answer, x) => route(url, (r) => {
    const q = r.request();
    if (sent.has(q.url())) Object.assign(q, { postData: () => sent.get(q.url()), postDataJSON: () => JSON.parse(sent.get(q.url())) });
    return answer(r, q);
  }, x);
}

function prepare(page) {
  const frame = Object.getPrototypeOf(page.mainFrame());
  if (!own) { own = { fill: frame.fill }; Object.assign(frame, { fill, tap }); }
  const { on, goto, addInitScript } = Object.fromEntries(['on', 'goto', 'addInitScript'].map((k) => [k, page[k].bind(page)]));
  page.on = (name, answer) => on(name, name === 'pageerror' ? (e) => { if (!REFUSED.test(e.message)) answer(e); } : answer);
  page.addInitScript = inPages(addInitScript);
  page.goto = async (url, o) => { // the page tells if it came from the service worker, and not from the network
    const r = await goto(url, o);
    const kept = r && await page.evaluate(() => { const [n] = performance.getEntriesByType('navigation'); return !n.nextHopProtocol && !n.transferSize; }).catch(() => false);
    return r && Object.assign(r, { fromServiceWorker: () => kept });
  };
  return page;
}

const start = firefox.launch.bind(firefox);
chromium.launch = async () => {
  const open = new Map();
  const one = (o) => {
    const set = settings(o);
    const key = JSON.stringify(set);
    if (!open.has(key)) open.set(key, start({ channel: 'moz-firefox', firefoxUserPrefs: set, timeout: 120000 }));
    return open.get(key);
  };
  const browser = await one({});
  const [create, close] = [browser.newContext.bind(browser), browser.close.bind(browser)];
  browser.newContext = async (o = {}) => {
    const options = { ...o };
    delete options.isMobile;
    delete options.javaScriptEnabled;
    if (options.permissions) options.permissions = options.permissions.filter((p) => KNOWN.includes(p));
    const its = await one(o);
    const context = await (its === browser ? create(options) : its.newContext(options));
    const [grant, page, wait] = ['grantPermissions', 'newPage', 'waitForEvent'].map((k) => context[k].bind(context));
    context.grantPermissions = (list, x) => grant(list.filter((p) => KNOWN.includes(p)), x);
    context.newCDPSession = onlyChrome;
    context.addInitScript = inPages(context.addInitScript.bind(context));
    // Firefox opens a page next to the window in front: one that another test is closing in that moment is there no more.
    const next = (again) => page().catch(async (e) => {
      if (!again || !/getTabBrowser/.test(e.message)) throw e;
      await pause(200);
      return next(again - 1);
    });
    context.newPage = async () => prepare(await next(10));
    context.waitForEvent = async (name, x) => {
      const got = await wait(name, x);
      if (name === 'page') await got.waitForURL((url) => url.protocol !== 'about:', { waitUntil: 'commit' }).catch(() => null); // it is told before it has its address
      return got;
    };
    await bodies(context);
    return context;
  };
  browser.close = async () => {
    await Promise.all([...open.values()].map(async (b) => { if (await b !== browser) await (await b).close(); }));
    await close();
  };
  return browser;
};
