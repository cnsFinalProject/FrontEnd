// 세션을 어디에 저장할지와 앱 시작 때 연결, 주인 탁유진
// - 휴대폰(iOS, Android): expo-secure-store. 이 기기에서만 읽히게(WHEN_UNLOCKED_THIS_DEVICE_ONLY) 해서 백업으로 다른 기기에 옮겨 가지 않는다
// - 웹 미리 보기(npm run web): expo-secure-store 가 웹을 지원하지 않는다. 기기 번호만 localStorage 에 두고(비밀값 아님),
//   토큰은 메모리에만 둔다. 그래서 웹에서는 새로고침하면 로그아웃된다(웹은 개발 확인용이라 토큰을 브라우저에 남기지 않는다)
// installSession 은 app/_layout.tsx 가 앱 시작 때 한 번 부른다.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { refreshTokens } from '@/api/auth';
import { setAuthSource, setDeviceIdProvider } from '@/api/client';
import { configureSessionStorage, getDeviceId, type SessionStorage } from '@/lib/session';
import { createAuthSource } from '@/lib/tokenRefresh';
import { createWebStorage } from '@/lib/webSessionStorage';

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const nativeStorage: SessionStorage = {
  get: (key) => SecureStore.getItemAsync(key, secureOptions),
  set: (key, value) => SecureStore.setItemAsync(key, value, secureOptions),
  remove: (key) => SecureStore.deleteItemAsync(key, secureOptions),
};

let installed = false;

/** 저장소를 고르고, API 호출 층(client.ts)에 로그인 정보(토큰, 재발급)와 기기 번호를 넘기는 곳을 등록한다. 여러 번 불러도 한 번만 한다 */
export function installSession(): void {
  if (installed) return;
  configureSessionStorage(Platform.OS === 'web' ? createWebStorage() : nativeStorage);
  setAuthSource(createAuthSource(refreshTokens));
  setDeviceIdProvider(getDeviceId);
  // 다 등록한 뒤에 표시한다. 중간에 실패하면 다음 호출에서 다시 한다
  installed = true;
}
