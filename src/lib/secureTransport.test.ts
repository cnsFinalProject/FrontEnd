import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSecureApiBase } from './secureTransport.ts';

test('PIN 을 보낼 주소: https 는 되고, http 는 내 컴퓨터와 같은 공유기 안 개발 주소만', () => {
  assert.equal(isSecureApiBase('https://api.example.com'), true);
  assert.equal(isSecureApiBase('https://api.example.com:8443'), true);
  assert.equal(isSecureApiBase('http://localhost:8080'), true);
  assert.equal(isSecureApiBase('http://127.0.0.1:8080'), true);
  assert.equal(isSecureApiBase('http://10.0.2.2:8080'), true);
  assert.equal(isSecureApiBase('http://192.168.0.12:8080'), true);
  assert.equal(isSecureApiBase('http://172.20.1.5:8080'), true);
  // 실제 서버 주소를 http 로 잘못 넣었거나, 주소가 아님
  assert.equal(isSecureApiBase('http://api.example.com'), false);
  assert.equal(isSecureApiBase('http://8.8.8.8'), false);
  assert.equal(isSecureApiBase('http://172.32.0.1'), false);
  assert.equal(isSecureApiBase('http://localhost.evil.com'), false);
  assert.equal(isSecureApiBase('ftp://api.example.com'), false);
  assert.equal(isSecureApiBase(''), false);
});
