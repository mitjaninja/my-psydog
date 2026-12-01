import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pauseBefore, sendPaced } from '../src/bot/pace.js';

test('пауза перед сообщением растёт с длиной текста, но не больше 2,5 с', () => {
  assert.ok(pauseBefore('Привет') >= 700);
  assert.ok(pauseBefore('а'.repeat(60)) > pauseBefore('а'.repeat(10)));
  assert.equal(pauseBefore('а'.repeat(1000)), 2500);
});

test('первое сообщение сразу, перед следующими — «печатает» и пауза; очередь на чат сохраняет порядок', async () => {
  const log: string[] = [];
  const sender = {
    send: async (t: string) => void log.push(`send:${t}`),
    typing: async () => void log.push('typing'),
    textOf: (t: string) => t,
    sleep: async (ms: number) => void log.push(`sleep:${ms > 0}`),
  };
  const a = sendPaced('1', ['a1', 'a2', 'a3'], sender);
  await a.first;
  assert.deepEqual(log.slice(0, 1), ['send:a1']);
  // Человек нажал кнопку, пока Пушок ещё досылает первые ответы
  const b = sendPaced('1', ['b1'], sender);
  await Promise.all([a.done, b.done]);
  assert.deepEqual(log, [
    'send:a1',
    'typing',
    'sleep:true',
    'send:a2',
    'typing',
    'sleep:true',
    'send:a3',
    'send:b1',
  ]);
});

test('ошибка отправки не ломает очередь чата', async () => {
  const errors: unknown[] = [];
  const sent: string[] = [];
  const s = {
    send: async (t: string) => {
      if (t === 'bad') throw new Error('x');
      sent.push(t);
    },
    typing: async () => undefined,
    textOf: (t: string) => t,
    sleep: async () => undefined,
    onError: (e: unknown) => void errors.push(e),
  };
  const a = sendPaced('2', ['bad', 'skip'], s);
  await a.first;
  await a.done;
  await sendPaced('2', ['ok'], s).done;
  assert.deepEqual(sent, ['ok']);
  assert.equal(errors.length, 1);
});
