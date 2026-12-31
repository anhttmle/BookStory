import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, test } from 'node:test';
import WebSocket from 'ws';
import { createApp } from './app';
import { readConfig } from './config';
import { openStore } from './db';
import { cleanMarkdown, LlmError } from './llm';
import type { GenerateRequest, LlmProvider } from './llm/types';
import { toSentenceCase } from './stt';
import { replaceSection, splitSections } from '../shared/sections';

let calls: GenerateRequest[] = [];
let reply: () => string = () => '```markdown\n# Test Book\n\nOnce upon a time.\n```';

const fake = (id: LlmProvider['id'], configured: boolean): LlmProvider => ({
  id,
  name: id,
  configured,
  defaultModel: `${id}-model`,
  envVars: ['KEY'],
  generate: async (req) => {
    calls.push(req);
    return reply();
  },
});

const config = readConfig({ ADMIN_USERNAME: 'root', ADMIN_PASSWORD: 'secret-pass', GENERATE_LIMIT_PER_HOUR: '3' });
const store = openStore(':memory:');
const app = createApp({
  config,
  store,
  providers: [fake('gemini', true), fake('openai', true), fake('anthropic', false)],
  stt: {
    available: () => true,
    shutdown: () => {},
    open: async (h) => ({
      write: () => h.onPartial('Xin'),
      finish: () => h.onFinal('Xin chào'),
      close: () => {},
    }),
  },
});
let base = '';

