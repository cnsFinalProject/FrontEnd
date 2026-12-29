// 실시간 소식 본문 읽기와 옛 소식 가리기, 주인 탁유진 (4.1.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isOldNews, readSignal } from './realtime.ts';

test('소식 본문을 읽는다. 모르는 종류와 version 없는 소식도 받는다', () => {
  assert.deepEqual(readSignal('{"type":"OFFER_SENT","contractId":7,"version":3}'), { type: 'OFFER_SENT', contractId: 7, version: 3 });
  assert.deepEqual(readSignal('{"type":"REPAID","contractId":7,"version":null}'), { type: 'REPAID', contractId: 7, version: null });
  assert.deepEqual(readSignal('{"type":"REPAID","contractId":7}'), { type: 'REPAID', contractId: 7, version: null });
  assert.deepEqual(readSignal('{"type":"SOMETHING_NEW","contractId":7,"version":0,"more":1}'), { type: 'SOMETHING_NEW', contractId: 7, version: 0 });
});

test('깨졌거나 모양이 다르면 null', () => {
  for (const body of ['', '{', 'null', '1', '[]', '{}', '{"type":"SESSION_REPLACED"}', '{"type":1,"contractId":7,"version":1}', '{"type":"A","contractId":"7","version":1}', '{"type":"A","contractId":0,"version":1}', '{"type":"A","contractId":7,"version":"1"}']) {
    assert.equal(readSignal(body), null, body);
  }
});

test('읽어 둔 version 보다 작을 때만 옛 소식이다', () => {
  assert.equal(isOldNews([4], 5), true);
  assert.equal(isOldNews([5], 5), false);
  assert.equal(isOldNews([6], 5), false);
  assert.equal(isOldNews([null], 5), false);
  assert.equal(isOldNews([4, 3], 5), true);
  assert.equal(isOldNews([4, 6], 5), false);
  assert.equal(isOldNews([4, null], 5), false);
  assert.equal(isOldNews([0], undefined), false);
});
