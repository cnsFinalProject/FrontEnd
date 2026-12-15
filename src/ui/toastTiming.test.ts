import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toastDuration } from './toastTiming.ts';

test('토스트 시간', () => {
  assert.equal(toastDuration(), 2000);
  assert.equal(toastDuration({ hasAction: true }), 4000);
});
