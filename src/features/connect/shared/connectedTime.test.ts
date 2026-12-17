import assert from 'node:assert/strict';
import { test } from 'node:test';

import { connectedTimeOf } from './connectedTime.ts';

const joinedAt = '2026-12-17T09:38:00Z';
const connectedAt = '2026-12-17T09:40:00Z';

test('연결 시각은 connectedAt 하나: 협상 중이면 connectedAt (F2a s5, F2d s4)', () => {
  const negotiating = { connectedAt, joinedAt };
  assert.equal(connectedTimeOf(negotiating), connectedAt);
});

test('협상 전(connectedAt null)에는 joinedAt 으로 대신하지 않고 null, 줄을 숨김 (F2a s3, F2d s3)', () => {
  const confirming = { connectedAt: null, joinedAt };
  assert.equal(connectedTimeOf(confirming), null);
});

test('상세를 읽기 전에도 null', () => {
  assert.equal(connectedTimeOf(undefined), null);
});
