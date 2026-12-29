// 카카오에서 돌아온 주소 가려내기와 앱 설정(app.config.ts)의 카카오 부분, 주인 탁유진. 키는 가짜 값이다

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import appConfig from '../../app.config.ts';
import { screenForSystemPath } from './kakaoReturn.ts';

test('카카오에서 돌아온 주소는 화면으로 열지 않는다. 그 주소로 앱이 켜졌으면 첫 화면', () => {
  for (const url of ['kakao0123abcd://oauth?code=test-code', 'kakao0123abcd://oauth', 'KAKAO0123ABCD://oauth/?error=access_denied']) {
    assert.equal(screenForSystemPath(url, false), null);
    assert.equal(screenForSystemPath(url, true), '/');
  }
});

test('다른 주소는 그대로 둔다', () => {
  for (const url of ['/', 'baroborrow://connect/open/c-1?code=1', 'https://example.com/oauth?code=1', 'kakao0123abcd://kakaolink?a=1', 'kakao0123abcd://oauthx']) {
    assert.equal(screenForSystemPath(url, false), url);
    assert.equal(screenForSystemPath(url, true), url);
  }
});

const { expo } = JSON.parse(readFileSync(new URL('../../app.json', import.meta.url), 'utf8')) as { expo: { plugins: unknown[]; ios: object; android: object } };
const build = () => appConfig({ config: expo } as unknown as Parameters<typeof appConfig>[0]);

test('카카오 키가 없으면 앱 설정은 app.json 그대로, 있으면 카카오 플러그인만 더한다', () => {
  const before = process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY;
  try {
    for (const empty of ['', '  ']) {
      process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = empty;
      assert.deepEqual(build(), expo);
    }
    process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = ' test-native-key ';
    const built = build();
    assert.deepEqual({ ...built, plugins: built.plugins?.slice(0, -1) }, expo);
    assert.deepEqual(built.plugins?.at(-1), [
      '@react-native-kakao/core',
      { nativeAppKey: 'test-native-key', android: { authCodeHandlerActivity: true }, ios: { handleKakaoOpenUrl: true } },
    ]);
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY;
    else process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = before;
  }
});

test('앱 이름표: Android 패키지명과 iOS 번들 ID 가 같다', () => {
  assert.deepEqual([(expo.android as { package: string }).package, (expo.ios as { bundleIdentifier: string }).bundleIdentifier], ['com.baroborrow.app', 'com.baroborrow.app']);
});
