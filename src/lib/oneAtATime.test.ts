import assert from 'node:assert/strict';
import { test } from 'node:test';

import { oneAtATime } from './oneAtATime.ts';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('앞 호출이 끝나기 전의 새 호출은 시작하지 않고 막힌다', async () => {
  const first = deferred<string>();
  const calls: string[] = [];
  const job = oneAtATime(
    async (name: string) => {
      calls.push(name);
      return first.promise;
    },
    () => new Error('busy'),
  );
  const a = job.run('A');
  assert.equal(job.isRunning(), true);
  await assert.rejects(job.run('B'), /busy/);
  first.resolve('A 끝');
  assert.equal(await a, 'A 끝');
  assert.deepEqual(calls, ['A']);
  assert.equal(job.isRunning(), false);
});

test('앞 호출이 실패해도 잠금이 풀려 다시 할 수 있다', async () => {
  let fail = true;
  const job = oneAtATime(
    async () => {
      if (fail) throw new Error('실패');
      return 'ok';
    },
    () => new Error('busy'),
  );
  await assert.rejects(job.run(), /실패/);
  assert.equal(job.isRunning(), false);
  fail = false;
  assert.equal(await job.run(), 'ok');
});
