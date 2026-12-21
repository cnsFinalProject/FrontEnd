import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMemoryDeleteQueue, MEMORY_NOT_FOUND } from './memoryDeleteQueue.ts';

/** 시계를 손으로 돌리는 대기열. send 결과는 memoryId 마다 미리 정한다 */
function setup(results: Record<number, 'ok' | 'fail' | 'gone'> = {}) {
  const log: string[] = [];
  const timers = new Map<number, () => void>();
  let next = 1;
  const pendingSends: Promise<unknown>[] = [];
  const queue = createMemoryDeleteQueue<number>({
    send: (memoryId) => {
      log.push(`send ${memoryId}`);
      const result = results[memoryId] ?? 'ok';
      const sent =
        result === 'ok'
          ? Promise.resolve()
          : Promise.reject(result === 'gone' ? { code: MEMORY_NOT_FOUND, status: 404 } : { code: 'NETWORK_ERROR', status: 0 });
      pendingSends.push(sent.catch(() => undefined));
      return sent;
    },
    hide: (memoryId) => log.push(`hide ${memoryId}`),
    show: (memoryId) => log.push(`show ${memoryId}`),
    failed: () => log.push('toast failed'),
    delayMs: 4_000,
    setTimer: (run) => {
      const handle = next++;
      timers.set(handle, run);
      return handle;
    },
    clearTimer: (handle) => timers.delete(handle),
  });
  /** 기다리던 시간이 다 지남 */
  const tick = () => {
    const runs = [...timers.values()];
    timers.clear();
    runs.forEach((run) => run());
  };
  /** 보낸 요청의 결과까지 기다린다 */
  const settle = async () => {
    await Promise.all(pendingSends);
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { log, queue, tick, settle, timers };
}

test('지우기는 숨긴 뒤 기다렸다 보내고, 되면 그대로 숨긴다', async () => {
  const { log, queue, tick, settle } = setup();
  assert.equal(queue.hide(501), true);
  assert.equal(queue.hide(501), false);
  assert.deepEqual(log, ['hide 501']);
  tick();
  await settle();
  assert.deepEqual(log, ['hide 501', 'send 501']);
});

test('되돌리기는 보내기 전에만 되고 다시 보인다', () => {
  const { log, queue, tick } = setup();
  queue.hide(501);
  queue.restore(501);
  tick();
  assert.deepEqual(log, ['hide 501', 'show 501']);
  assert.equal(queue.pending(), 0);
});

test('요청마다 실패를 따로 본다: 앞 요청이 끝나기 전에 다음 답을 지워도 앞 실패를 놓치지 않는다', async () => {
  const { log, queue, tick, settle } = setup({ 501: 'fail', 502: 'ok' });
  queue.hide(501);
  tick();
  queue.hide(502);
  tick();
  await settle();
  assert.deepEqual(log, ['hide 501', 'send 501', 'hide 502', 'send 502', 'show 501', 'toast failed']);
});

test('이미 지워진 답(MEMORY_NOT_FOUND)은 실패로 보지 않는다(다시 보이지도, 알리지도 않음)', async () => {
  const { log, queue, tick, settle } = setup({ 501: 'gone' });
  queue.hide(501);
  tick();
  await settle();
  assert.deepEqual(log, ['hide 501', 'send 501']);
});

test('화면을 떠나면(flush) 기다리던 지우기를 바로 보내고, 그 뒤 실패도 알린다', async () => {
  const { log, queue, settle, timers } = setup({ 501: 'fail' });
  queue.hide(501);
  queue.flush();
  assert.equal(timers.size, 0);
  await settle();
  assert.deepEqual(log, ['hide 501', 'send 501', 'show 501', 'toast failed']);
});

test('도우미를 끄면(cancelAll) 기다리던 지우기를 보내지 않는다', () => {
  const { log, queue, tick, timers } = setup();
  queue.hide(501);
  queue.hide(502);
  queue.cancelAll();
  tick();
  assert.equal(timers.size, 0);
  assert.equal(queue.pending(), 0);
  assert.deepEqual(log, ['hide 501', 'hide 502', 'show 501', 'show 502']);
});
