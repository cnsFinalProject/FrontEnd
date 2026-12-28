import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSafeApiBase, isSecureApiBase } from './secureTransport.ts';

const LOCAL_HTTP = ['http://localhost:8080', 'http://127.0.0.1:8080', 'http://[::1]:8080', 'http://10.0.2.2:8080', 'http://192.168.0.12:8080', 'http://172.20.1.5:8080'];

test('실제 판: PIN 은 https 주소로만 보낸다(내 컴퓨터, 같은 공유기 주소라도 http 는 막음)', () => {
  assert.equal(isSecureApiBase('https://api.example.com', false), true);
  assert.equal(isSecureApiBase('https://api.example.com:8443', false), true);
  assert.equal(isSecureApiBase('https://192.168.0.12:8443', false), true);
  for (const base of LOCAL_HTTP) assert.equal(isSecureApiBase(base, false), false, base);
  assert.equal(isSecureApiBase('http://api.example.com', false), false);
});

test('개발 판: https 와 내 컴퓨터, 같은 공유기 안 주소의 http 만 된다', () => {
  assert.equal(isSecureApiBase('https://api.example.com', true), true);
  for (const base of LOCAL_HTTP) assert.equal(isSecureApiBase(base, true), true, base);
  // 실제 서버 주소를 http 로 잘못 넣었거나, 주소가 아님
  assert.equal(isSecureApiBase('http://api.example.com', true), false);
  assert.equal(isSecureApiBase('http://8.8.8.8', true), false);
  assert.equal(isSecureApiBase('http://172.32.0.1', true), false);
  assert.equal(isSecureApiBase('http://localhost.evil.com', true), false);
  assert.equal(isSecureApiBase('ftp://api.example.com', true), false);
  assert.equal(isSecureApiBase('', true), false);
});

test('모든 요청의 문: 실제 판에서는 https 와 이 기기 자신의 http 만, 개발 판은 PIN 의 문과 같다', () => {
  const loopback = LOCAL_HTTP.slice(0, 3);
  assert.equal(isSafeApiBase('https://api.example.com', false), true);
  for (const base of LOCAL_HTTP) {
    assert.equal(isSafeApiBase(base, false), loopback.includes(base), base);
    assert.equal(isSafeApiBase(base, true), true, base);
  }
  for (const base of ['http://api.example.com', 'http://localhost.evil.com', 'http://127.0.0.1.evil.com', 'http://localhost@evil.com', 'ftp://localhost', 'api.example.com', '']) {
    assert.equal(isSafeApiBase(base, false), false, base);
    assert.equal(isSafeApiBase(base, true), false, base);
  }
});
