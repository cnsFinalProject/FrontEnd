import assert from 'node:assert/strict';
import { test } from 'node:test';

import { koreanWon } from './koreanWon.ts';

test('만 원 단위 금액을 한글로 읽는다 (피그마 F3a s1 「삼십만 원」)', () => {
  assert.equal(koreanWon(300_000), '삼십만 원');
  assert.equal(koreanWon(10_000), '만 원');
  assert.equal(koreanWon(1_250_000), '백이십오만 원');
  assert.equal(koreanWon(10_000_000), '천만 원');
});

test('만 아래 자리는 띄어 읽고, 빈 자리는 건너뛴다', () => {
  assert.equal(koreanWon(15_000), '만 오천 원');
  assert.equal(koreanWon(1_203_050), '백이십만 삼천오십 원');
  assert.equal(koreanWon(999), '구백구십구 원');
});

test('0, 음수, 소수는 빈 글', () => {
  assert.equal(koreanWon(0), '');
  assert.equal(koreanWon(-5), '');
  assert.equal(koreanWon(1.5), '');
});
