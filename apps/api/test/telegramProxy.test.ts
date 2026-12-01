import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import type { AddressInfo } from 'node:net';
import { Bot } from 'grammy';
import { loadConfig } from '../src/config.js';
import { telegramClientOptions, telegramProxyAgent } from '../src/bot/telegramClient.js';

test('TELEGRAM_PROXY: пусто — без прокси; http и socks5 — свой агент; мусор — понятная ошибка', () => {
  assert.equal(telegramProxyAgent(undefined), undefined);
  assert.deepEqual(telegramClientOptions(undefined), {});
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
    client: telegramClientOptions(`http://127.0.0.1:${port}`),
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
    client: telegramClientOptions(`socks5://127.0.0.1:${port}`),
  });
  await assert.rejects(bot.api.getMe());
  proxy.close();
  assert.deepEqual(greetings, [5]);
});
