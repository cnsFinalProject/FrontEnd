import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSigned, PAD_VIEW_WIDTH, strokeLength, strokePath, toViewPoint } from './signatureStrokes.ts';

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

test('손가락 자리를 선 좌표(폭 320)로: 칸 폭에 비례, 칸 밖은 끝으로', () => {
  assert.deepEqual(toViewPoint({ x: 195, y: 50 }, 390, 112), { x: 160, y: 50 });
  assert.deepEqual(toViewPoint({ x: 130, y: 50 }, 260, 112), { x: 160, y: 50 });
  assert.deepEqual(toViewPoint({ x: 500, y: 200 }, 260, 112), { x: PAD_VIEW_WIDTH, y: 112 });
  assert.deepEqual(toViewPoint({ x: -5, y: -5 }, 260, 112), { x: 0, y: 0 });
  // 아직 칸 폭을 재지 않았으면 그대로(선 좌표 폭 안으로만)
  assert.deepEqual(toViewPoint({ x: 100, y: 50 }, 0, 112), { x: 100, y: 50 });
  assert.deepEqual(toViewPoint({ x: 400, y: 50 }, 0, 112), { x: PAD_VIEW_WIDTH, y: 50 });
});