before(async () => {
  await new Promise<void>((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
});
after(async () => {
  await app.close();
  store.close();
});
beforeEach(() => {
  calls = [];
});

function client() {
  const c = {
    cookie: '',
    async call(method: string, path: string, body?: unknown) {
      const res = await fetch(base + path, {
        method,
        headers: { 'content-type': 'application/json', 'x-bookstory': '1', cookie: c.cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const set = res.headers.get('set-cookie');
      if (set) c.cookie = set.split(';')[0];
      return { status: res.status, data: (await res.json()) as any, setCookie: set ?? '' };
    },
  };
  return c;
}

let n = 0;
async function userClient() {
  const c = client();
  const r = await c.call('POST', '/api/auth/signup', { email: `u${++n}@example.com`, password: 'password123' });
  assert.equal(r.status, 201);
  return c;
}
async function adminClient() {
  const c = client();
  assert.equal((await c.call('POST', '/api/admin/login', { username: 'root', password: 'secret-pass' })).status, 200);
  return c;
}
const allAnswers = () => store.listQuestions().map((q) => ({ questionId: q.id, answer: `answer ${q.id}` }));

test('users can sign up, log out, and log back in', async () => {
  const c = client();
  assert.equal((await c.call('POST', '/api/auth/signup', { email: 'a@b.co', password: 'short' })).status, 400);
  const r = await c.call('POST', '/api/auth/signup', { email: 'A@B.co', password: 'password123' });
  assert.equal(r.status, 201);
  assert.match(r.setCookie, /HttpOnly/);
  assert.match(r.setCookie, /SameSite=Lax/);
  assert.notEqual(store.findUser('a@b.co')!.password_hash, 'password123');
  assert.equal((await client().call('POST', '/api/auth/signup', { email: 'a@b.co', password: 'password123' })).status, 409);

  const old = c.cookie;
  await c.call('POST', '/api/auth/logout');
  c.cookie = old;
  assert.equal((await c.call('GET', '/api/auth/me')).data.user, null);
  assert.equal((await c.call('POST', '/api/auth/login', { email: 'a@b.co', password: 'wrong-pass' })).status, 401);
  assert.equal((await c.call('POST', '/api/auth/login', { email: 'a@b.co', password: 'password123' })).status, 200);
  assert.equal((await c.call('GET', '/api/auth/me')).data.user.name, 'a@b.co');
});

test('repeated failed logins are rate limited', async () => {
  const c = client();
  let status = 0;
  for (let i = 0; i < 11; i++) status = (await c.call('POST', '/api/auth/login', { email: 'x@y.co', password: 'nope' })).status;
  assert.equal(status, 429);
});

test('mutations without the custom header are rejected', async () => {
  const res = await fetch(`${base}/api/auth/logout`, { method: 'POST' });
  assert.equal(res.status, 403);
});

test('admin endpoints reject anonymous and regular users', async () => {
  const anon = client();
  const user = await userClient();
  const forged = client();
  forged.cookie = user.cookie.replace('bookstory_session', 'bookstory_admin');
  for (const c of [anon, user, forged]) {
    assert.equal((await c.call('GET', '/api/admin/config')).status, 401);
    assert.equal((await c.call('POST', '/api/admin/questions', { text: 'x' })).status, 401);
    assert.equal((await c.call('PUT', '/api/admin/llm', { provider: 'openai', model: 'm' })).status, 401);
  }
  assert.equal((await anon.call('POST', '/api/admin/login', { username: 'root', password: 'bad' })).status, 401);
  assert.equal((await anon.call('GET', '/api/interview')).status, 401);
  assert.equal((await anon.call('POST', '/api/generate', { answers: [] })).status, 401);
});

test('admin manages questions', async () => {
  const a = await adminClient();
  assert.equal((await a.call('POST', '/api/admin/questions', { text: '  ' })).status, 400);
  const { data: q } = await a.call('POST', '/api/admin/questions', { text: 'New?', hint: 'h', required: true });
  const edited = await a.call('PUT', `/api/admin/questions/${q.id}`, { text: 'Edited?', required: false });
  assert.deepEqual(edited.data, { id: q.id, text: 'Edited?', hint: '', required: false });

  const ids = store.listQuestions().map((x) => x.id).reverse();
  const ordered = await a.call('PUT', '/api/admin/questions/order', { ids });
  assert.deepEqual(ordered.data.map((x: any) => x.id), ids);
  assert.equal((await a.call('PUT', '/api/admin/questions/order', { ids: [q.id] })).status, 409);
  assert.equal((await a.call('DELETE', `/api/admin/questions/${q.id}`)).status, 200);
  assert.equal((await a.call('DELETE', `/api/admin/questions/${q.id}`)).status, 404);
});

test('generation uses the active prompt and selected provider', async () => {
  const a = await adminClient();
  const u = await userClient();
  assert.deepEqual((await a.call('GET', '/api/admin/config')).data.llm, { provider: 'gemini', model: 'gemini-model' });

  const r = await u.call('POST', '/api/generate', { answers: allAnswers() });
  assert.equal(r.status, 200);
  assert.equal(r.data.markdown, '# Test Book\n\nOnce upon a time.\n');
  assert.equal(calls[0].model, 'gemini-model');
  assert.ok(calls[0].prompt.includes(store.listQuestions()[0].text));

  const { data: p } = await a.call('POST', '/api/admin/prompts', { name: 'P', content: 'Custom prompt' });
  assert.equal((await a.call('POST', `/api/admin/prompts/${p.id}/activate`)).status, 200);
  assert.equal((await a.call('DELETE', `/api/admin/prompts/${p.id}`)).status, 409);
  assert.equal((await a.call('PUT', '/api/admin/llm', { provider: 'anthropic', model: 'm' })).status, 400);
  assert.equal((await a.call('PUT', '/api/admin/llm', { provider: 'openai', model: 'm2' })).status, 200);
  await u.call('POST', '/api/generate', { answers: allAnswers() });
  assert.equal(calls[1].system, 'Custom prompt');
  assert.equal(calls[1].model, 'm2');
});

test('generation validates answers, hides provider details, and is limited', async () => {
  const u = await userClient();
  assert.equal((await u.call('POST', '/api/generate', { answers: [] })).status, 400);
  const long = allAnswers().map((x) => ({ ...x, answer: 'a'.repeat(5001) }));
  assert.equal((await u.call('POST', '/api/generate', { answers: long })).status, 400);

  const original = reply;
  reply = () => {
    throw new LlmError('Safe message', 'internal detail');
  };
  const failed = await u.call('POST', '/api/generate', { answers: allAnswers() });
  reply = original;
  assert.equal(failed.status, 502);
  assert.equal(failed.data.error, 'Safe message');

  for (let i = 0; i < 2; i++) assert.equal((await u.call('POST', '/api/generate', { answers: allAnswers() })).status, 200);
  assert.equal((await u.call('POST', '/api/generate', { answers: allAnswers() })).status, 429);
});

test('speech socket requires login and streams results', async () => {
  const url = `${base.replace('http', 'ws')}/api/stt?rate=16000`;
  await assert.rejects(new Promise((resolve, reject) => new WebSocket(url).on('open', resolve).on('error', reject)), /401/);

  const u = await userClient();
  const ws = new WebSocket(url, { headers: { cookie: u.cookie } });
  const final = await new Promise<string>((resolve, reject) => {
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ready') ws.send(Buffer.alloc(320));
      if (msg.type === 'partial') ws.send('stop');
      if (msg.type === 'final') resolve(msg.text);
    });
  });
  assert.equal(final, 'Xin chào');
});

test('the store grants starting credits and sells materials once', async () => {
  const anon = client();
  assert.equal((await anon.call('GET', '/api/store')).status, 401);
  const u = await userClient();
  const initial = (await u.call('GET', '/api/store')).data;
  assert.equal(initial.credits, 60);
  assert.deepEqual(initial.owned, []);

  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'artwork:owl' })).status, 409);
  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'nope' })).status, 404);
  const bought = await u.call('POST', '/api/store/purchase', { materialId: 'artwork:harbor' });
  assert.equal(bought.status, 200);
  assert.equal(bought.data.credits, 30);
  assert.deepEqual(bought.data.owned, ['artwork:harbor']);
  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'artwork:harbor' })).status, 409);
  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'artwork:lantern' })).data.credits, 0);
  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'palette:ink' })).status, 402);

  const topped = await u.call('POST', '/api/store/credits', { packId: 'starter' });
  assert.equal(topped.data.credits, 50);
  assert.equal((await u.call('POST', '/api/store/purchase', { materialId: 'palette:ink' })).data.credits, 35);
  // Another account does not share the purchase.
  assert.deepEqual((await (await userClient()).call('GET', '/api/store')).data.owned, []);
});

