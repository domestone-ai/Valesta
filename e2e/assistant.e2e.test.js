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
// The assistant and the AI that it uses: two groups with the same weight and nobody chosen for the person, the consent before
// the first sending to a service in the cloud, a local AI without key and without consent. The services are played by the test.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DIST, PHONE, first, is, soon, overflow } = require('./page-kit.js');

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const said = (text) => ({ output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] });
// A service played by the test: it keeps what it receives. answer(request) → the object to give back, or a function of the route.
async function service(page, url, answer) {
  const got = [];
  await page.context().route(url, async (route) => {
    const q = route.request();
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    got.push({ method: q.method(), url: q.url(), headers: q.headers(), body: q.method() === 'POST' ? q.postDataJSON() : null });
    const out = await answer(q);
    return typeof out === 'function' ? out(route) : route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(out) });
  });
  return got;
}
// The assistant on the example, as somebody finds it. saved: what a browser already has. Without the service worker of the web app: in
// WebKit and in Firefox a request that passes through it goes to the true address, and not to the service played here.
// web: at an https address, as the version that is published.
async function assistant(t, o, saved, web) {
  const page = await first(t, Object.assign({ serviceWorkers: 'block' }, o));
  if (web) {
    const file = (url) => new URL(url).pathname.slice(1) || 'index.html';
    await page.context().route('https://valesta.example/**', (r) => r.fulfill({ path: require('node:path').join(DIST, file(r.request().url())) }));
    await page.goto('https://valesta.example/');
    await page.waitForFunction(() => !!window.__valesta);
  }
  if (saved) {
    await page.evaluate((x) => Object.keys(x).forEach((k) => localStorage.setItem(k, JSON.stringify(x[k]))), saved);
    await page.reload();
    await page.waitForFunction(() => !!window.__valesta);
  }
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.evaluate(() => { window.__valesta.goStep('identity'); window.ValestaAI.open(); });
  await page.waitForSelector('#ai-panel');
  return page;
}
const settings = async (page) => { await page.click('#ai-panel .ai-head [data-ai="settings"]'); await page.waitForSelector('#ai-settings:not([hidden])'); };
const choose = (page, key) => page.click(`#ai-settings [data-ai="use"][data-key="${key}"]`);
const done = (page) => page.click('#ai-settings [data-ai="done"]');
const say = async (page, text) => { await page.fill('#ai-input', text); await page.click('#ai-panel [data-ai="send"]'); };
const words = (page, sel) => page.evaluate((s) => (document.querySelector(s) || { innerText: '' }).innerText.replace(/\s+/g, ' ').trim(), sel);
const until = async (f, what) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); assert.ok(f(), what || String(f)); };
const answered = (page, text) => soon(page, (x) => [...document.querySelectorAll('#ai-body .ai-msg.bot')].some((b) => b.textContent.includes(x)), text);

test('assistant: no AI is chosen for the person; the two groups are together, with the same weight', async (t) => {
  const page = await assistant(t);
  await page.click('#ai-panel .ai-ways [data-ai="settings"]');
  await page.waitForSelector('#ai-settings .ai-group');
  const groups = await page.$$eval('#ai-settings .ai-group', (l) => l.map((g) => ({ title: g.querySelector('h3').textContent, names: [...g.querySelectorAll('[data-ai="use"]')].map((b) => b.textContent.trim()), h: Math.round(g.querySelector('[data-ai="use"]').getBoundingClientRect().height) })));
  assert.deepEqual(groups.map((g) => g.title), ['Servizi IA in cloud (es. Claude, ChatGPT, Gemini)', 'IA locale (es. Qwen, DeepSeek, Glimmer)']);
  assert.deepEqual(groups.map((g) => g.names), [['ChatGPT (OpenAI)', 'Claude (Anthropic)', 'Gemini (Google)', 'Altro servizio, con il suo indirizzo'], ['LM Studio', 'Ollama', 'Altro programma, con il suo indirizzo']]);
  assert.equal(groups[0].h, groups[1].h);
  assert.equal(await page.locator('#ai-settings [data-set="key"]').count(), 0, 'no key is asked before the choice');
  assert.equal(await words(page, '#ai-model'), '—');
  assert.match(await words(page, '#ai-settings'), /si paga a consumo, a parte dall’abbonamento alla chat/);
  // Chosen and changed: the choice comes back.
  await choose(page, 'gemini');
  await page.waitForSelector('#ai-settings [data-set="key"]');
  await page.click('#ai-settings [data-ai="other-ai"]');
  await page.waitForSelector('#ai-settings .ai-group');
});

