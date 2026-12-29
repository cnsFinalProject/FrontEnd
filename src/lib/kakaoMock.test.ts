// 목업 모드의 카카오(kakao.ts): 창 없이 시험 값을 주고 SDK 를 건드리지 않는다. 주인 탁유진

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fakePackage, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Kakao from './kakao.ts';

test('목업은 키와 네이티브 부품이 있어도 창을 열지 않고 시험 인가 값을 준다', async () => {
  process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = 'test-native-key';
  let touched = 0;
  const touch = () => void (touched += 1);
  fakePackage('react-native', { TurboModuleRegistry: { get: () => (touch(), {}) } });
  fakePackage('@react-native-kakao/core', { initializeKakaoSDK: touch });
  fakePackage('@react-native-kakao/user', { login: touch });
  const { requestKakaoAuth } = real<typeof Kakao>('lib/kakao');
  assert.deepEqual(await requestKakaoAuth(), { authorizationCode: 'mock-kakao-code', redirectUri: 'baroborrow://kakao' });
  assert.equal(touched, 0);
});
