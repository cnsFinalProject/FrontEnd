import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isMobileBrowser } from './mobileBrowser.ts';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('휴대폰 브라우저(iPhone, Android)는 휴대폰으로 본다', () => {
  assert.equal(isMobileBrowser({ userAgent: IPHONE, maxTouchPoints: 5 }), true);
  assert.equal(isMobileBrowser({ userAgent: ANDROID, maxTouchPoints: 5 }), true);
});

test('PC 브라우저는 휴대폰이 아니다', () => {
  assert.equal(isMobileBrowser({ userAgent: WINDOWS, maxTouchPoints: 0 }), false);
  assert.equal(isMobileBrowser({ userAgent: MAC, maxTouchPoints: 0 }), false);
  // 터치 화면 Windows 노트북도 PC 다
  assert.equal(isMobileBrowser({ userAgent: WINDOWS, maxTouchPoints: 10 }), false);
});

test('iPad 데스크톱 모드(Mac 처럼 보이고 터치 있음)와 userAgentData.mobile 은 휴대폰으로 본다', () => {
  assert.equal(isMobileBrowser({ userAgent: MAC, maxTouchPoints: 5 }), true);
  assert.equal(isMobileBrowser({ userAgent: WINDOWS, maxTouchPoints: 0, uaMobile: true }), true);
});

test('안드로이드 크롬 「PC 버전 사이트」(Linux PC 처럼 보이고 터치 있음)는 휴대폰으로, 터치 없는 Linux PC 는 PC 로 본다', () => {
  assert.equal(isMobileBrowser({ userAgent: LINUX, maxTouchPoints: 5, uaMobile: false }), true);
  assert.equal(isMobileBrowser({ userAgent: LINUX, maxTouchPoints: 0 }), false);
});
