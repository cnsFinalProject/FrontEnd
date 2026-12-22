// 포트원 React Native SDK 와 웹뷰 로그 끄기(quietPortOneLogs.ts) 시험, 주인 탁유진
// 진짜 console 대신 기록만 하는 가짜를 넘긴다. 로그 값은 모두 가짜다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPortOneLog, isWebViewUrlLog, PORTONE_LOG_PREFIX, quietPortOneLogs, quietWebViewUrlLogs } from './quietPortOneLogs.ts';

function fakeConsole() {
  const seen: { level: 'debug' | 'warn'; args: unknown[] }[] = [];
  const target = {
    debug: (...args: unknown[]) => {
      seen.push({ level: 'debug', args });
    },
    warn: (...args: unknown[]) => {
      seen.push({ level: 'warn', args });
    },
  };
  return { target, seen };
}

test('SDK 앞머리로 시작하는 debug, warn 만 버리고 다른 로그는 그대로 둔다', () => {
  const { target, seen } = fakeConsole();
  const release = quietPortOneLogs(target);

  // SDK 0.8.2 trace 와 openURL 실패 모양
  target.debug(PORTONE_LOG_PREFIX, 'request', { request: { identityVerificationId: 'iv-test-1', storeId: 'store-test' } });
  target.warn(`${PORTONE_LOG_PREFIX} 외부 앱을 열지 못했습니다.`, 'fake-app://open', new Error('fake'));
  target.debug('다른 로그', PORTONE_LOG_PREFIX);
  target.warn({ note: 'object first' });
  target.warn();

  assert.deepEqual(
    seen.map((entry) => entry.level),
    ['debug', 'warn', 'warn'],
  );
  assert.equal(JSON.stringify(seen).includes('iv-test-1'), false);
  assert.deepEqual(seen[0].args, ['다른 로그', PORTONE_LOG_PREFIX]);
  release();
});

test('끄면 원래 함수로 돌아가고, 여러 번 켜도 한 번만 감싼다', () => {
  const { target, seen } = fakeConsole();
  const originalDebug = target.debug;
  const originalWarn = target.warn;

  const releaseA = quietPortOneLogs(target);
  const wrappedDebug = target.debug;
  const releaseB = quietPortOneLogs(target);
  assert.equal(target.debug, wrappedDebug);

  releaseA();
  // 아직 하나가 켜 두고 있다
  target.debug(PORTONE_LOG_PREFIX, 'still quiet');
  assert.equal(seen.length, 0);
  releaseA();

  releaseB();
  assert.equal(target.debug, originalDebug);
  assert.equal(target.warn, originalWarn);
  target.debug(PORTONE_LOG_PREFIX, 'back');
  assert.equal(seen.length, 1);
});

test('그사이 다른 코드가 다시 감쌌으면 덮어쓰지 않고 거름만 멈춘다', () => {
  const { target, seen } = fakeConsole();
  const release = quietPortOneLogs(target);
  const ours = target.debug;
  const theirs = (...args: unknown[]) => ours(...args);
  target.debug = theirs;

  release();
  assert.equal(target.debug, theirs);
  target.debug(PORTONE_LOG_PREFIX, 'passes now');
  assert.equal(seen.length, 1);
});

test('isPortOneLog 는 첫 값이 앞머리로 시작하는 글일 때만 참', () => {
  assert.equal(isPortOneLog([PORTONE_LOG_PREFIX]), true);
  assert.equal(isPortOneLog([`${PORTONE_LOG_PREFIX} 글`]), true);
  assert.equal(isPortOneLog(['[@portone/browser-sdk]']), false);
  assert.equal(isPortOneLog([]), false);
  assert.equal(isPortOneLog([42, PORTONE_LOG_PREFIX]), false);
});

test('웹뷰 거름은 react-native-webview 가 주소를 담아 남기는 경고만 버린다', () => {
  const { target, seen } = fakeConsole();
  const release = quietWebViewUrlLogs(target);
  // react-native-webview 14.0.1 src/WebViewShared.tsx 의 세 경고 모양(값은 가짜)
  target.warn('Encountered an error loading page', { url: 'portone://blank?identityVerificationId=iv-test-1', code: -1 });
  target.warn("Can't open url: fake-app://open?identityVerificationId=iv-test-1");
  target.warn('Error opening URL: ', new Error('iv-test-1'));
  target.warn('WebView: `source.headers` is not supported when using POST.');
  // 웹뷰 거름만 켜면 SDK 로그는 그대로
  target.debug(PORTONE_LOG_PREFIX, 'request');
  assert.equal(seen.length, 2);
  assert.equal(JSON.stringify(seen.map((entry) => entry.args.map(String))).includes('iv-test-1'), false);
  release();
  target.warn('Encountered an error loading page', {});
  assert.equal(seen.length, 3);
});

test('두 거름을 같이 켜고 하나를 끄면 다른 하나는 남는다', () => {
  const { target, seen } = fakeConsole();
  const originalWarn = target.warn;
  const releaseSdk = quietPortOneLogs(target);
  const releaseWeb = quietWebViewUrlLogs(target);
  releaseWeb();
  target.warn('Encountered an error loading page', {});
  target.warn(PORTONE_LOG_PREFIX, 'still quiet');
  assert.equal(seen.length, 1);
  releaseSdk();
  assert.equal(target.warn, originalWarn);
});

test('isWebViewUrlLog 는 첫 값이 웹뷰 경고 앞 글로 시작할 때만 참', () => {
  assert.equal(isWebViewUrlLog(['Encountered an error loading page', {}]), true);
  assert.equal(isWebViewUrlLog(["Can't open url: x"]), true);
  assert.equal(isWebViewUrlLog(['Error opening URL: ', {}]), true);
  assert.equal(isWebViewUrlLog(['다른 경고', 'Encountered an error loading page']), false);
  assert.equal(isWebViewUrlLog([{ message: 'Encountered an error loading page' }]), false);
});