test('assistant: before the first message to a service the person agrees, and reads who receives what', async (t) => {
  const page = await assistant(t);
  const got = await service(page, 'https://api.openai.com/**', () => said('Manca l’anno del bagno.'));
  await page.evaluate(() => { window.__valesta.state.meta.client = { name: 'Committente Segreto' }; });
  await settings(page);
  await choose(page, 'openai');
  assert.match(await words(page, '#ai-settings'), /Sede del servizio: Stati Uniti, fuori dallo Spazio economico europeo/);
  assert.deepEqual(await page.$$eval('#ai-settings select[data-set="model"] option', (l) => l.map((x) => x.value).slice(0, 4)), ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna']);
  await page.fill('#ai-settings [data-set="key"]', 'sk-prova');
  await done(page);
  await say(page, 'Che cosa manca?');
  await page.waitForSelector('#ai-ask:not([hidden])');
  const ask = await words(page, '#ai-ask');
  assert.match(ask, /Prima di inviare a OpenAI/);
  assert.match(ask, /Stati Uniti, fuori dallo Spazio economico europeo/);
  assert.match(ask, /i tuoi messaggi e i file che alleghi/);
  assert.match(ask, /immobile e indirizzo, comparabili/);
  assert.match(ask, /Il nome del committente e i recapiti dell’agenzia restano su questo dispositivo/);
  assert.deepEqual(got, [], 'nothing before the answer');
  // Not now: the words stay in the field, nothing has gone.
  await page.click('#ai-ask [data-ai="agree-no"]');
  assert.equal(await page.isVisible('#ai-ask'), false);
  assert.equal(await page.inputValue('#ai-input'), 'Che cosa manca?');
  assert.deepEqual(got, []);
  assert.equal(await page.evaluate(() => localStorage.getItem('valesta-ai-consent')), null);
  // Agreed: the same message goes, once.
  await page.click('#ai-panel [data-ai="send"]');
  await page.click('#ai-ask [data-ai="agree"]');
  await answered(page, 'Manca l’anno del bagno.');
  assert.equal(got.length, 1);
  assert.equal(got[0].headers.authorization, 'Bearer sk-prova');
  assert.equal(got[0].body.model, 'gpt-6.3-astra');
  assert.equal(got[0].body.store, false);
  assert.match(JSON.stringify(got[0].body.input), /Che cosa manca\?/);
  assert.ok(!JSON.stringify(got).includes('Committente Segreto'));
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('valesta-ai-consent')));
  assert.deepEqual(Object.keys(kept), ['openai']);
  assert.equal(kept.openai.name, 'OpenAI');
  // Asked once: the next message goes at once.
  await say(page, 'E poi?');
  await soon(page, () => document.querySelectorAll('#ai-body .ai-msg.bot').length >= 2);
  assert.equal(got.length, 2);
  // Another service is another question.
  const other = await service(page, 'https://api.anthropic.com/**', () => ({ content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn' }));
  await settings(page);
  await page.click('#ai-settings [data-ai="other-ai"]');
  await choose(page, 'anthropic');
  await page.fill('#ai-settings [data-set="key"]', 'chiave');
  await done(page);
  await say(page, 'Che cosa manca?');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.match(await words(page, '#ai-ask'), /Prima di inviare a Anthropic/);
  assert.deepEqual(other, []);
  await page.click('#ai-ask [data-ai="agree-no"]');
});

test('assistant: the consent is in the privacy window with its date, and can be taken back', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'openai', remember: true }, 'valesta-ai-keys': { openai: 'sk-prova' }, 'valesta-ai-consent': { openai: { name: 'OpenAI', accepted: '2026-12-23T10:00:00.000Z' } } });
  const got = await service(page, 'https://api.openai.com/**', () => said('Ciao'));
  await page.evaluate(() => window.ValestaAI.close());
  await page.click('.top [data-action="menu"]');
  await page.click('#menu [data-action="privacy"]');
  const row = page.locator('.priv-row', { hasText: 'Assistente IA' });
  assert.match(await row.innerText(), /OpenAI/);
  assert.match(await row.innerText(), /Attivo dal 23/);
  await row.locator('[data-action="priv-ai"][data-key="openai"]').click();
  assert.match(await row.innerText(), /Spento/);
  assert.equal(await page.evaluate(() => localStorage.getItem('valesta-ai-consent')), null);
  await page.click('#dlg [data-action="dlg-close"]');
  await page.evaluate(() => window.ValestaAI.open());
  await say(page, 'Ci sei?');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.deepEqual(got, [], 'taken back: the question again');
});

