// 포트원 창에서 자판이 뜰 때: 안드로이드는 우리 쪽 배치를 바꾸지 않고(웹뷰가 스스로 피함), iOS 와 다른 화면은 Page 가 그대로 피한다. 주인 탁유진
// 화면 틀(src/ui/Page.tsx)을 실제 파일로 그린다(connect/shared/testing/renderScreen.ts 는 보통 가짜로 바꿈). 값은 모두 가짜다.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { closeScreens, fakePackage, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

process.env.EXPO_PUBLIC_PORTONE_STORE_ID = 'store-test';
process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY = 'channel-key-test';

type Platform = 'ios' | 'web' | 'android';
type Screen = Awaited<ReturnType<typeof openScreen>>;

const keyboard = new Map<string, Set<() => void>>();
const emit = (name: string) => keyboard.get(name)?.forEach((listener) => listener());
fakePackage('react-native', {
  Keyboard: {
    dismiss: () => undefined,
    addListener: (name: string, listener: () => void) => {
      const listeners = keyboard.get(name) ?? new Set();
      keyboard.set(name, listeners.add(listener));
      return { remove: () => listeners.delete(listener) };
    },
  },
});
fakePackage('react-native-safe-area-context', { useSafeAreaInsets: () => ({ top: 24, right: 0, bottom: 16, left: 0 }) });
fakePackage('@/ui/Page', real<Record<string, unknown>>('ui/Page'));

const { openPortOneIdentity } = real<{ openPortOneIdentity: (id: string) => Promise<unknown> }>('lib/portone');
const { openTestIdentityWindow } = real<{ openTestIdentityWindow: () => Promise<boolean> | null }>('lib/testIdentity');
const { COVER_LOG } = real<{ COVER_LOG: string }>('features/auth/parts/PortOneIdentityWindow');

const PORTONE = { path: 'features/auth/parts/PortOneIdentityWindow', name: 'PortOneIdentityWindow' };
const TEST_WINDOW = { path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' };
const PAGE = { path: 'ui/Page', name: 'Page' };
const open = (file: typeof PAGE, props: Record<string, unknown>, platform: Platform) => openScreen(file, props, new query.QueryClient(), platform);

async function openPortOne(platform: Platform) {
  const screen = await open(PORTONE, {}, platform);
  await screen.run(() => void openPortOneIdentity('iv-test-1').catch(() => undefined));
  assert.equal(screen.parts('IdentityVerification').length, 1);
  return screen;
}
const avoiding = (screen: Screen) => screen.parts('KeyboardAvoidingView').map(({ enabled, behavior }) => ({ enabled, behavior }));
/** Page 가 배치에 넣는 여백(안전 영역, 자판) */
const paddings = (screen: Screen) =>
  screen
    .parts('View')
    .flatMap((part) => (Array.isArray(part.style) ? part.style : []))
    .filter((style) => typeof style === 'object' && style !== null)
    .map((style) => JSON.stringify(style));

afterEach(closeScreens);

test('안드로이드 포트원 창: 자판이 뜨고 내려가도 자판 피하기가 꺼진 채이고, 여백도 웹뷰도 그대로다', async () => {
  const screen = await openPortOne('android');
  const [webview] = screen.parts('IdentityVerification');
  const before = paddings(screen);
  assert.ok(before.length > 0);
  assert.deepEqual(avoiding(screen), [{ enabled: false, behavior: 'padding' }]);
  for (const name of ['keyboardDidShow', 'keyboardDidHide']) {
    assert.ok(keyboard.get(name)?.size, name);
    await screen.run(() => emit(name));
    assert.deepEqual(avoiding(screen), [{ enabled: false, behavior: 'padding' }], name);
    assert.deepEqual(paddings(screen), before, name);
    // 다시 그리지도 새로 만들지도 않는다(받은 값이 같은 객체)
    assert.ok(screen.parts('IdentityVerification')[0] === webview, name);
  }
});

test('iOS 포트원 창과 안드로이드 테스트 인증 창(앱 입력칸)은 자판 피하기를 그대로 쓴다', async () => {
  assert.deepEqual(avoiding(await openPortOne('ios')), [{ enabled: true, behavior: 'padding' }]);
  await closeScreens();
  const screen = await open(TEST_WINDOW, {}, 'android');
  await screen.run(() => void openTestIdentityWindow());
  assert.deepEqual(avoiding(screen), [{ enabled: true, behavior: 'padding' }]);
});

test('Page 기본은 그대로다: 앱은 자판을 피하고 웹은 브라우저에 맡긴다', async () => {
  for (const [platform, behavior] of [
    ['ios', 'padding'],
    ['android', 'padding'],
    ['web', undefined],
  ] as const) {
    assert.deepEqual(avoiding(await open(PAGE, { title: '제목' }, platform)), [{ enabled: true, behavior }], platform);
    await closeScreens();
  }
});

test('안드로이드 덮개로 열렸다는 한 줄은 개발 모드 안드로이드에서만, 고정된 글로만 남는다', async () => {
  const g = globalThis as { __DEV__?: boolean };
  const { info } = console;
  const lines: string[] = [];
  console.info = (...args: unknown[]) => void lines.push(args.join(' '));
  try {
    await openPortOne('android');
    await closeScreens();
    assert.equal(lines.length, 0, '출시 빌드');
    g.__DEV__ = true;
    const opened = () => lines.filter((line) => line === COVER_LOG);
    await openPortOne('ios');
    await closeScreens();
    assert.equal(opened().length, 0, 'iOS');
    await openPortOne('android');
    assert.deepEqual(opened(), [COVER_LOG]);
    assert.equal(COVER_LOG, '[바로바로 포트원 창] 안드로이드 덮개로 열림, 자판 피하기 끔');
  } finally {
    g.__DEV__ = false;
    console.info = info;
  }
});
