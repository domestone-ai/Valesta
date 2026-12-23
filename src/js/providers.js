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
/* Providers — HTTP adapters for language models (no external library; fetch is injected): AI services in the cloud, each with
 * its own API or with the Chat Completions API that many share, and AI programs on this computer (the same API; Ollama its own).
 * Neutral message format:
 *   { role:'user', parts:[{type:'text',text} | {type:'image',mime,data} | {type:'file',mime,name,data}] }
 *   { role:'assistant', provider, text, toolCalls:[{id,name,args}], raw }   (raw = native content to send back)
 *   { role:'tool', results:[{id,name,content,isError}] }
 * call(cfg, {system, messages, tools, webSearch}) → { message, stop: 'end'|'tool'|'pause'|'refusal'|'length', usage }
 * models(cfg) → the models that the service offers to this key; receiver(cfg) → who receives what is sent.
 */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Providers = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Two groups, always shown together and with the same weight: services in the cloud, programs on this computer. Nobody is
  // chosen for the person, and the names of a group are in alphabetical order. The lists of models come from the page of each
  // maker (23 Dec 2026): first the one that it advises to start with (where it advises none, the most capable), then from the
  // most capable to the fastest. "Test connection" reads the list that the service has at that moment.
  const SERVICES = {
    openai: { group: 'cloud', api: 'openai', label: 'ChatGPT (OpenAI)', company: 'OpenAI', seat: 'US', keyUrl: 'https://platform.openai.com/api-keys', search: 'native', effort: true,
      models: ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna'] },
    anthropic: { group: 'cloud', api: 'anthropic', label: 'Claude (Anthropic)', company: 'Anthropic', seat: 'US', keyUrl: 'https://platform.claude.com/settings/keys', search: 'native', effort: true,
      models: ['claude-opus-5-6', 'claude-fable-5-2', 'claude-sonnet-5-6', 'claude-haiku-5-5'] },
    gemini: { group: 'cloud', api: 'gemini', label: 'Gemini (Google)', company: 'Google', seat: 'US', keyUrl: 'https://aistudio.google.com/apikey', search: 'tool', effort: true,
      models: ['gemini-4-carbon', 'gemini-4-neon', 'gemini-helium', 'gemini-3.5-flash-lite'] },
    other: { group: 'cloud', api: 'compatible', label: '', search: 'none', models: [],
      addresses: [
        { name: 'Groq', url: 'https://api.groq.com/openai/v1', seat: 'US', keyUrl: 'https://console.groq.com/keys' },
        { name: 'Mistral', url: 'https://api.mistral.ai/v1', seat: 'FR', keyUrl: 'https://console.mistral.ai/api-keys' },
        { name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', seat: 'US', keyUrl: 'https://openrouter.ai/settings/keys' },
      ] },
    lmstudio: { group: 'local', api: 'compatible', label: 'LM Studio', url: 'http://localhost:1234/v1', search: 'none', models: [] },
    ollama: { group: 'local', api: 'ollama', label: 'Ollama', url: 'http://localhost:11434', search: 'none', models: [] },
    local: { group: 'local', api: 'compatible', label: '', url: '', search: 'none', models: [] },
  };
  const apiOf = (provider) => (SERVICES[provider] ? SERVICES[provider].api : provider);
  const firstModel = (provider) => SERVICES[provider].models[0];
  const searchMode = (provider) => (SERVICES[provider] || {}).search || 'none';
  const hostOf = (url) => { try { return new URL(String(url)).hostname.replace(/^\[|\]$/g, ''); } catch (e) { return ''; } };
  const onThisComputer = (host) => host === 'localhost' || /\.localhost$/.test(host) || /^127\.\d+\.\d+\.\d+$/.test(host) || host === '::1';
  // Who receives what is sent: { id, name, seat }. The seat is a country code, 'local' (nobody: a program on this computer) or ''
  // (not known). For an address that a person writes, the address decides, not the button pressed.
  function receiver(cfg) {
    const s = SERVICES[cfg.provider];
    if (!s) return null;
    if (s.company) return { id: cfg.provider, name: s.company, seat: s.seat };
    const host = hostOf(cfg.baseUrl);
    if (!host) return null;
    if (onThisComputer(host)) return { id: 'local', name: s.label || host, seat: 'local' };
    const known = SERVICES.other.addresses.find((x) => hostOf(x.url) === host);
    return { id: host, name: known ? known.name : host, seat: known ? known.seat : '' };
  }
  const trimSlash = (u) => String(u || '').replace(/\/+$/, '');
  const safeJson = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };

  async function ask(fetch, url, init) {
    if (typeof fetch !== 'function') throw new Error('fetch not available');
    const r = await fetch(url, init);
    let data;
    try { data = await r.json(); } catch (e) { data = null; }
    if (!r.ok) {
      const msg = (data && data.error && (data.error.message || data.error)) || (data && data.message) || `HTTP ${r.status}`;
      throw new Error(`${r.status}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
    }
    return data || {};
  }
  const post = (fetch, url, headers, body) => ask(fetch, url, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) });
  // Tools that need an app-side backend ("optional") are offered only when that backend exists.
  const fnTools = (tools, keepSearch) => (tools || []).filter((t) => !(t.optional === 'search' && !keepSearch));

  // ---------- Anthropic (Messages API, direct browser access) ----------
  const DYNAMIC_SEARCH = /^claude-(fable|mythos|opus-5|opus-4-[678]|sonnet-5|sonnet-4-6)/;
  const EFFORT = /^claude-(fable|mythos|opus-[45]|sonnet-5|sonnet-4-6|haiku-5)/;
  const FALLBACKS = /^claude-(fable-5-[12]|opus-5(-[56])?|sonnet-5-[56])$/;
  const anthropicUrl = (cfg) => (trimSlash(cfg.baseUrl) || 'https://api.anthropic.com') + '/v1';
  const anthropicHeaders = (cfg) => ({ 'x-api-key': cfg.apiKey || '', 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' });
  function anthropicContent(parts) {
    const files = [];
    const rest = [];
    (parts || []).forEach((p) => {
      if (p.type === 'file' && p.mime === 'application/pdf') files.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.data }, title: p.name });
      else if (p.type === 'image') files.push({ type: 'image', source: { type: 'base64', media_type: p.mime, data: p.data } });
      else if (p.type === 'text' && p.text) rest.push({ type: 'text', text: p.text });
    });
    return files.concat(rest);
  }
  async function anthropic(cfg, req) {
    const model = cfg.model || firstModel('anthropic');
    const tools = fnTools(req.tools, false).filter((t) => !(req.webSearch && t.name === 'web_search'))
      .map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
    if (req.webSearch) {
      const dyn = DYNAMIC_SEARCH.test(model);
      tools.push({ type: dyn ? 'web_search_20260209' : 'web_search_20250305', name: 'web_search', max_uses: 8 });
      tools.push({ type: dyn ? 'web_fetch_20260209' : 'web_fetch_20250910', name: 'web_fetch', max_uses: 8 });
    }
    const messages = [];
    (req.messages || []).forEach((m) => {
      if (m.role === 'user') messages.push({ role: 'user', content: anthropicContent(m.parts) });
      else if (m.role === 'assistant') messages.push({ role: 'assistant', content: m.raw || [{ type: 'text', text: m.text || '' }] });
      else if (m.role === 'tool') messages.push({ role: 'user', content: m.results.map((r) => Object.assign({ type: 'tool_result', tool_use_id: r.id, content: String(r.content) }, r.isError ? { is_error: true } : {})) });
    });
    const body = { model, max_tokens: 16000, system: req.system, messages };
    if (tools.length) body.tools = tools;
    if (EFFORT.test(model)) body.output_config = { effort: cfg.effort || 'medium' };
    const headers = anthropicHeaders(cfg);
    const url = anthropicUrl(cfg) + '/messages';
    let data;
    if (FALLBACKS.test(model)) {
      // Server-side refusal fallbacks (beta): if this account does not accept them, the request is repeated once without.
      try {
        data = await post(cfg.fetch, url, Object.assign({}, headers, { 'anthropic-beta': 'server-side-fallback-2026-07-01' }), Object.assign({}, body, { fallbacks: 'default' }));
      } catch (e) {
        if (!/^400:.*fallback/i.test(e.message)) throw e;
      }
    }
    if (!data) data = await post(cfg.fetch, url, headers, body);
    const content = Array.isArray(data.content) ? data.content : [];
    const text = content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    const toolCalls = content.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, args: b.input || {} }));
    const sr = data.stop_reason;
    const stop = sr === 'tool_use' ? 'tool' : sr === 'pause_turn' ? 'pause' : sr === 'refusal' ? 'refusal' : sr === 'max_tokens' ? 'length' : toolCalls.length ? 'tool' : 'end';
    const sources = [];
    content.filter((b) => b.type === 'web_search_tool_result' && Array.isArray(b.content)).forEach((b) => b.content.forEach((x) => { if (x.url) sources.push({ title: x.title || x.url, url: x.url }); }));
    return { message: { role: 'assistant', provider: 'anthropic', text, toolCalls, raw: content, sources }, stop, usage: data.usage || null };
  }

  // ---------- OpenAI (Responses API, stateless: store=false, replay of output items) ----------
  const OPENAI_REASONS = /^(o\d|gpt-[56])/;
  const openaiUrl = (cfg) => trimSlash(cfg.baseUrl) || 'https://api.openai.com/v1';
  const bearer = (cfg) => (cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {});
  async function openai(cfg, req) {
    const model = cfg.model || firstModel('openai');
    const tools = fnTools(req.tools, false).filter((t) => !(req.webSearch && t.name === 'web_search'))
      .map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false }));
    if (req.webSearch) tools.push({ type: 'web_search' });
    const input = [];
    (req.messages || []).forEach((m) => {
      if (m.role === 'user') {
        input.push({ role: 'user', content: (m.parts || []).map((p) => {
          if (p.type === 'text') return { type: 'input_text', text: p.text };
          if (p.type === 'image') return { type: 'input_image', image_url: `data:${p.mime};base64,${p.data}` };
          if (p.type === 'file') return { type: 'input_file', filename: p.name || 'document.pdf', file_data: `data:${p.mime};base64,${p.data}` };
          return null;
        }).filter(Boolean) });
      } else if (m.role === 'assistant') (m.raw || [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: m.text || '' }] }]).forEach((it) => input.push(it));
      else if (m.role === 'tool') m.results.forEach((r) => input.push({ type: 'function_call_output', call_id: r.id, output: String(r.content) }));
    });
    const body = { model, instructions: req.system, input, store: false };
    if (tools.length) body.tools = tools;
    if (OPENAI_REASONS.test(model)) { body.include = ['reasoning.encrypted_content']; body.reasoning = { effort: cfg.effort || 'medium' }; }
    const data = await post(cfg.fetch, openaiUrl(cfg) + '/responses', bearer(cfg), body);
    const output = Array.isArray(data.output) ? data.output : [];
    const text = output.filter((o) => o.type === 'message').map((o) => (o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join('')).join('\n').trim();
    const toolCalls = output.filter((o) => o.type === 'function_call').map((o) => ({ id: o.call_id, name: o.name, args: safeJson(o.arguments, {}) }));
    const sources = [];
    output.filter((o) => o.type === 'message').forEach((o) => (o.content || []).forEach((c) => (c.annotations || []).forEach((a) => { if (a.url) sources.push({ title: a.title || a.url, url: a.url }); })));
    const stop = toolCalls.length ? 'tool' : data.status === 'incomplete' ? 'length' : 'end';
    return { message: { role: 'assistant', provider: 'openai', text, toolCalls, raw: output, sources }, stop, usage: data.usage || null };
  }

  // ---------- Google Gemini (generateContent; search runs as a separate grounded call) ----------
  function geminiSchema(s) {
    if (!s || typeof s !== 'object') return { type: 'STRING' };
    if (!s.type || (s.type === 'object' && !(s.properties && Object.keys(s.properties).length))) {
      return { type: 'STRING', description: `${s.description ? s.description + ' — ' : ''}JSON value (numbers, true/false, arrays or objects as JSON text)` };
    }
    const out = { type: String(s.type).toUpperCase() };
    if (s.description) out.description = s.description;
    if (Array.isArray(s.enum)) out.enum = s.enum.filter((x) => typeof x === 'string' && x !== '');
    if (out.enum && !out.enum.length) delete out.enum;
    if (s.type === 'object') {
      out.properties = {};
      Object.keys(s.properties).forEach((k) => { out.properties[k] = geminiSchema(s.properties[k]); });
      if (Array.isArray(s.required) && s.required.length) out.required = s.required.filter((k) => k in out.properties);
    }
    if (s.type === 'array') out.items = geminiSchema(s.items);
    return out;
  }
  const geminiBase = (cfg) => trimSlash(cfg.baseUrl) || 'https://generativelanguage.googleapis.com/v1beta';
  const geminiUrl = (cfg, model, method) => `${geminiBase(cfg)}/models/${model}:${method}`;
  const geminiHeaders = (cfg) => ({ 'x-goog-api-key': cfg.apiKey || '' });
  const GEMINI_THINKS = /^gemini-(3|4|helium)/;
  async function gemini(cfg, req) {
    const model = cfg.model || firstModel('gemini');
    const decl = fnTools(req.tools, !!req.webSearch).map((t) => ({ name: t.name, description: t.description, parameters: geminiSchema(t.parameters) }));
    const contents = [];
    let native = {};
    (req.messages || []).forEach((m) => {
      if (m.role === 'user') {
        contents.push({ role: 'user', parts: (m.parts || []).map((p) => (p.type === 'text' ? { text: p.text } : p.type === 'image' || p.type === 'file' ? { inlineData: { mimeType: p.mime, data: p.data } } : null)).filter(Boolean) });
      } else if (m.role === 'assistant') {
        contents.push(m.raw || { role: 'model', parts: [{ text: m.text || '' }] });
        native = {};
        (m.toolCalls || []).forEach((c) => { native[c.id] = c.nativeId || null; });
      } else if (m.role === 'tool') {
        contents.push({ role: 'user', parts: m.results.map((r) => {
          const parsed = safeJson(r.content, null);
          const response = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : { result: parsed != null ? parsed : String(r.content) };
          const fr = { name: r.name, response };
          if (native[r.id]) fr.id = native[r.id];
          return { functionResponse: fr };
        }) });
      }
    });
    // Without "store: false" the service keeps the requests of a new project in its records (its changes of 26 Oct 2026).
    const body = { systemInstruction: { parts: [{ text: req.system }] }, contents, store: false };
    if (GEMINI_THINKS.test(model)) body.generationConfig = { thinkingConfig: { thinkingLevel: (cfg.effort || 'medium').toUpperCase() } };
    if (decl.length) body.tools = [{ functionDeclarations: decl }];
    const data = await post(cfg.fetch, geminiUrl(cfg, model, 'generateContent'), geminiHeaders(cfg), body);
    const cand = (data.candidates || [])[0] || {};
    const content = cand.content || { role: 'model', parts: [] };
    const parts = content.parts || [];
    const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n').trim();
    const toolCalls = parts.filter((p) => p.functionCall).map((p, i) => ({ id: p.functionCall.id || `${p.functionCall.name}-${contents.length}-${i}`, nativeId: p.functionCall.id || null, name: p.functionCall.name, args: p.functionCall.args || {} }));
    const fr = cand.finishReason;
    const stop = toolCalls.length ? 'tool' : fr === 'MAX_TOKENS' ? 'length' : /SAFETY|RECITATION|PROHIBITED|BLOCKLIST/.test(fr || '') ? 'refusal' : 'end';
    return { message: { role: 'assistant', provider: 'gemini', text, toolCalls, raw: { role: 'model', parts }, sources: [] }, stop, usage: data.usageMetadata || null };
  }
  async function geminiSearch(cfg, query) {
    const model = cfg.model || firstModel('gemini');
    const body = { contents: [{ role: 'user', parts: [{ text: `${query}\n\nAnswer with the facts found (prices, sizes, addresses, dates) and keep the source of each.` }] }], tools: [{ google_search: {} }], store: false };
    const data = await post(cfg.fetch, geminiUrl(cfg, model, 'generateContent'), geminiHeaders(cfg), body);
    const cand = (data.candidates || [])[0] || {};
    const answer = ((cand.content && cand.content.parts) || []).filter((p) => p.text).map((p) => p.text).join('\n').trim();
    const chunks = (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
    return { answer, sources: chunks.filter((c) => c.web && c.web.uri).map((c) => ({ title: c.web.title || c.web.uri, url: c.web.uri })) };
  }

  // ---------- other services and programs on this computer (Chat Completions) ----------
  const cannotRead = (p) => `[Attached file "${p.name || 'document'}" (${p.mime}) cannot be read by this model: ask the user to paste its text.]`;
  // Some programs leave the thoughts of the model in its answer.
  const answerOf = (text) => String(text || '').replace(/^\s*<think>[\s\S]*?<\/think>/, '').trim();
  async function compatible(cfg, req) {
    const model = cfg.model || '';
    const tools = fnTools(req.tools, false).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
    const messages = [{ role: 'system', content: req.system }];
    (req.messages || []).forEach((m) => {
      if (m.role === 'user') {
        const parts = (m.parts || []).map((p) => {
          if (p.type === 'text') return { type: 'text', text: p.text };
          if (p.type === 'image') return { type: 'image_url', image_url: { url: `data:${p.mime};base64,${p.data}` } };
          if (p.type === 'file') return { type: 'text', text: cannotRead(p) };
          return null;
        }).filter(Boolean);
        messages.push({ role: 'user', content: parts.every((p) => p.type === 'text') ? parts.map((p) => p.text).join('\n\n') : parts });
      } else if (m.role === 'assistant') messages.push(m.raw || { role: 'assistant', content: m.text || '' });
      else if (m.role === 'tool') m.results.forEach((r) => messages.push({ role: 'tool', tool_call_id: r.id, content: String(r.content) }));
    });
    const body = { model, messages };
    if (tools.length) { body.tools = tools; body.tool_choice = 'auto'; }
    const data = await post(cfg.fetch, trimSlash(cfg.baseUrl) + '/chat/completions', bearer(cfg), body);
    const ch = (data.choices || [])[0] || {};
    const msg = ch.message || { role: 'assistant', content: '' };
    const toolCalls = (msg.tool_calls || []).map((c) => ({ id: c.id, name: c.function && c.function.name, args: typeof (c.function && c.function.arguments) === 'string' ? safeJson(c.function.arguments, {}) : (c.function && c.function.arguments) || {} }));
    const raw = { role: 'assistant', content: msg.content || '' };
    if (msg.tool_calls && msg.tool_calls.length) raw.tool_calls = msg.tool_calls;
    const stop = toolCalls.length ? 'tool' : ch.finish_reason === 'length' ? 'length' : 'end';
    return { message: { role: 'assistant', provider: 'compatible', text: answerOf(msg.content), toolCalls, raw, sources: [] }, stop, usage: data.usage || null };
  }

  // ---------- Ollama (its own interface: only there a request can say how much room it needs) ----------
  // On a computer with little graphic memory Ollama reads 4096 tokens and refuses what is longer: the instructions and the tools
  // of Valesta alone are more. A token is about three characters; 4096 more are for the answer. The steps are far apart, because
  // at every change Ollama loads the model again.
  const ROOMS = [16384, 32768, 65536, 131072];
  const ollamaUrl = (cfg) => trimSlash(cfg.baseUrl).replace(/\/v1$/, '') + '/api';
  async function ollama(cfg, req) {
    const tools = fnTools(req.tools, false).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
    const messages = [{ role: 'system', content: req.system }];
    let pictures = 0;
    let chars = JSON.stringify(tools).length + String(req.system).length;
    (req.messages || []).forEach((m) => {
      const before = messages.length;
      if (m.role === 'user') {
        const parts = m.parts || [];
        const images = parts.filter((p) => p.type === 'image').map((p) => p.data);
        messages.push({ role: 'user', content: parts.map((p) => (p.type === 'text' ? p.text : p.type === 'file' ? cannotRead(p) : '')).filter(Boolean).join('\n\n') });
        chars += messages[before].content.length;
        if (images.length) { messages[before].images = images; pictures += images.length; }
        return;
      }
      if (m.role === 'assistant') messages.push(m.raw || { role: 'assistant', content: m.text || '' });
      else if (m.role === 'tool') m.results.forEach((r) => messages.push({ role: 'tool', tool_name: r.name, content: String(r.content) }));
      chars += JSON.stringify(messages.slice(before)).length;
    });
    const need = chars / 3 + pictures * 1500 + 4096;
    const body = { model: cfg.model || '', messages, stream: false, options: { num_ctx: ROOMS.find((x) => x >= need) || ROOMS[ROOMS.length - 1] } };
    if (tools.length) body.tools = tools;
    const data = await post(cfg.fetch, ollamaUrl(cfg) + '/chat', bearer(cfg), body);
    const raw = data.message || { role: 'assistant', content: '' };
    const toolCalls = (raw.tool_calls || []).map((c, i) => ({ id: c.id || `call_${i + 1}`, name: c.function && c.function.name, args: (c.function && c.function.arguments) || {} }));
    const stop = toolCalls.length ? 'tool' : data.done_reason === 'length' ? 'length' : 'end';
    return { message: { role: 'assistant', provider: 'ollama', text: answerOf(raw.content), toolCalls, raw, sources: [] }, stop, usage: { input_tokens: data.prompt_eval_count, output_tokens: data.eval_count } };
  }

  // ---------- the models of a service ----------
  // Only the models for a conversation with tools. Two services say little about what a model does: the names do.
  const NOT_CHAT = /embed|rerank|whisper|tts|moderation|transcri/i;
  const OTHER_USE = /audio|realtime|image|search|instruct|live|robotics|computer-use/i;
  const LISTS = {
    anthropic: async (cfg) => (await ask(cfg.fetch, anthropicUrl(cfg) + '/models?limit=100', { headers: anthropicHeaders(cfg) })).data.map((m) => m.id),
    openai: async (cfg) => {
      const all = (await ask(cfg.fetch, openaiUrl(cfg) + '/models', { headers: bearer(cfg) })).data.filter((m) => /^(gpt-|o\d)/.test(m.id) && !OTHER_USE.test(m.id));
      const names = new Set(all.map((m) => m.id));
      return all.filter((m) => !names.has(m.id.replace(/-\d{4}-\d{2}-\d{2}$/, '')) || !/-\d{4}-\d{2}-\d{2}$/.test(m.id)).sort((a, b) => (b.created || 0) - (a.created || 0)).map((m) => m.id);
    },
    gemini: async (cfg) => (await ask(cfg.fetch, geminiBase(cfg) + '/models?pageSize=1000', { headers: geminiHeaders(cfg) })).models
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => String(m.name).replace(/^models\//, '')).filter((m) => /^gemini-/.test(m) && !OTHER_USE.test(m)),
    compatible: async (cfg) => (await ask(cfg.fetch, trimSlash(cfg.baseUrl) + '/models', { headers: bearer(cfg) })).data
      .filter((m) => !(m.supported_parameters && !m.supported_parameters.includes('tools')) && !(m.capabilities && m.capabilities.function_calling === false)).map((m) => m.id),
    ollama: async (cfg) => (await ask(cfg.fetch, ollamaUrl(cfg) + '/tags', { headers: bearer(cfg) })).models
      .filter((m) => !m.capabilities || ['completion', 'tools'].every((x) => m.capabilities.includes(x))).map((m) => m.name),
  };
  async function models(cfg) { return (await LISTS[apiOf(cfg.provider)](cfg)).filter((id) => id && !NOT_CHAT.test(id)); }

  const CALLS = { anthropic, openai, gemini, compatible, ollama };
  function call(cfg, req) {
    const api = apiOf(cfg && cfg.provider);
    return CALLS[api] ? CALLS[api](cfg, req) : Promise.reject(new Error('unknown provider ' + (cfg && cfg.provider)));
  }
  const search = (cfg, query) => (cfg && cfg.provider === 'gemini' ? geminiSearch(cfg, query) : Promise.resolve(null));

  return { SERVICES, call, models, search, searchMode, receiver, geminiSchema };
});
