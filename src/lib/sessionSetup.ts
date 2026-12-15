// 세션을 어디에 저장할지와 앱 시작 때 연결, 주인 탁유진
// - 휴대폰(iOS, Android): expo-secure-store. 이 기기에서만 읽히게(WHEN_UNLOCKED_THIS_DEVICE_ONLY) 해서 백업으로 다른 기기에 옮겨 가지 않는다
// - 웹 미리 보기(npm run web): expo-secure-store 가 웹을 지원하지 않는다. 기기 번호만 localStorage 에 두고(비밀값 아님),
//   토큰은 메모리에만 둔다. 그래서 웹에서는 새로고침하면 로그아웃된다(웹은 개발 확인용이라 토큰을 브라우저에 남기지 않는다)
// installSession 은 app/_layout.tsx 가 앱 시작 때 한 번 부른다.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { setDeviceIdProvider, setTokenProvider } from '@/api/client';
import {
  configureSessionStorage,
  createMemoryStorage,
  getAccessToken,
  getDeviceId,
  SESSION_KEYS,
  type SessionKey,
  type SessionStorage,
} from '@/lib/session';

const secureOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const nativeStorage: SessionStorage = {
  get: (key) => SecureStore.getItemAsync(key, secureOptions),
  set: (key, value) => SecureStore.setItemAsync(key, value, secureOptions),
  remove: (key) => SecureStore.deleteItemAsync(key, secureOptions),
};

/** 브라우저가 저장소를 막아 두면(쿠키 차단 등) localStorage 를 읽기만 해도 SecurityError 가 난다. 그때는 없는 것으로 본다 */
function readLocalStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * 웹 미리 보기 저장소. 기기 번호만 localStorage 에 두고 나머지는 메모리.
 * localStorage 를 쓰다 실패하면(막힘, 용량 초과) 메모리로 넘어간다. 웹은 토큰이 원래 메모리뿐이라
 * 새로고침하면 로그아웃되므로, 기기 번호가 새로고침 뒤 바뀌어도 로그인 상태와 어긋나지 않는다.
 */
function createWebStorage(): SessionStorage {
  const memory = createMemoryStorage();
  const local = readLocalStorage();
  if (!local) return memory;
  const inBrowser = (key: SessionKey) => key === SESSION_KEYS.deviceId;
  return {
    get: async (key) => {
      if (!inBrowser(key)) return memory.get(key);
      try {
        return local.getItem(key) ?? (await memory.get(key));
      } catch {
        return memory.get(key);
      }
    },
    set: async (key, value) => {
      if (!inBrowser(key)) return memory.set(key, value);
      try {
        local.setItem(key, value);
      } catch {
        await memory.set(key, value);
      }
    },
    remove: async (key) => {
      await memory.remove(key);
      if (!inBrowser(key)) return;
      try {
        local.removeItem(key);
      } catch {
        // 막힌 저장소에는 지울 것도 없다
      }
    },
  };
}

let installed = false;

/** 저장소를 고르고, API 호출 층(client.ts)에 토큰과 기기 번호를 넘기는 곳을 등록한다. 여러 번 불러도 한 번만 한다 */
export function installSession(): void {
  if (installed) return;
  configureSessionStorage(Platform.OS === 'web' ? createWebStorage() : nativeStorage);
  setTokenProvider(getAccessToken);
  setDeviceIdProvider(getDeviceId);
  // 다 등록한 뒤에 표시한다. 중간에 실패하면 다음 호출에서 다시 한다
  installed = true;
}
