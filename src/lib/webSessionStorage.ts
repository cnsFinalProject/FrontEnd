// 웹 미리 보기(npm run web)의 세션 저장소, 주인 탁유진
// 기기 번호만 localStorage 에 두고(비밀값 아님) 토큰은 메모리에만 둔다. 고르는 곳은 sessionSetup.ts.
// React Native 를 불러오지 않는 순수 파일이라 옆의 webSessionStorage.test.ts 로 검사한다(브라우저가 저장소를 막은 경우 포함).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { createMemoryStorage, SESSION_KEYS, type SessionKey, type SessionStorage } from './session.ts';

/** 브라우저의 localStorage 를 읽는다. 테스트는 막힌 브라우저 흉내를 넘긴다 */
export type ReadLocalStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null | undefined;

const readBrowserStorage: ReadLocalStorage = () => globalThis.localStorage;

/** 브라우저가 저장소를 막아 두면(쿠키 차단, 샌드박스 iframe 등) localStorage 를 읽기만 해도 SecurityError 가 난다. 그때는 없는 것으로 본다 */
function openLocalStorage(read: ReadLocalStorage) {
  try {
    return read() ?? null;
  } catch {
    return null;
  }
}

/**
 * 웹 미리 보기 저장소. 기기 번호만 localStorage 에 두고 나머지는 메모리.
 * localStorage 를 쓰다 실패하면(막힘, 용량 초과) 메모리로 넘어간다. 웹은 토큰이 원래 메모리뿐이라
 * 새로고침하면 로그아웃되므로, 기기 번호가 새로고침 뒤 바뀌어도 로그인 상태와 어긋나지 않는다.
 */
export function createWebStorage(read: ReadLocalStorage = readBrowserStorage): SessionStorage {
  const memory = createMemoryStorage();
  const local = openLocalStorage(read);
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