test('assistant: a request that comes from another part of the app waits for the consent too', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'gemini', remember: true }, 'valesta-ai-keys': { gemini: 'chiave' } });
  const got = await service(page, 'https://generativelanguage.googleapis.com/**', () => ({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: 'Tutto a posto.' }] } }] }));
  await page.evaluate(() => window.ValestaAI.ask('Rivedi i testi del report'));
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.match(await words(page, '#ai-ask'), /Prima di inviare a Google/);
  assert.equal(await page.inputValue('#ai-input'), 'Rivedi i testi del report', 'the person sees what is going to be sent');
  assert.deepEqual(got, []);
  await page.click('#ai-ask [data-ai="agree"]');
  await answered(page, 'Tutto a posto.');
  assert.match(got[0].url, /models\/gemini-4-carbon:generateContent$/);
  assert.equal(got[0].body.store, false);
});

test('assistant: with the names of the clients included, the question says so', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'openai', remember: true, redact: false }, 'valesta-ai-keys': { openai: 'sk-prova' } });
  await say(page, 'Ciao');
  await page.waitForSelector('#ai-ask:not([hidden])');
  const ask = await words(page, '#ai-ask');
  assert.match(ask, /il nome del committente e i recapiti dell’agenzia/);
  assert.ok(!/restano su questo dispositivo/.test(ask));
});

test('assistant: who agreed with the names left out is asked again when they are included', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'openai', remember: true }, 'valesta-ai-keys': { openai: 'sk-prova' }, 'valesta-ai-consent': { openai: { name: 'OpenAI', accepted: '2026-12-23T10:00:00.000Z', names: false } } });
  const got = await service(page, 'https://api.openai.com/**', () => said('Ciao.'));
  await say(page, 'Primo messaggio');
  await answered(page, 'Ciao.');
  await settings(page);
  await page.uncheck('#ai-settings [data-set="redact"]');
  await done(page);
  await say(page, 'Secondo messaggio');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.match(await words(page, '#ai-ask'), /il nome del committente e i recapiti dell’agenzia/);
  assert.equal(got.length, 1);
  await page.click('#ai-ask [data-ai="agree"]');
  await until(() => got.length === 2);
  // Left out again: what the person agreed to covers it.
  await settings(page);
  await page.check('#ai-settings [data-set="redact"]');
  await done(page);
  await say(page, 'Terzo messaggio');
  await until(() => got.length === 3);
  assert.equal(await page.isVisible('#ai-ask'), false);
});

test('assistant: the words of the person stay in the field, and a request that nobody answered does not go in their place', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'gemini', remember: true }, 'valesta-ai-keys': { gemini: 'chiave' } });
  const got = await service(page, 'https://generativelanguage.googleapis.com/**', () => ({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: 'Tutto a posto.' }] } }] }));
  await page.fill('#ai-input', 'Una mia nota');
  await page.evaluate(() => window.ValestaAI.ask('Rivedi i testi del report'));
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.equal(await page.inputValue('#ai-input'), 'Una mia nota');
  assert.match(await words(page, '#ai-ask'), /Rivedi i testi del report/, 'the question shows what waits');
  // The person looks at the settings, comes back and sends the own words.
  await settings(page);
  await done(page);
  await page.click('#ai-panel [data-ai="send"]');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.ok(!/Rivedi i testi del report/.test(await words(page, '#ai-ask')));
  await page.click('#ai-ask [data-ai="agree"]');
  await answered(page, 'Tutto a posto.');
  assert.match(JSON.stringify(got[0].body.contents), /Una mia nota/);
  assert.ok(!JSON.stringify(got[0].body.contents).includes('Rivedi i testi del report'));
  // Agreed: a request of the app goes at once, and other words stay where they are.
  await page.fill('#ai-input', 'Altra nota');
  await page.evaluate(() => window.ValestaAI.ask('Rivedi i testi del report'));
  await until(() => got.length === 2);
  assert.match(JSON.stringify(got[1].body.contents), /Rivedi i testi del report/);
  assert.equal(await page.inputValue('#ai-input'), 'Altra nota');
});

