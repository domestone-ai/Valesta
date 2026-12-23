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
const test = require('node:test');
const assert = require('node:assert/strict');
const Providers = require('../src/js/providers.js');

const TOOLS = [
  { name: 'update_fields', description: 'Set fields by path', parameters: { type: 'object', properties: { updates: { type: 'array', items: { type: 'object', properties: { path: { type: 'string' }, value: { description: 'any' } }, required: ['path', 'value'] } } }, required: ['updates'] } },
  { name: 'web_search', optional: 'search', description: 'Search the web', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
];
const USER = { role: 'user', parts: [{ type: 'file', mime: 'application/pdf', name: 'nota.pdf', data: 'JVBERi0x' }, { type: 'image', mime: 'image/jpeg', data: '/9j/AAA' }, { type: 'text', text: 'Compila i dati' }] };
function mock(response, status) {
  const calls = [];
  const fetch = async (url, init) => { calls.push({ url, init, body: init.body ? JSON.parse(init.body) : null }); return { ok: (status || 200) < 400, status: status || 200, json: async () => response, text: async () => JSON.stringify(response) }; };
  return { fetch, calls };
}

test('Anthropic: Messages API request with tools, native web search, fallbacks and browser access header', async () => {
  const m = mock({ stop_reason: 'tool_use', content: [{ type: 'text', text: 'Aggiorno.' }, { type: 'tool_use', id: 'toolu_1', name: 'update_fields', input: { updates: [{ path: 'subject.yearBuilt', value: 1999 }] } }] });
  const out = await Providers.call({ provider: 'anthropic', apiKey: 'sk-ant-x', fetch: m.fetch }, { system: 'SYS', messages: [USER], tools: TOOLS, webSearch: true });
  const c = m.calls[0];
  assert.equal(c.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(c.init.headers['x-api-key'], 'sk-ant-x');
  assert.equal(c.init.headers['anthropic-version'], '2026-10-21');
  assert.equal(c.init.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(c.init.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.equal(c.body.model, 'claude-opus-5-6');
  assert.equal(c.body.fallbacks, 'default');
  assert.equal(c.body.system, 'SYS');
  assert.equal(c.body.temperature, undefined);
  assert.ok(c.body.tools.some((t) => t.type === 'web_search_20260209' && t.name === 'web_search'));
  assert.ok(c.body.tools.some((t) => t.name === 'update_fields' && t.input_schema.type === 'object'));
  assert.equal(c.body.tools.filter((t) => t.name === 'web_search').length, 1, 'native search replaces the function tool');
  const blocks = c.body.messages[0].content;
  assert.equal(blocks[0].type, 'document');
  assert.equal(blocks[1].type, 'image');
  assert.equal(blocks[2].type, 'text');
  assert.equal(out.stop, 'tool');
  assert.equal(out.message.text, 'Aggiorno.');
  assert.deepEqual(out.message.toolCalls, [{ id: 'toolu_1', name: 'update_fields', args: { updates: [{ path: 'subject.yearBuilt', value: 1999 }] } }]);
  assert.equal(out.message.raw.length, 2);
});

test('Anthropic: history replays raw content, tool results go back in one user message, pause_turn is reported', async () => {
  const m = mock({ stop_reason: 'pause_turn', content: [{ type: 'server_tool_use', id: 'srv_1', name: 'web_search', input: { query: 'pisos Castelldefels centro' } }] });
  const assistant = { role: 'assistant', provider: 'anthropic', text: '', toolCalls: [{ id: 't1', name: 'a' }, { id: 't2', name: 'b' }], raw: [{ type: 'tool_use', id: 't1', name: 'a', input: {} }, { type: 'tool_use', id: 't2', name: 'b', input: {} }] };
  const tool = { role: 'tool', results: [{ id: 't1', name: 'a', content: '{"ok":true}' }, { id: 't2', name: 'b', content: 'boom', isError: true }] };
  const out = await Providers.call({ provider: 'anthropic', apiKey: 'k', model: 'claude-haiku-5-5', fetch: m.fetch }, { system: 'S', messages: [{ role: 'user', parts: [{ type: 'text', text: 'hi' }] }, assistant, tool], tools: TOOLS, webSearch: true });
  const msgs = m.calls[0].body.messages;
  assert.equal(msgs.length, 3);
  assert.deepEqual(msgs[1].content, assistant.raw);
  assert.equal(msgs[2].role, 'user');
  assert.equal(msgs[2].content.length, 2);
  assert.equal(msgs[2].content[1].is_error, true);
  assert.ok(m.calls[0].body.tools.some((t) => t.type === 'web_search_20250305'), 'basic search variant on models without dynamic filtering');
  assert.equal(m.calls[0].body.fallbacks, undefined);
  assert.equal(out.stop, 'pause');
});

test('OpenAI: Responses API with function tools, web search and stateless replay', async () => {
  const m = mock({ status: 'completed', output: [
    { type: 'reasoning', id: 'rs_1', encrypted_content: 'xx' },
    { type: 'function_call', call_id: 'call_1', name: 'update_fields', arguments: '{"updates":[{"path":"subject.floor","value":3}]}' },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Fatto' }] },
  ] });
  const out = await Providers.call({ provider: 'openai', apiKey: 'sk-1', model: 'gpt-6.3-astra', fetch: m.fetch }, { system: 'SYS', messages: [USER], tools: TOOLS, webSearch: true });
  const c = m.calls[0];
  assert.equal(c.url, 'https://api.openai.com/v1/responses');
  assert.equal(c.init.headers.Authorization, 'Bearer sk-1');
  assert.equal(c.body.instructions, 'SYS');
  assert.equal(c.body.store, false);
  assert.ok(c.body.tools.some((t) => t.type === 'web_search'));
  assert.ok(c.body.tools.some((t) => t.type === 'function' && t.name === 'update_fields'));
  assert.ok(!c.body.tools.some((t) => t.name === 'web_search' && t.type === 'function'));
  const parts = c.body.input[0].content;
  assert.deepEqual(parts.map((p) => p.type), ['input_file', 'input_image', 'input_text']);
  assert.equal(out.stop, 'tool');
  assert.equal(out.message.text, 'Fatto');
  assert.deepEqual(out.message.toolCalls[0], { id: 'call_1', name: 'update_fields', args: { updates: [{ path: 'subject.floor', value: 3 }] } });
  const m2 = mock({ status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'ok' }] }] });
  await Providers.call({ provider: 'openai', apiKey: 'k', fetch: m2.fetch }, { system: 'S', messages: [USER, out.message, { role: 'tool', results: [{ id: 'call_1', name: 'update_fields', content: '{"ok":true}' }] }], tools: TOOLS });
  const input = m2.calls[0].body.input;
  assert.equal(input.length, 1 + 3 + 1);
  assert.deepEqual(input[4], { type: 'function_call_output', call_id: 'call_1', output: '{"ok":true}' });
});

