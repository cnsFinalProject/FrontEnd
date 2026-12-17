import assert from 'node:assert/strict';
import { test } from 'node:test';

import { connectedTimeOf } from './connectedTime.ts';

const joinedAt = '2026-12-17T09:38:00Z';
const connectedAt = '2026-12-17T09:40:00Z';

test('연결 시각은 connectedAt 하나로: 협상 중이면 connectedAt (F2a s5, F2d s4)', () => {
  assert.equal(connectedTimeOf({ connectedAt, joinedAt }), connectedAt);
});

test('협상 전(connectedAt null)에는 joinedAt (F2a s3, F2d s3)', () => {
  assert.equal(connectedTimeOf({ connectedAt: null, joinedAt }), joinedAt);
});

test('상세를 읽기 전에는 찍기 응답의 joinedAt, 아무것도 없으면 null', () => {
  assert.equal(connectedTimeOf(undefined, joinedAt), joinedAt);
  assert.equal(connectedTimeOf({ connectedAt: null, joinedAt: null }, joinedAt), joinedAt);
  assert.equal(connectedTimeOf(undefined), null);
  // 상세 값이 찍기 응답보다 먼저
  assert.equal(connectedTimeOf({ connectedAt, joinedAt }, '2026-12-17T09:30:00Z'), connectedAt);
});