test('assistant: each address has its own key: the one of a service never goes to another', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'other', urls: { other: 'https://api.mistral.ai/v1' }, models: { 'api.mistral.ai': 'mistral-large-4-0' }, remember: true }, 'valesta-ai-keys': { 'api.mistral.ai': 'chiave-uno' } });
  const got = await service(page, 'https://openrouter.ai/**', (q) => (q.method() === 'GET' ? { data: [{ id: 'qwen/qwen3-max', supported_parameters: ['tools'] }] } : chat('OK')));
  await settings(page);
  assert.equal(await page.inputValue('#ai-settings [data-set="key"]'), 'chiave-uno');
  await page.click('#ai-settings [data-ai="address"][data-key="OpenRouter"]');
  assert.equal(await page.inputValue('#ai-settings [data-set="key"]'), '');
  await page.click('#ai-settings [data-ai="test"]');
  await until(() => got.length > 0);
  assert.ok(!JSON.stringify(got).includes('chiave-uno'));
  await page.click('#ai-settings [data-ai="address"][data-key="Mistral"]');
  assert.equal(await page.inputValue('#ai-settings [data-set="key"]'), 'chiave-uno', 'and it is still there');
});

const LOCAL = 'http://localhost:11434/**';
const chat = (text) => ({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: text } }] });
const own = (text) => ({ message: { role: 'assistant', content: text }, done_reason: 'stop' });
const have = (...names) => ({ models: names.map((name) => ({ name, capabilities: /embed/.test(name) ? ['embedding'] : ['completion', 'tools'] })) });

test('assistant: a local AI needs no key and no consent; its models are found by themselves', async (t) => {
  const page = await assistant(t);
  const got = await service(page, LOCAL, (q) => (q.method() === 'GET' ? have('qwen3-embedding:0.6b', 'gemma4:e4b', 'qwen3:30b') : own('Fatto qui.')));
  await settings(page);
  await choose(page, 'ollama');
  await soon(page, () => /2 modelli trovati/.test(document.querySelector('#ai-settings').textContent));
  assert.equal(await page.locator('#ai-settings [data-set="key"]').count(), 0);
  assert.match(await words(page, '#ai-settings'), /i dati non escono/);
  assert.deepEqual(await page.$$eval('#ai-settings select[data-set="model"] option', (l) => l.map((x) => x.value).filter((v) => v && v !== '…')), ['gemma4:e4b', 'qwen3:30b']);
  await page.selectOption('#ai-settings select[data-set="model"]', 'qwen3:30b');
  await done(page);
  assert.equal(await words(page, '#ai-model'), 'Ollama · qwen3:30b');
  await say(page, 'Che cosa manca?');
  await answered(page, 'Fatto qui.');
  assert.equal(await page.isVisible('#ai-ask'), false, 'nobody receives anything: nothing to agree to');
  const post = got.filter((x) => x.method === 'POST');
  assert.equal(post.length, 1);
  assert.equal(post[0].body.model, 'qwen3:30b');
  assert.equal(post[0].headers.authorization, undefined);
});

test('assistant: another program of this computer: its address is enough; without a list the model is written by hand', async (t) => {
  const page = await assistant(t);
  let list = false;
  await service(page, 'http://127.0.0.1:8080/**', (q) => (q.method() !== 'GET' ? chat('Fatto qui.') : list ? { data: [{ id: 'glimmer-mini' }] } : (r) => r.fulfill({ status: 404, headers: CORS, contentType: 'text/plain', body: 'not found' })));
  await settings(page);
  await choose(page, 'local');
  await page.fill('#ai-settings [data-set="url"]', 'http://127.0.0.1:8080/v1');
  await page.press('#ai-settings [data-set="url"]', 'Tab');
  await soon(page, () => /404/.test(document.querySelector('#ai-look').textContent));
  await page.selectOption('#ai-settings select[data-set="model"]', '…');
  await page.fill('#ai-settings input[data-set="model"]', 'mio-modello');
  assert.equal(await words(page, '#ai-model'), 'IA locale · mio-modello');
  list = true;
  await page.click('#ai-settings [data-ai="look"]');
  await soon(page, () => /1 modello trovato/.test(document.querySelector('#ai-look').textContent));
  assert.equal(await words(page, '#ai-model'), 'IA locale · mio-modello', 'the choice of the person stays');
  await done(page);
  await say(page, 'Che cosa manca?');
  await answered(page, 'Fatto qui.');
});

