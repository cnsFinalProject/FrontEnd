import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountChangeNote, accountLine, closedCountText, holderText, kakaoStateText } from './me.ts';

test('F10a 끝난 약속 건수와 카카오 연결 글', () => {
  assert.equal(closedCountText(4), '4건');
  assert.equal(closedCountText(0), '0건');
  assert.equal(closedCountText(undefined), null);
  assert.equal(kakaoStateText(false), '연결 안 됨');
  assert.equal(kakaoStateText(true), '연결됨');
});

test('F10b 안내 한 줄: 약속이 있으면 건수, 없거나 모르면 건수 없이', () => {
  assert.equal(accountChangeNote(3), '약속 3건은 그대로, 다음 돈부터 새 계좌로 오가요');
  assert.equal(accountChangeNote(0), '다음 돈부터 새 계좌로 오가요');
  assert.equal(accountChangeNote(undefined), '다음 돈부터 새 계좌로 오가요');
});

test('계좌 한 줄과 명의는 서버가 가린 번호 그대로', () => {
  const account = { accountRef: 'a', bankCode: '088', bankName: '모의은행', productName: '모의은행 입출금', maskedNumber: '110-***-***482' };
  assert.equal(accountLine(account), '모의은행 110-***-***482');
  assert.equal(holderText('박도윤'), '박도윤 명의');
});
