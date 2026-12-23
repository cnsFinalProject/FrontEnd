import assert from 'node:assert/strict';
import { test } from 'node:test';

import { base64ToBytes, buildMultipart, isPng, makeBoundary } from './multipart.ts';

const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

test('multipart 본문: 글 칸과 파일 칸을 경계로 나누고 끝 경계를 붙인다', () => {
  const png = new Uint8Array([...PNG_HEAD, 1, 2, 3]);
  const { data, contentType } = buildMultipart(
    [
      { name: 'version', value: '1' },
      { name: 'signImage', fileName: 'sign.png', contentType: 'image/png', data: png },
    ],
    'B',
  );
  assert.equal(contentType, 'multipart/form-data; boundary=B');
  const text = Buffer.from(data).toString('latin1');
  assert.ok(text.startsWith('--B\r\nContent-Disposition: form-data; name="version"\r\n\r\n1\r\n'));
  assert.ok(text.includes('--B\r\nContent-Disposition: form-data; name="signImage"; filename="sign.png"\r\nContent-Type: image/png\r\n\r\n'));
  assert.ok(text.endsWith('\r\n--B--\r\n'));
  // 파일 바이트는 바꾸지 않고 그대로 싣는다
  const at = Buffer.from(data).indexOf(Buffer.from(png));
  assert.ok(at > 0);
});

test('multipart 본문: 한글 글 칸(JSON)은 UTF-8 로', () => {
  const { data } = buildMultipart([{ name: 'consents', value: '{"readAll":true}' }], 'B');
  assert.ok(Buffer.from(data).toString('utf8').includes('{"readAll":true}'));
});

test('multipart 이름에 따옴표나 줄바꿈이 있으면 만들지 않는다', () => {
  assert.throws(() => buildMultipart([{ name: 'a"b', value: 'x' }], 'B'));
  assert.throws(() => buildMultipart([{ name: 'f', fileName: 'a\r\nb.png', contentType: 'image/png', data: new Uint8Array() }], 'B'));
});

test('경계 글은 매번 다르고 영문 숫자만', () => {
  const a = makeBoundary();
  const b = makeBoundary();
  assert.notEqual(a, b);
  assert.match(a, /^----baroborrow[0-9a-z]{24}$/);
});

test('base64 풀기: node Buffer 와 같고, data: 머리와 빈칸을 뺀다', () => {
  for (const size of [1, 2, 3, 4, 5, 255, 1000]) {
    const bytes = Buffer.from(Array.from({ length: size }, (_, i) => (i * 37) % 256));
    const text = bytes.toString('base64');
    assert.deepEqual(Buffer.from(base64ToBytes(text) as Uint8Array), bytes);
    assert.deepEqual(Buffer.from(base64ToBytes(`data:image/png;base64,${text.slice(0, 4)}\n${text.slice(4)}`) as Uint8Array), bytes);
  }
});

test('base64 풀기: 모양이 틀리면 null', () => {
  assert.equal(base64ToBytes(''), null);
  assert.equal(base64ToBytes('abc'), null);
  assert.equal(base64ToBytes('ab*d'), null);
});

test('PNG 머리 확인', () => {
  assert.equal(isPng(new Uint8Array([...PNG_HEAD, 0])), true);
  assert.equal(isPng(new Uint8Array([...PNG_HEAD])), false);
  assert.equal(isPng(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0])), false);
});