test('assistant: the test of a local program says one thing at a time', async (t) => {
  const page = await assistant(t, null, { 'valesta-ai': { v: 2, provider: 'ollama', models: { ollama: 'gemma4:e4b' } } });
  let on = false;
  await service(page, LOCAL, (q) => (!on ? (r) => r.abort('connectionrefused') : q.method() === 'GET' ? have('gemma4:e4b') : own('OK')));
  await settings(page);
  await soon(page, () => /Ollama non risponde/.test(document.querySelector('#ai-look').textContent));
  await page.click('#ai-settings [data-ai="test"]');
  await soon(page, () => document.querySelector('#ai-test').hidden && /Ollama non risponde/.test(document.querySelector('#ai-look').textContent));
  on = true;
  await page.click('#ai-settings [data-ai="test"]');
  await soon(page, () => /Connessione riuscita/.test(document.querySelector('#ai-test').textContent));
  assert.ok(!/non risponde/.test(await words(page, '#ai-settings')), 'the old note has gone');
});

test('assistant: a page opened from a file is not told to open the program to every site', async (t) => {
  const page = await first(t);
  await page.goto(require('node:url').pathToFileURL(require('node:path').join(DIST, '..', 'Valesta.html')).href);
  await page.waitForFunction(() => !!window.__valesta);
  await service(page, LOCAL, () => (r) => r.fulfill({ status: 403, headers: { 'Access-Control-Allow-Origin': 'https://altro.example' }, body: '' }));
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.evaluate(() => { window.__valesta.goStep('identity'); window.ValestaAI.open(); });
  await settings(page);
  await choose(page, 'ollama');
  await soon(page, () => /pagina aperta da un file/.test(document.querySelector('#ai-look').textContent));
  const note = await words(page, '#ai-look');
  assert.ok(!/OLLAMA_ORIGINS|\*/.test(note), note);
  assert.match(note, /Valesta per Windows/);
});

test('assistant: a local program that is off, or that does not accept this page, says what to do', async (t) => {
  const page = await assistant(t);
  let mode = 'off';
  await service(page, LOCAL, () => (mode === 'off' ? (r) => r.abort('connectionrefused') : mode === 'refuses' ? (r) => r.fulfill({ status: 403, headers: { 'Access-Control-Allow-Origin': 'https://altro.example' }, body: '' }) : mode === 'empty' ? have() : have('gemma4:e4b')));
  await settings(page);
  await choose(page, 'ollama');
  await soon(page, () => /Ollama non risponde/.test(document.querySelector('#ai-settings').textContent));
  assert.ok(!/OLLAMA_ORIGINS/.test(await words(page, '#ai-settings')), 'only what is needed');
  mode = 'refuses';
  await page.click('#ai-settings [data-ai="look"]');
  await soon(page, () => /OLLAMA_ORIGINS/.test(document.querySelector('#ai-settings').textContent));
  assert.match(await words(page, '#ai-settings'), /http:\/\/127\.0\.0\.1:\d+/, 'the address of this page, to copy');
  mode = 'empty';
  await page.click('#ai-settings [data-ai="look"]');
  await soon(page, () => /non ha modelli/.test(document.querySelector('#ai-settings').textContent));
  mode = 'on';
  await page.click('#ai-settings [data-ai="look"]');
  await soon(page, () => /1 modello trovato/.test(document.querySelector('#ai-settings').textContent));
  assert.equal(await words(page, '#ai-model'), 'Ollama · gemma4:e4b');
});

