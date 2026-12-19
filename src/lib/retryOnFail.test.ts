import assert from 'node:assert/strict';
import { test } from 'node:test';

import { retryOnFail } from './retryOnFail.ts';

test('성공하면 다시 부르지 않고 같은 결과를 쓴다', async () => {
  let calls = 0;
  const load = retryOnFail(async () => {
    calls += 1;
    return 'sdk';
  });
  assert.equal(await load(), 'sdk');
  assert.equal(await load(), 'sdk');
  assert.equal(calls, 1);
});

test('첫 읽기가 실패하면 다음 부름에서 다시 읽는다(연결이 돌아온 뒤 창 열기)', async () => {
  let calls = 0;
  const load = retryOnFail(async () => {
    calls += 1;
    if (calls === 1) throw new Error('offline');
    return 'sdk';
  });
  await assert.rejects(load(), /offline/);
  assert.equal(await load(), 'sdk');
  assert.equal(calls, 2);
});

test('읽는 중에 두 번 부르면 한 번만 읽는다', async () => {
  let calls = 0;
  const load = retryOnFail(async () => {
    calls += 1;
    return 'sdk';
  });
  const [a, b] = await Promise.all([load(), load()]);
  assert.equal(a, 'sdk');
  assert.equal(b, 'sdk');
  assert.equal(calls, 1);
});
