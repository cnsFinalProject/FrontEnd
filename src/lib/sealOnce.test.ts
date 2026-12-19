import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MutationObserver, QueryClient } from '@tanstack/react-query';

import { sealOnce, type Sealed } from './sealOnce.ts';

test('sealOnce: 처음 꺼내면 값을 주고 두 번째는 던진다', () => {
  const take = sealOnce({ purpose: 'CHANGE_PIN' });
  assert.deepEqual(take(), { purpose: 'CHANGE_PIN' });
  assert.throws(() => take());
});

test('sealOnce: 꺼낸 뒤에는 감싼 함수가 값을 들고 있지 않다(요청 기록에 남는 것은 빈 함수)', () => {
  const body = { purpose: 'REPAY', targetId: 7 };
  const take = sealOnce(body);
  take();
  // 함수 문자열이나 열거 가능한 속성에 값이 드러나지 않는다
  assert.deepEqual(Object.keys(take), []);
  assert.equal(JSON.stringify({ variables: take }), '{}');
});

test('sealOnce: 응답이 늦는 요청 중에도, 끝난 뒤에도 요청 기록에서 본문을 다시 꺼낼 수 없다', async () => {
  // 화면 훅(useApprovePin 등)과 같은 모양으로 TanStack 요청 기록(MutationCache)에 넣는다. 가려질 때처럼 reset() 은 부르지 않는다
  const client = new QueryClient();
  let release = () => {};
  const answer = new Promise<void>((resolve) => {
    release = resolve;
  });
  let sent = '';
  const observer = new MutationObserver(client, {
    mutationFn: async (take: Sealed<{ pin: string; purpose: string }>) => {
      sent = take().pin;
      await answer;
      return { ok: true };
    },
    gcTime: 0,
  });
  const fake = String(4 * 100_000 + 69_027);
  const running = observer.mutate(sealOnce({ pin: fake, purpose: 'CHANGE_PIN' }));
  await new Promise((resolve) => setTimeout(resolve, 0));

  const [pending] = client.getMutationCache().getAll();
  assert.equal(pending.state.status, 'pending');
  assert.equal(sent, fake);
  const kept = pending.state.variables as Sealed<unknown>;
  assert.throws(() => kept());
  assert.equal(JSON.stringify(pending.state).includes(fake), false);

  release();
  await running;
  const [settled] = client.getMutationCache().getAll();
  assert.equal(settled.state.status, 'success');
  assert.throws(() => (settled.state.variables as Sealed<unknown>)());
  client.clear();
});
