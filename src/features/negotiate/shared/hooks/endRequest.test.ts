// 협상 끝내기(API-CTR-19) 요청값: 명세 v0.6.39 의 REJECTED, PEER_DENIED, QUIT 를 그대로 보내는지 검사한다.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { endNegotiationBody } from './negotiateFlowRules.ts';

test('협상 끝내기 요청: 거절은 REJECTED 와 version, 모르는 사람과 서명 전 그만두기는 이유만', () => {
  assert.deepEqual(endNegotiationBody('REJECTED', 3), { reason: 'REJECTED', version: 3 });
  assert.deepEqual(endNegotiationBody('PEER_DENIED', 3), { reason: 'PEER_DENIED' });
  assert.deepEqual(endNegotiationBody('QUIT', 3), { reason: 'QUIT' });
});

test('협상 화면의 「거절하고 끝내기」는 REJECTED, 「모르는 사람이에요」는 PEER_DENIED 로 보낸다', () => {
  // 훅은 React Native 를 불러와 node 로 돌릴 수 없어 소스를 읽어 본다
  const source = readFileSync(new URL('./useNegotiateFlow.ts', import.meta.url), 'utf8');
  assert.match(source, /body: endNegotiationBody\(reason, detail\.version\)/);
  assert.match(source, /reject: \(onDone\?: \(\) => void\) => endBy\('REJECTED', onDone\)/);
  assert.match(source, /denyPeer: \(onDone\?: \(\) => void\) => endBy\('PEER_DENIED', onDone\)/);
});