test('regeneration sends comments to the model and can target one section', async () => {
  const u = await userClient();
  const markdown = '# Book\n\nIntro.\n\n## One\n\nFirst chapter.\n\n## Two\n\nSecond chapter.\n';
  const notes = { agendaComments: [{ title: 'One', text: 'Make it funnier' }], passageComments: [{ quote: 'First chapter.', text: 'Too short' }] };
  assert.equal((await u.call('POST', '/api/regenerate', { markdown, section: null, agendaComments: [], passageComments: [] })).status, 400);
  assert.equal((await client().call('POST', '/api/regenerate', { markdown, section: null, ...notes })).status, 401);

  reply = () => '# Book\n\nRevised.';
  const whole = await u.call('POST', '/api/regenerate', { markdown, section: null, ...notes });
  assert.equal(whole.status, 200);
  assert.equal(whole.data.markdown, '# Book\n\nRevised.\n');
  assert.match(calls[0].prompt, /Make it funnier/);
  assert.match(calls[0].prompt, /Too short/);
  assert.match(calls[0].system, /revising a book/);

  reply = () => '## One\n\nA funnier chapter.';
  const part = await u.call('POST', '/api/regenerate', { markdown, section: 1, ...notes });
  assert.equal(part.data.markdown, '# Book\n\nIntro.\n\n## One\n\nA funnier chapter.\n\n## Two\n\nSecond chapter.\n');
  assert.ok(!calls[1].prompt.includes('Second chapter.'));
  assert.equal((await u.call('POST', '/api/regenerate', { markdown, section: 9, ...notes })).status, 400);
});

test('text cleanup helpers', () => {
  assert.equal(toSentenceCase('ĐÂY LÀ  TIẾNG VIỆT'), 'Đây là tiếng việt');
  assert.equal(cleanMarkdown('  # A '), '# A\n');
  const md = '# T\n\n```\n# not a heading\n```\n\n## **Bold** part\n\ntext\n';
  const sections = splitSections(md);
  assert.deepEqual(sections.map((s) => s.title), ['T', 'Bold part']);
  assert.equal(replaceSection(md, sections[1], '## New\n\nbody'), '# T\n\n```\n# not a heading\n```\n\n## New\n\nbody\n');
});
