import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { Bot } from 'grammy';
import { loadConfig } from '../src/config.js';
import { createBotSafely } from '../src/bot/bot.js';
import { prisma } from './helpers.js';
import {
  telegramApiRoot,
  telegramClientOptions,
  telegramProxyAgent,
} from '../src/bot/telegramClient.js';

test('TELEGRAM_PROXY: пусто — без прокси; http и socks5 — свой агент; мусор — понятная ошибка', () => {
  assert.equal(telegramProxyAgent(undefined), undefined);
  assert.deepEqual(telegramClientOptions(), {});
  assert.ok(telegramProxyAgent('http://user:pass@1.2.3.4:3128'));
  assert.ok(telegramProxyAgent('socks5://1.2.3.4:1080'));
  assert.throws(() => telegramProxyAgent('ftp://1.2.3.4'), /TELEGRAM_PROXY/);
  const cfg = loadConfig({ NODE_ENV: 'development', TELEGRAM_PROXY: ' socks5://h:1 ' });
  assert.equal(cfg.telegramProxy, 'socks5://h:1');
  assert.equal(loadConfig({ NODE_ENV: 'development' }).telegramProxy, undefined);
});

test('HTTP-прокси: запрос бота к api.telegram.org идёт через CONNECT на прокси', async () => {
  const seen: string[] = [];
  const proxy = http.createServer();
  proxy.on('connect', (req, socket) => {
    seen.push(req.url ?? '');
    socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
  });
  await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r));
  const { port } = proxy.address() as AddressInfo;
  const bot = new Bot('123:fake', {
    client: telegramClientOptions({ proxy: `http://127.0.0.1:${port}` }),
  });
  await assert.rejects(bot.api.getMe());
  proxy.close();
  assert.deepEqual(seen, ['api.telegram.org:443']);
});

test('SOCKS5-прокси: бот открывает SOCKS-сессию', async () => {
  const greetings: number[] = [];
  const proxy = net.createServer((socket) => {
    socket.once('data', (buf) => {
      greetings.push(buf[0]!);
      socket.destroy();
    });
  });
  await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', r));
  const { port } = proxy.address() as AddressInfo;
  const bot = new Bot('123:fake', {
    client: telegramClientOptions({ proxy: `socks5://127.0.0.1:${port}` }),
  });
  await assert.rejects(bot.api.getMe());
  proxy.close();
  assert.deepEqual(greetings, [5]);
});

test('TELEGRAM_API_ROOT: только https, без хвостового слэша; бот ходит туда вместо api.telegram.org', async () => {
  assert.equal(telegramApiRoot(undefined), undefined);
  assert.equal(
    telegramApiRoot('https://pushok-tg.example.workers.dev/'),
    'https://pushok-tg.example.workers.dev',
  );
  assert.throws(() => telegramApiRoot('http://insecure.example'), /TELEGRAM_API_ROOT/);
  assert.equal(
    loadConfig({ NODE_ENV: 'development', TELEGRAM_API_ROOT: 'https://w.example' }).telegramApiRoot,
    'https://w.example',
  );
  assert.deepEqual(telegramClientOptions({ apiRoot: 'https://w.example/' }), {
    apiRoot: 'https://w.example',
  });
});

test('бот с TELEGRAM_API_ROOT шлёт запрос по адресу посредника: /bot<токен>/<метод>', async () => {
  const paths: string[] = [];
  const server = http.createServer((req, res) => {
    paths.push(req.url ?? '');
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        ok: true,
        result: { id: 123, is_bot: true, first_name: 'Пушок', username: 'pushok_care_bot' },
      }),
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  // В тесте — http на localhost: проверяем маршрут, а https требуем только в конфиге
  const bot = new Bot('123:fake', { client: { apiRoot: `http://127.0.0.1:${port}` } });
  const me = await bot.api.getMe();
  server.close();
  assert.equal(me.username, 'pushok_care_bot');
  assert.deepEqual(paths, ['/bot123:fake/getMe']);
});

test('опечатка в TELEGRAM_API_ROOT или TELEGRAM_PROXY не роняет приложение: бот выключен, ошибка в логе', () => {
  const logs: string[] = [];
  for (const route of [
    { apiRoot: 'http://pushok-tg.example.workers.dev' },
    { apiRoot: 'pushok-tg.example.workers.dev' },
    { apiRoot: '"https://pushok-tg.example.workers.dev"' },
    { proxy: 'ftp://1.2.3.4' },
  ]) {
    const bot = createBotSafely('123:fake', 'https://app.example', { prisma }, route, (m) =>
      logs.push(m),
    );
    assert.equal(bot, null);
  }
  assert.equal(logs.length, 4);
  assert.ok(logs.every((m) => m.startsWith('bot is OFF')));
  const ok = createBotSafely(
    '123:fake',
    'https://app.example',
    { prisma },
    { apiRoot: 'https://pushok-tg.example.workers.dev' },
    () => undefined,
  );
  assert.ok(ok);
});