test('Gemini: generateContent with uppercase schema types, function calls and responses, search sub-call', async () => {
  const m = mock({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ functionCall: { name: 'update_fields', args: { updates: [] } }, thoughtSignature: 'sig' }] } }] });
  const out = await Providers.call({ provider: 'gemini', apiKey: 'AIza', model: 'gemini-2.5-flash', fetch: m.fetch }, { system: 'SYS', messages: [USER], tools: TOOLS, webSearch: true });
  const c = m.calls[0];
  assert.equal(c.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
  assert.equal(c.init.headers['x-goog-api-key'], 'AIza');
  assert.equal(c.body.systemInstruction.parts[0].text, 'SYS');
  const fd = c.body.tools[0].functionDeclarations;
  assert.equal(fd[0].parameters.type, 'OBJECT');
  assert.equal(fd[0].parameters.properties.updates.items.properties.value.type, 'STRING');
  assert.ok(fd.some((f) => f.name === 'web_search'), 'search is a function tool on Gemini');
  assert.deepEqual(c.body.contents[0].parts.map((p) => Object.keys(p)[0]), ['inlineData', 'inlineData', 'text']);
  assert.equal(out.stop, 'tool');
  assert.equal(out.message.toolCalls[0].name, 'update_fields');
  const m2 = mock({ candidates: [{ finishReason: 'STOP', content: { role: 'model', parts: [{ text: 'ok' }] } }] });
  await Providers.call({ provider: 'gemini', apiKey: 'k', fetch: m2.fetch }, { system: 'S', messages: [USER, out.message, { role: 'tool', results: [{ id: out.message.toolCalls[0].id, name: 'update_fields', content: '{"applied":[]}' }] }], tools: TOOLS });
  const contents = m2.calls[0].body.contents;
  assert.equal(contents[1].role, 'model');
  assert.equal(contents[1].parts[0].thoughtSignature, 'sig');
  assert.deepEqual(contents[2].parts[0].functionResponse, { name: 'update_fields', response: { applied: [] } });
  const m3 = mock({ candidates: [{ content: { parts: [{ text: 'Precio medio 4.500 €/m²' }] }, groundingMetadata: { groundingChunks: [{ web: { uri: 'https://example.com/a', title: 'Fuente' } }] } }] });
  const s = await Providers.search({ provider: 'gemini', apiKey: 'k', fetch: m3.fetch }, 'precio Castelldefels centro');
  assert.ok(m3.calls[0].body.tools.some((t) => t.google_search));
  assert.equal(s.answer, 'Precio medio 4.500 €/m²');
  assert.deepEqual(s.sources, [{ title: 'Fuente', url: 'https://example.com/a' }]);
});

