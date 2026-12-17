// 계좌 값은 모두 지어낸 값이다(피그마 예시와 같은 가린 번호)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountChipLabel } from './accountChipLabel.ts';

test('내 주계좌', () => {
  assert.equal(accountChipLabel({ owner: 'me' }), '내 주계좌');
  assert.equal(accountChipLabel({ owner: 'me', account: null }), '내 주계좌');
});

test('내 계좌는 은행과 서버가 가린 번호를 그대로 붙인다', () => {
  assert.equal(
    accountChipLabel({ owner: 'me', account: { bankName: '모의은행', maskedNumber: '110-***-482910' } }),
    '내 주계좌 모의은행 110-***-482910',
  );
});

test('빈 값이 와도 띄어쓰기가 겹치지 않는다', () => {
  assert.equal(accountChipLabel({ owner: 'me', account: { bankName: ' ', maskedNumber: '110-***-482910' } }), '내 주계좌 110-***-482910');
});

test('상대는 이름만, 번호 없이', () => {
  assert.equal(accountChipLabel({ owner: 'peer', peerName: '하린' }), '하린님 주계좌');
});
