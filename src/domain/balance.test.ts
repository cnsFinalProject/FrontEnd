import assert from 'node:assert/strict';
import { test } from 'node:test';

import { balanceGap } from './schedule.ts';

test('합계와 원금 차이', () => {
  assert.equal(balanceGap([{ amount: 72_000 }, { amount: 28_000 }], 100_000), 0);
  assert.equal(balanceGap([{ amount: 72_000 }, { amount: 18_000 }], 100_000), -10_000);
  assert.equal(balanceGap([{ amount: 72_000 }, { amount: 38_000 }], 100_000), 10_000);
  assert.equal(balanceGap([], 0), 0);
});
