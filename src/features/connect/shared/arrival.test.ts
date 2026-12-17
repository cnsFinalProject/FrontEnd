import assert from 'node:assert/strict';
import { test } from 'node:test';

import { advanceSection, ARRIVAL_MS, arrivalDue, emptyView, followArrival, type SectionView } from './arrival.ts';

type S = 'a' | 'b' | 'c';
type View = SectionView<S, 'came'>;
// a → b, a → c, b → c 만 띠
const between = (shown: S, next: S) => (shown < next ? ('came' as const) : null);

test('도착 띠 공통 규칙: 처음은 바로, 띠는 between 이 줄 때만, 넘기면 마지막 서버 구역', () => {
  const start = followArrival<S, 'came'>(emptyView(), 'b', 0, between);
  assert.deepEqual(start, { shown: 'b', arrival: null, seen: 'b' });

  const came = followArrival(start, 'c', 1_000, between);
  assert.deepEqual(came, { shown: 'b', arrival: { kind: 'came', at: 1_000 }, seen: 'c' });
  assert.equal(arrivalDue(came, 1_000 + ARRIVAL_MS - 1), false);
  assert.equal(arrivalDue(came, 1_000 + ARRIVAL_MS), true);
  assert.deepEqual(advanceSection(came), { shown: 'c', arrival: null, seen: 'c' });

  // 뒤로 가는 이동은 바로
  const back: View = followArrival({ shown: 'c', arrival: null, seen: 'c' }, 'a', 2_000, between);
  assert.deepEqual(back, { shown: 'a', arrival: null, seen: 'a' });
  assert.equal(arrivalDue(back, 99_000), false);
});