test('OpenAI-compatible (Ollama, LM Studio, OpenRouter): chat completions with tool calls', async () => {
  const m = mock({ choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'update_fields', arguments: '{"updates":[]}' } }] } }] });
  const out = await Providers.call({ provider: 'compatible', baseUrl: 'http://localhost:11434/v1/', model: 'qwen2.5', fetch: m.fetch }, { system: 'SYS', messages: [USER], tools: TOOLS, webSearch: true });
  const c = m.calls[0];
  assert.equal(c.url, 'http://localhost:11434/v1/chat/completions');
  assert.equal(c.init.headers.Authorization, undefined);
  assert.equal(c.body.messages[0].role, 'system');
  const parts = c.body.messages[1].content;
  assert.ok(parts.some((p) => p.type === 'image_url' && /^data:image\/jpeg;base64,/.test(p.image_url.url)));
  assert.ok(parts.some((p) => p.type === 'text' && /nota\.pdf/.test(p.text)), 'PDFs are described, not sent');
  assert.ok(!c.body.tools.some((t) => t.function.name === 'web_search'), 'no search tool without a search backend');
  assert.equal(out.stop, 'tool');
  assert.deepEqual(out.message.toolCalls[0], { id: 'c1', name: 'update_fields', args: { updates: [] } });
});

test('API errors surface the provider message', async () => {
  const m = mock({ error: { type: 'authentication_error', message: 'invalid x-api-key' } }, 401);
  await assert.rejects(Providers.call({ provider: 'anthropic', apiKey: 'bad', fetch: m.fetch }, { system: 'S', messages: [USER], tools: [] }), /401.*invalid x-api-key/);
});

test('Anthropic refusals are reported as such', async () => {
  const m = mock({ stop_reason: 'refusal', content: [] });
  const out = await Providers.call({ provider: 'anthropic', apiKey: 'k', fetch: m.fetch }, { system: 'S', messages: [USER], tools: [] });
  assert.equal(out.stop, 'refusal');
});