// WebKit lets no https page use a program of the same computer (its bug 171934): Safari and the other browsers of a Mac with that engine.
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36';
test('assistant: in Safari the web version says before one tries that a local AI needs another browser', async (t) => {
  const mac = await assistant(t, { userAgent: SAFARI }, null, true);
  await settings(mac);
  assert.match(await words(mac, '#ai-settings .ai-group:last-of-type'), /una pagina web non può usare un programma del computer\. Apri Valesta in Chrome, Edge o Firefox/);
  assert.equal(await mac.locator('#ai-settings [data-ai="use"][data-key="ollama"]').count(), 0, 'nothing to press that cannot work');
  assert.equal(await mac.locator('#ai-settings [data-ai="use"][data-key="openai"]').count(), 1, 'the services in the cloud stay');
  const other = await assistant(t, { userAgent: CHROME }, null, true);
  await settings(other);
  assert.equal(await other.locator('#ai-settings [data-ai="use"][data-key="ollama"]').count(), 1);
  assert.ok(!/Firefox/.test(await words(other, '#ai-settings')));
});

test('assistant: who had chosen a local AI reads in Safari why it does not answer', async (t) => {
  const page = await assistant(t, { userAgent: SAFARI }, { 'valesta-ai': { v: 2, provider: 'ollama', models: { ollama: 'gemma4:e4b' } } }, true);
  await service(page, LOCAL, () => (r) => r.abort('connectionrefused'));
  await say(page, 'Che cosa manca?');
  await soon(page, () => /Chrome, Edge o Firefox/.test(document.querySelector('#ai-body').textContent));
  assert.ok(!/Aprilo e riprova|rete locale/.test(await words(page, '#ai-body')), 'no advice that cannot help');
});

test('assistant: another service by its address; an address that cannot work is said at once', async (t) => {
  const page = await assistant(t);
  const got = await service(page, 'https://api.mistral.ai/**', (q) => (q.method() === 'GET' ? { data: [{ id: 'mistral-large-4-0', capabilities: { function_calling: true } }] } : chat('Bene.')));
  await settings(page);
  await choose(page, 'other');
  await page.fill('#ai-settings [data-set="url"]', 'http://192.168.1.20:11434/v1');
  await soon(page, () => /deve cominciare con https/.test(document.querySelector('#ai-settings').textContent));
  await page.click('#ai-settings [data-ai="address"][data-key="Mistral"]');
  assert.equal(await page.inputValue('#ai-settings [data-set="url"]'), 'https://api.mistral.ai/v1');
  assert.match(await words(page, '#ai-settings'), /Sede del servizio: Francia\./);
  assert.ok(!/deve cominciare con https/.test(await words(page, '#ai-settings')));
  await page.fill('#ai-settings [data-set="key"]', 'chiave');
  await page.click('#ai-settings [data-ai="test"]');
  await soon(page, () => /Connessione riuscita/.test(document.querySelector('#ai-settings').textContent));
  assert.equal(await page.inputValue('#ai-settings select[data-set="model"]'), 'mistral-large-4-0', 'the models of the service');
  await done(page);
  assert.equal(await words(page, '#ai-model'), 'Mistral · mistral-large-4-0');
  const before = got.length;
  await say(page, 'Che cosa manca?');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.match(await words(page, '#ai-ask'), /Prima di inviare a Mistral/);
  assert.ok(!/fuori dallo Spazio economico europeo/.test(await words(page, '#ai-ask')));
  assert.equal(got.length, before);
});

test('assistant: a service that gives no list of its models asks for the name of one', async (t) => {
  const page = await assistant(t);
  const got = await service(page, 'https://ia.example.com/**', (q) => (q.method() === 'GET' ? (r) => r.fulfill({ status: 404, headers: CORS, contentType: 'text/plain', body: 'not found' }) : chat('OK')));
  await settings(page);
  await choose(page, 'other');
  await page.fill('#ai-settings [data-set="url"]', 'https://ia.example.com/v1');
  assert.match(await words(page, '#ai-settings'), /Sede del servizio non indicata/);
  await page.fill('#ai-settings [data-set="key"]', 'chiave');
  await page.click('#ai-settings [data-ai="test"]');
  await soon(page, () => /scrivi/.test(document.querySelector('#ai-test').textContent) && document.activeElement.matches('input[data-set="model"]'));
  await page.keyboard.type('modello-1');
  await page.keyboard.press('Enter');
  await soon(page, () => /Connessione riuscita\.$/.test(document.querySelector('#ai-test').textContent));
  assert.equal(got[got.length - 1].body.model, 'modello-1');
});

