import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { colors, fonts, gradients, shadow, typography } from './theme.ts';

const HEX = /^#[0-9A-F]{6}$/;
const RGBA = /^rgba\(\d{1,3},\d{1,3},\d{1,3},(0|1|0?\.\d+)\)$/;

test('색은 모두 #RRGGBB(대문자) 또는 rgba(r,g,b,a)', () => {
  for (const [name, value] of Object.entries(colors)) {
    assert.ok(HEX.test(value) || RGBA.test(value), `${name}: ${value}`);
  }
  for (const [name, pair] of Object.entries(gradients)) {
    assert.equal(pair.length, 2, name);
    for (const value of pair) assert.ok(HEX.test(value), `${name}: ${value}`);
  }
});

test('글자 단계의 fontFamily 는 fonts 에 있고, app/_layout.tsx 의 useFonts 가 불러온다', () => {
  const loaded = new Set<string>(Object.values(fonts));
  const layout = readFileSync(new URL('../../app/_layout.tsx', import.meta.url), 'utf8');
  for (const family of loaded) assert.ok(layout.includes(`    ${family},`), `useFonts 에 ${family} 없음`);
  for (const [name, token] of Object.entries(typography)) {
    assert.ok(loaded.has(token.fontFamily), `${name}: ${token.fontFamily}`);
  }
});

test('그림자 문자열은 RN 이 읽을 수 있게 0 이 아닌 길이에 px 가 붙어 있다', () => {
  for (const [name, value] of Object.entries(shadow)) {
    for (const part of value.split(/,(?![^(]*\))/)) {
      const lengths = part.trim().replace(/rgba\([^)]*\)|#[0-9A-F]{6}|inset/g, '').trim().split(/\s+/);
      assert.ok(lengths.length >= 2 && lengths.length <= 4, `${name}: ${part}`);
      for (const length of lengths) assert.ok(length === '0' || /^-?\d*\.?\d+px$/.test(length), `${name}: ${length}`);
    }
  }
});
