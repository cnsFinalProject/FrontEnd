import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';

import { normalizeSha256, sha256Hex, sha256HexAsync } from './sha256.ts';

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

test('crypto.subtle(웹)이 있으면 그것으로, 없으면(앱) 넘겨받은 기기 계산으로 같은 값', async () => {
  const bytes = new Uint8Array(randomBytes(300_000));
  assert.equal(await sha256HexAsync(bytes), nodeHash(bytes));
  // 다른 배열의 한 부분(byteOffset 이 0 이 아님)도 그 부분만 계산한다
  const part = new Uint8Array(bytes.buffer, 7, 1000);
  assert.equal(sha256Hex(part), nodeHash(part));
  assert.equal(await sha256HexAsync(part), nodeHash(part));

  const subtle = Object.getOwnPropertyDescriptor(globalThis.crypto, 'subtle');
  Object.defineProperty(globalThis.crypto, 'subtle', { value: undefined, configurable: true });
  try {
    let called = 0;
    const device = async (data: Uint8Array) => {
      called += 1;
      const out = createHash('sha256').update(data).digest();
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    };
    assert.equal(await sha256HexAsync(bytes, device), nodeHash(bytes));
    assert.equal(called, 1);
    // 기기 계산도 없으면 지문을 지어내지 않고 실패한다
    await assert.rejects(sha256HexAsync(bytes), /SHA256_UNAVAILABLE/);
  } finally {
    if (subtle) Object.defineProperty(globalThis.crypto, 'subtle', subtle);
    else delete (globalThis.crypto as { subtle?: unknown }).subtle;
  }
  assert.equal(typeof globalThis.crypto.subtle.digest, 'function');
});

test('서버 지문 맞추기: 대문자와 앞뒤 빈칸은 받고, 64자 16진수가 아니면 null', () => {
  const hash = sha256Hex(ascii('x'));
  assert.equal(normalizeSha256(hash), hash);
  assert.equal(normalizeSha256(` ${hash.toUpperCase()} `), hash);
  assert.equal(normalizeSha256('a'.repeat(63)), null);
  assert.equal(normalizeSha256(`sha256:${hash}`), null);
  assert.equal(normalizeSha256(null), null);
});
