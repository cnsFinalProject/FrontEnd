import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isTabDetailOpen } from './tabBarVisibility.ts';

test('탭 첫 화면이면 하단 탭을 보이고, 탭 안 세부 화면이면 숨긴다', () => {
  assert.equal(isTabDetailOpen(['(tabs)', 'home']), false);
  assert.equal(isTabDetailOpen(['(tabs)', 'me']), false);
  assert.equal(isTabDetailOpen(['(tabs)', 'me', 'index']), false);
  assert.equal(isTabDetailOpen(['(tabs)', 'me', 'account']), true);
  assert.equal(isTabDetailOpen(['(tabs)', 'me', 'kakao']), true);
  assert.equal(isTabDetailOpen(['(tabs)', 'me', 'closed']), true);
  // 탭 밖 주소는 이 판이 그려지지 않으므로 판단하지 않는다
  assert.equal(isTabDetailOpen(['connect', 'qr', 'x']), false);
});