test('assistant: the test of the connection reads the models that the service has now, and an error is said in words', async (t) => {
  const page = await assistant(t);
  let right = false;
  const got = await service(page, 'https://api.anthropic.com/**', (q) => (!right ? (r) => r.fulfill({ status: 401, contentType: 'application/json', headers: CORS, body: JSON.stringify({ error: { message: 'invalid x-api-key' } }) }) : q.method() === 'GET' ? { data: [{ id: 'claude-opus-6' }, { id: 'claude-opus-5-6' }] } : { content: [{ type: 'text', text: 'OK' }], stop_reason: 'end_turn' }));
  await settings(page);
  await choose(page, 'anthropic');
  await page.fill('#ai-settings [data-set="key"]', 'sbagliata');
  await page.press('#ai-settings [data-set="key"]', 'Enter');
  await soon(page, () => /invalid x-api-key/.test(document.querySelector('#ai-test').textContent));
  right = true;
  await page.fill('#ai-settings [data-set="key"]', 'giusta');
  await page.click('#ai-settings [data-ai="test"]');
  await soon(page, () => /Connessione riuscita/.test(document.querySelector('#ai-test').textContent));
  assert.deepEqual(await page.$$eval('#ai-settings select[data-set="model"] option', (l) => l.map((x) => x.value).slice(0, 2)), ['claude-opus-6', 'claude-opus-5-6']);
  assert.equal(await page.inputValue('#ai-settings select[data-set="model"]'), 'claude-opus-5-6', 'the model in use stays');
  assert.ok(!JSON.stringify(got.map((x) => x.body)).includes('Castelldefels') && !JSON.stringify(got.map((x) => x.body)).includes('Modena'), 'the test sends no data of the valuation');
  // A model that is in no list is written by hand.
  await page.selectOption('#ai-settings select[data-set="model"]', '…');
  await page.fill('#ai-settings input[data-set="model"]', 'claude-opus-7');
  await done(page);
  assert.equal(await words(page, '#ai-model'), 'Claude · claude-opus-7');
});

test('assistant: the settings of version 1.1 are kept, but not the service that nobody had chosen', async (t) => {
  const local = await assistant(t, null, { 'valesta-ai': { provider: 'compatible', models: { compatible: 'gemma4:e4b' }, baseUrl: 'http://localhost:11434/v1', effort: 'medium', web: true, redact: true, remember: false } });
  assert.equal(await words(local, '#ai-model'), 'Ollama · gemma4:e4b');
  const never = await assistant(t, null, { 'valesta-ai': { provider: 'anthropic', models: {}, baseUrl: 'http://localhost:11434/v1', effort: 'medium', web: true, redact: true, remember: false } });
  assert.equal(await words(never, '#ai-model'), '—');
  assert.ok(await never.isVisible('#ai-panel .ai-ways'));
  const chosen = await assistant(t, null, { 'valesta-ai': { provider: 'anthropic', models: { anthropic: 'claude-sonnet-5-5' }, effort: 'low', web: true, redact: true, remember: true }, 'valesta-ai-keys': { anthropic: 'chiave' } });
  assert.equal(await words(chosen, '#ai-model'), 'Claude · claude-sonnet-5-5');
  const far = await assistant(t, null, { 'valesta-ai': { provider: 'compatible', models: { compatible: 'x/y' }, baseUrl: 'https://openrouter.ai/api/v1', remember: true }, 'valesta-ai-keys': { compatible: 'chiave' } });
  assert.equal(await words(far, '#ai-model'), 'OpenRouter · x/y');
});

test('assistant on a phone: the choice and the question fit the screen; a local AI is for the computer', async (t) => {
  const page = await assistant(t, PHONE);
  await page.click('#ai-panel .ai-ways [data-ai="settings"]');
  await page.waitForSelector('#ai-settings .ai-group');
  assert.equal(await overflow(page), 0);
  const low = await page.$$eval('#ai-settings [data-ai="use"]', (l) => l.filter((b) => b.getBoundingClientRect().height < 44).length);
  assert.equal(low, 0, 'every choice is large enough for a finger');
  await choose(page, 'openai');
  await page.fill('#ai-settings [data-set="key"]', 'sk-prova');
  await done(page);
  await say(page, 'Ciao');
  await page.waitForSelector('#ai-ask:not([hidden])');
  assert.equal(await overflow(page), 0);
  const seen = await page.evaluate(() => { const r = document.querySelector('#ai-ask [data-ai="agree"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  assert.ok(seen, 'the answer is on the screen');
});
