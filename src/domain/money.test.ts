import assert from 'node:assert/strict';
import { test } from 'node:test';

import { moneyParts, moneyText, moneyTight, withComma } from './money.ts';

test('만 원 단위: 숫자와 단위를 나눠 준다(홈 돈 타일 「39」 + 「만 원」)', () => {
  assert.deepEqual(moneyParts(390_000), { num: '39', unit: '만 원' });
  assert.equal(moneyText(90_000), '9만 원');
  assert.equal(moneyText(12_000_000), '1,200만 원');
});

test('천 원 단위는 「2만 8천 원」, 그 밖은 쉼표와 원', () => {
  assert.equal(moneyText(28_000), '2만 8천 원');
  assert.equal(moneyText(8_000), '8천 원');
  assert.equal(moneyText(28_500), '28,500원');
  assert.equal(moneyText(0), '0원');
});

test('쉼표: 세 자리마다, 음수와 소수는 버림', () => {
  assert.equal(withComma(1234567), '1,234,567');
  assert.equal(withComma(999), '999');
  assert.equal(moneyText(-5), '0원');
});

test('붙여 쓴 금액: 「13만원」, 「2만 8천원」, 쉼표 금액은 그대로', () => {
  assert.equal(moneyTight(130_000), '13만원');
  assert.equal(moneyTight(28_000), '2만 8천원');
  assert.equal(moneyTight(3_000), '3천원');
  assert.equal(moneyTight(28_500), '28,500원');
  assert.equal(moneyTight(0), '0원');
});
