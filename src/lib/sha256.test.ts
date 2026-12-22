import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';

import { isSha256Hex, sha256Hex } from './sha256.ts';

const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));
const nodeHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

test('알려진 값(FIPS 180-4 예시)', () => {
  assert.equal(sha256Hex(new Uint8Array()), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex(ascii('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    sha256Hex(ascii('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')),
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
  );
});

test('블록 경계(55, 56, 63, 64, 65바이트)와 큰 파일이 node:crypto 와 같다', () => {
  for (const length of [1, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 300_000]) {
    const bytes = new Uint8Array(randomBytes(length));
    assert.equal(sha256Hex(bytes), nodeHash(bytes), String(length));
  }
});

test('한 바이트만 바뀌어도 지문이 다르다', () => {
  const bytes = new Uint8Array(randomBytes(2048));
  const changed = bytes.slice();
  changed[1024] ^= 1;
  assert.notEqual(sha256Hex(bytes), sha256Hex(changed));
});

test('지문 모양 검사: 소문자 16진수 64자만', () => {
  assert.equal(isSha256Hex(sha256Hex(ascii('x'))), true);
  assert.equal(isSha256Hex('A'.repeat(64)), false);
  assert.equal(isSha256Hex('a'.repeat(63)), false);
  assert.equal(isSha256Hex(null), false);
});
