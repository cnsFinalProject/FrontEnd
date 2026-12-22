import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSigned, strokeLength, strokePath } from './signatureStrokes.ts';

test('선 하나를 SVG 경로로, 소수 첫째 자리까지', () => {
  assert.equal(strokePath([]), '');
  assert.equal(strokePath([{ x: 1.234, y: 2 }, { x: 10, y: 20.56 }]), 'M1.2 2 L10 20.6');
  // 톡 찍은 점도 보이게
  assert.equal(strokePath([{ x: 5, y: 5 }]), 'M5 5 L5.1 5.1');
});

test('서명으로 보는 길이: 점만 찍으면 아님', () => {
  assert.equal(isSigned([]), false);
  assert.equal(isSigned([[{ x: 0, y: 0 }], [{ x: 3, y: 3 }]]), false);
  assert.equal(strokeLength([[{ x: 0, y: 0 }, { x: 3, y: 4 }]]), 5);
  assert.equal(isSigned([[{ x: 0, y: 0 }, { x: 30, y: 0 }]]), true);
});