test('Anthropic: retries once without server-side fallbacks when the account rejects that beta', async () => {
  const calls = [];
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ headers: init.headers, body });
    if (calls.length === 1) return { ok: false, status: 400, json: async () => ({ error: { type: 'invalid_request_error', message: 'fallbacks: server-side-fallback beta is not enabled for this organization' } }) };
    return { ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }) };
  };
  const out = await Providers.call({ provider: 'anthropic', apiKey: 'k', fetch }, { system: 'S', messages: [USER], tools: [] });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body.fallbacks, 'default');
  assert.equal(calls[1].body.fallbacks, undefined);
  assert.equal(calls[1].headers['anthropic-beta'], undefined);
  assert.equal(out.message.text, 'ok');
});

test('two groups with the same weight: names in alphabetical order, no service chosen for the person, the same data for each one', () => {
  const S = Providers.SERVICES;
  const names = (group) => Object.keys(S).filter((k) => S[k].group === group);
  assert.deepEqual(names('cloud').map((k) => S[k].label || k), ['ChatGPT (OpenAI)', 'Claude (Anthropic)', 'Gemini (Google)', 'other']);
  assert.deepEqual(names('local').map((k) => S[k].label || k), ['LM Studio', 'Ollama', 'local']);
  assert.ok(!Object.keys(S).some((k) => S[k].chosen || S[k].default), 'none is the first choice');
  for (const k of ['openai', 'anthropic', 'gemini']) {
    assert.match(S[k].seat, /^[A-Z]{2}$/, k);
    assert.match(S[k].keyUrl, /^https:\/\//, k);
    assert.equal(S[k].effort, true, k);
    assert.equal(S[k].models.length, 4, k);
    assert.ok(!S[k].models.some((m) => /preview|beta|exp/.test(m)), k + ': no model on trial');
  }
  const more = S.other.addresses;
  assert.deepEqual(more.map((x) => x.name), more.map((x) => x.name).sort());
  for (const x of more) { assert.match(x.url, /^https:\/\//); assert.match(x.seat, /^[A-Z]{2}$/); assert.match(x.keyUrl, /^https:\/\//); }
  assert.ok(!/deepseek/i.test(JSON.stringify(S)), 'no service in a country without an EU adequacy decision');
});

test('who receives what is sent: the company, the address of another service, or nobody when the program is on this computer', () => {
  const who = (provider, baseUrl) => Providers.receiver({ provider, baseUrl });
  assert.deepEqual(who('openai'), { id: 'openai', name: 'OpenAI', seat: 'US' });
  assert.deepEqual(who('anthropic'), { id: 'anthropic', name: 'Anthropic', seat: 'US' });
  assert.deepEqual(who('gemini'), { id: 'gemini', name: 'Google', seat: 'US' });
  assert.deepEqual(who('other', 'https://api.mistral.ai/v1/'), { id: 'api.mistral.ai', name: 'Mistral', seat: 'FR' });
  assert.deepEqual(who('other', 'https://ai.studio-rossi.example/v1'), { id: 'ai.studio-rossi.example', name: 'ai.studio-rossi.example', seat: '' });
  for (const url of ['http://localhost:11434/v1', 'http://127.0.0.1:1234/v1', 'http://[::1]:8080/v1', 'http://ai.localhost/v1']) assert.equal(who('ollama', url).seat, 'local', url);
  // The address decides, not the button: a program "on this computer" at the address of somebody else is somebody else.
  assert.deepEqual(who('ollama', 'https://ollama.example.com/v1'), { id: 'ollama.example.com', name: 'ollama.example.com', seat: '' });
  assert.equal(who('other', 'http://localhost:9000/v1').seat, 'local');
  for (const url of ['http://localhost.example.com/v1', 'http://127.0.0.1.example.com/v1', 'http://192.168.1.20:11434/v1']) assert.notEqual(who('other', url).seat, 'local', url);
  assert.equal(who('other', ''), null);
  assert.equal(who('', ''), null);
});

test('the same depth of reasoning for every cloud service, only where the model knows it', async () => {
  const sent = async (provider, model, effort) => { const m = mock({}); await Providers.call({ provider, apiKey: 'k', model, effort, fetch: m.fetch }, { system: 'S', messages: [USER], tools: [] }).catch(() => {}); return m.calls[0].body; };
  assert.deepEqual((await sent('openai', 'gpt-6.3-astra', 'high')).reasoning, { effort: 'high' });
  assert.deepEqual((await sent('openai', 'gpt-5.1')).reasoning, { effort: 'medium' });
  assert.equal((await sent('openai', 'gpt-4.1', 'high')).reasoning, undefined);
  assert.deepEqual((await sent('anthropic', 'claude-opus-5-6', 'low')).output_config, { effort: 'low' });
  assert.deepEqual((await sent('gemini', 'gemini-4-carbon', 'high')).generationConfig, { thinkingConfig: { thinkingLevel: 'HIGH' } });
  assert.deepEqual((await sent('gemini', 'gemini-helium', 'low')).generationConfig, { thinkingConfig: { thinkingLevel: 'LOW' } });
  assert.equal((await sent('gemini', 'gemini-2.5-flash', 'high')).generationConfig, undefined);
});

test('what is sent is not kept by the service for its records, where the service lets the app say so', async () => {
  const openai = mock({ output: [] });
  await Providers.call({ provider: 'openai', apiKey: 'k', fetch: openai.fetch }, { system: 'S', messages: [USER], tools: [] });
  assert.equal(openai.calls[0].body.store, false);
  const gemini = mock({ candidates: [] });
  await Providers.call({ provider: 'gemini', apiKey: 'k', fetch: gemini.fetch }, { system: 'S', messages: [USER], tools: [] });
  await Providers.search({ provider: 'gemini', apiKey: 'k', fetch: gemini.fetch }, 'prezzi a Modena');
  assert.deepEqual(gemini.calls.map((c) => c.body.store), [false, false]);
});

test('Anthropic: another model answers after a refusal only for the models that have one', async () => {
  const beta = async (model) => { const m = mock({ content: [] }); await Providers.call({ provider: 'anthropic', apiKey: 'k', model, fetch: m.fetch }, { system: 'S', messages: [USER], tools: [] }); return m.calls[0].body.fallbacks; };
  for (const model of ['claude-opus-5-6', 'claude-sonnet-5-6', 'claude-fable-5-2', 'claude-opus-5-5']) assert.equal(await beta(model), 'default', model);
  assert.equal(await beta('claude-haiku-5-5'), undefined);
});

test('the models that the service offers to this key, or that the program on this computer has', async () => {
  const list = async (cfg, response) => { const m = mock(response); const out = await Providers.models(Object.assign({ apiKey: 'k', fetch: m.fetch }, cfg)); return { out, call: m.calls[0] }; };
  const a = await list({ provider: 'anthropic' }, { data: [{ id: 'claude-opus-5-6' }, { id: 'claude-haiku-5-5' }] });
  assert.equal(a.call.url, 'https://api.anthropic.com/v1/models?limit=100');
  assert.equal(a.call.init.headers['x-api-key'], 'k');
  assert.equal(a.call.init.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.deepEqual(a.out, ['claude-opus-5-6', 'claude-haiku-5-5']);
  // OpenAI lists everything it has: only the models for a chat with tools stay, the newest first, a dated copy only when it is alone.
  const o = await list({ provider: 'openai' }, { data: [{ id: 'gpt-6-luna', created: 10 }, { id: 'whisper-1', created: 1 }, { id: 'gpt-6.3-astra', created: 30 }, { id: 'gpt-6.3-astra-2026-12-01', created: 31 }, { id: 'gpt-image-3', created: 40 }, { id: 'gpt-6-audio', created: 41 }, { id: 'text-embedding-4', created: 42 }, { id: 'o9-2026-10-02', created: 5 }] });
  assert.equal(o.call.url, 'https://api.openai.com/v1/models');
  assert.equal(o.call.init.headers.Authorization, 'Bearer k');
  assert.deepEqual(o.out, ['gpt-6.3-astra', 'gpt-6-luna', 'o9-2026-10-02']);
  const g = await list({ provider: 'gemini' }, { models: [{ name: 'models/gemini-4-carbon', supportedGenerationMethods: ['generateContent', 'countTokens'] }, { name: 'models/gemini-live-1', supportedGenerationMethods: ['bidiGenerateContent'] }, { name: 'models/gemini-3.1-flash-image', supportedGenerationMethods: ['generateContent'] }, { name: 'models/embedding-9', supportedGenerationMethods: ['embedContent'] }] });
  assert.equal(g.call.url, 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000');
  assert.equal(g.call.init.headers['x-goog-api-key'], 'k');
  assert.ok(!g.call.url.includes('key='), 'the key is never in an address');
  assert.deepEqual(g.out, ['gemini-4-carbon']);
  const l = await list({ provider: 'lmstudio', apiKey: '', baseUrl: 'http://localhost:1234/v1/' }, { object: 'list', data: [{ id: 'gemma4:e4b' }, { id: 'qwen3-embedding:0.6b' }, { id: 'qwen2.5-14b-instruct' }] });
  assert.equal(l.call.url, 'http://localhost:1234/v1/models');
  assert.equal(l.call.init.headers.Authorization, undefined);
  assert.deepEqual(l.out, ['gemma4:e4b', 'qwen2.5-14b-instruct']);
  // Ollama says what each model can do; an old version does not, and then the names decide.
  const ol = await list({ provider: 'ollama', apiKey: '', baseUrl: 'http://localhost:11434/v1' }, { models: [{ name: 'gpt-oss:20b', capabilities: ['completion', 'tools'] }, { name: 'phi:2', capabilities: ['completion'] }, { name: 'qwen3-x:0.6b', capabilities: ['tools', 'embedding'] }, { name: 'gemma4:e4b' }, { name: 'nomic-embed-text' }] });
  assert.equal(ol.call.url, 'http://localhost:11434/api/tags');
  assert.deepEqual(ol.out, ['gpt-oss:20b', 'gemma4:e4b']);
  // Where the service says which models can use tools, the others stay out.
  const r = await list({ provider: 'other', baseUrl: 'https://openrouter.ai/api/v1' }, { data: [{ id: 'a/one', supported_parameters: ['tools', 'max_tokens'] }, { id: 'b/two', supported_parameters: ['max_tokens'] }] });
  assert.deepEqual(r.out, ['a/one']);
  const mi = await list({ provider: 'other', baseUrl: 'https://api.mistral.ai/v1' }, { data: [{ id: 'large', capabilities: { function_calling: true } }, { id: 'ocr', capabilities: { function_calling: false } }] });
  assert.deepEqual(mi.out, ['large']);
  await assert.rejects(Providers.models({ provider: 'openai', apiKey: 'bad', fetch: mock({ error: { message: 'Incorrect API key' } }, 401).fetch }), /401.*Incorrect API key/);
});

test('a service with its own address and a program on this computer speak the same language', async () => {
  for (const provider of ['other', 'lmstudio', 'local', 'compatible']) {
    const m = mock({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'ok' } }] });
    const out = await Providers.call({ provider, baseUrl: 'http://localhost:1234/v1', model: 'x', fetch: m.fetch }, { system: 'S', messages: [USER], tools: TOOLS });
    assert.equal(m.calls[0].url, 'http://localhost:1234/v1/chat/completions', provider);
    assert.equal(out.message.text, 'ok');
  }
  await assert.rejects(Providers.call({ provider: '', fetch: async () => ({}) }, { system: 'S', messages: [] }), /provider/);
});

// Ollama reads 4096 tokens of a request unless somebody asks for more, and the instructions of Valesta alone are longer than
// that: the API that it shares with the others has no way to ask, its own has one.
test('Ollama: its own interface, with the room that the request needs', async () => {
  const answer = { message: { role: 'assistant', content: '', thinking: 'mmm', tool_calls: [{ function: { name: 'update_fields', arguments: { updates: [] } } }, { id: 'call_7', function: { name: 'web_search', arguments: { query: 'x' } } }] }, done_reason: 'stop', prompt_eval_count: 4337, eval_count: 12 };
  const ask = async (cfg, req, response) => { const m = mock(response || answer); const out = await Providers.call(Object.assign({ provider: 'ollama', model: 'qwen3', fetch: m.fetch }, cfg), Object.assign({ system: 'SYS', messages: [USER], tools: TOOLS }, req)); return { out, c: m.calls[0] }; };
  // The address with or without /v1, as version 1.1 wrote it.
  for (const baseUrl of ['http://localhost:11434', 'http://localhost:11434/v1/']) assert.equal((await ask({ baseUrl })).c.url, 'http://localhost:11434/api/chat');
  const { out, c } = await ask({ baseUrl: 'http://localhost:11434' });
  assert.equal(c.body.stream, false);
  assert.equal(c.body.options.num_ctx, 16384);
  assert.deepEqual(c.body.messages[0], { role: 'system', content: 'SYS' });
  assert.equal(c.body.messages[1].role, 'user');
  assert.deepEqual(c.body.messages[1].images, ['/9j/AAA'], 'the picture alone, without its type');
  assert.match(c.body.messages[1].content, /nota\.pdf/, 'PDFs are described, not sent');
  assert.ok(!c.body.tools.some((t) => t.function.name === 'web_search'), 'no search tool without a search backend');
  assert.equal(c.init.headers.Authorization, undefined);
  assert.equal(out.stop, 'tool');
  assert.deepEqual(out.message.toolCalls[0].args, { updates: [] });
  assert.ok(out.message.toolCalls[0].id && out.message.toolCalls[1].id === 'call_7', 'every call has a name of its own');
  assert.deepEqual(out.usage, { input_tokens: 4337, output_tokens: 12 });
  // The next request: what the model said comes back as it was, and each result says of which tool it is.
  const next = await ask({ baseUrl: 'http://localhost:11434' }, { messages: [USER, out.message, { role: 'tool', results: [{ id: out.message.toolCalls[0].id, name: 'update_fields', content: '{"ok":true}' }] }] }, { message: { role: 'assistant', content: ' Fatto. ' }, done_reason: 'length' });
  assert.deepEqual(next.c.body.messages[2], answer.message);
  assert.deepEqual(next.c.body.messages[3], { role: 'tool', tool_name: 'update_fields', content: '{"ok":true}' });
  assert.equal(next.out.message.text, 'Fatto.');
  assert.equal(next.out.stop, 'length');
  // A long document asks for more room; nothing asks for more than the largest step.
  const room = async (chars) => (await ask({ baseUrl: 'http://localhost:11434' }, { messages: [{ role: 'user', parts: [{ type: 'text', text: 'x'.repeat(chars) }] }] })).c.body.options.num_ctx;
  assert.equal(await room(20000), 16384);
  assert.equal(await room(60000), 32768);
  assert.equal(await room(150000), 65536);
  assert.equal(await room(2000000), 131072);
  await assert.rejects(Providers.call({ provider: 'ollama', model: 'phi', baseUrl: 'http://localhost:11434', fetch: mock({ error: 'phi does not support tools' }, 400).fetch }, { system: 'S', messages: [USER], tools: TOOLS }), /400: phi does not support tools/);
});

test('the thoughts that a local program leaves in the answer are not shown', async () => {
  const one = async (provider, response) => (await Providers.call({ provider, model: 'x', baseUrl: 'http://localhost:1234/v1', fetch: mock(response).fetch }, { system: 'S', messages: [USER], tools: [] })).message.text;
  const words = '<think>\nL’utente chiede…\n</think>\n\nManca l’anno.';
  assert.equal(await one('lmstudio', { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: words } }] }), 'Manca l’anno.');
  assert.equal(await one('ollama', { message: { role: 'assistant', content: words }, done_reason: 'stop' }), 'Manca l’anno.');
  assert.equal(await one('lmstudio', { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'Il segno <think> resta.' } }] }), 'Il segno <think> resta.');
});
