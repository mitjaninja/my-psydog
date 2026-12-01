import { test } from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error — обычный JS-модуль воркера без типов
import worker from '../../../deploy/cloudflare-worker.js';

type Fetch = typeof fetch;

async function run(
  path: string,
  init: RequestInit = {},
  env: Record<string, string> = { BOT_ID: '123' },
) {
  const calls: { url: string; method?: string; body?: string }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, opts: RequestInit) => {
    calls.push({
      url,
      method: opts.method,
      body: opts.body ? await new Response(opts.body).text() : undefined,
    });
    return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
  }) as unknown as Fetch;
  try {
    const res: Response = await worker.fetch(new Request(`https://w.example${path}`, init), env);
    return { status: res.status, calls };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('воркер пересылает запросы нашего бота в api.telegram.org', async () => {
  const r = await run('/bot123:secret/sendMessage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"chat_id":1,"text":"Пушок тебя ждёт"}',
  });
  assert.equal(r.status, 200);
  assert.deepEqual(r.calls, [
    {
      url: 'https://api.telegram.org/bot123:secret/sendMessage',
      method: 'POST',
      body: '{"chat_id":1,"text":"Пушок тебя ждёт"}',
    },
  ]);
  const g = await run('/bot123:secret/getUpdates?timeout=30');
  assert.equal(g.calls[0]!.url, 'https://api.telegram.org/bot123:secret/getUpdates?timeout=30');
});

test('чужие боты и прочие пути — 404, без запроса в Telegram; без BOT_ID — 500', async () => {
  for (const p of ['/bot999:x/getMe', '/', '/bot1234:x/getMe', '/admin']) {
    const r = await run(p);
    assert.equal(r.status, 404, p);
    assert.equal(r.calls.length, 0);
  }
  const noId = await run('/bot123:x/getMe', {}, {});
  assert.equal(noId.status, 500);
  assert.equal(noId.calls.length, 0);
});
