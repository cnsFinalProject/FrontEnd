// F1j 새 PIN 설정은 로그인한 채 쓰는 화면이라, 로그인이 끝나면 공통 처리(SessionEndWatcher)가 로그인으로 보낸다.
// 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.1.4)

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as PinMock from '../../../api/mock/fixtures/pin.ts';
import type * as Session from '../../../lib/session.ts';
import type * as TestIdentity from '../../../lib/testIdentity.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setRootState, setSearchParams, setSegments } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const session = real<typeof Session>('lib/session');
const pinMock = real<{ -readonly [K in keyof typeof PinMock]: (typeof PinMock)[K] }>('api/mock/fixtures/pin');
const { closeTestIdentityWindow, getTestIdentityOpenId, registerTestIdentityHost } = real<typeof TestIdentity>('lib/testIdentity');
const { useToastStore } = real<typeof Toast>('ui/toast');

const { mockResetPin } = pinMock;
const PLAIN = { how: 'replace', to: '/(auth)/login' };
const REPLACED = { how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } };
const NEW_PIN = '739164';

type Screen = Awaited<ReturnType<typeof openScreen>>;
type PinPad = { input: { press: (digit: string) => void } };
const toastText = () => useToastStore.getState().current?.message;

let unhost: () => void;
beforeEach(async () => {
  pinMock.resetPinMock();
  session.configureSessionStorage(session.createMemoryStorage());
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
  useToastStore.setState({ current: null });
  setSegments('(auth)', 'reset-pin');
  unhost = registerTestIdentityHost();
});
afterEach(async () => {
  await closeScreens();
  unhost();
  pinMock.mockResetPin = mockResetPin;
  useDevState.getState().reset();
});

async function open(): Promise<Screen> {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
  const screen = await openScreen({ path: 'features/auth/F1jResetPin/F1jResetPin', name: 'F1jResetPin' }, {}, client);
  await screen.wait(400);
  return screen;
}

async function verify(screen: Screen) {
  await screen.press('본인인증 하기');
  await screen.run(() => closeTestIdentityWindow(true));
}

async function typePin(screen: Screen) {
  const pad = () => screen.parts('PinPad')[0] as PinPad | undefined;
  assert.ok(await screen.until(() => pad() !== undefined));
  for (const digit of NEW_PIN) await screen.run(() => pad()?.input.press(digit));
}

async function left(screen: Screen, login: unknown, levels = 1) {
  await screen.until(() => screen.navigations.length > 0, 2_000);
  await screen.wait(50);
  assert.deepEqual(screen.navigations, [...Array(levels).fill({ how: 'dismissAll' }), login]);
  assert.equal(await session.hasSession(), false);
}

/** F1i(약속 상세 → 갚기 → PIN)와 F10g(내 정보 → PIN 바꾸기)에서 연 모습. 묶음 (auth) 안에는 F1j 하나다 */
const AUTH = { name: '(auth)', state: { type: 'stack', index: 0, routes: [{ name: 'reset-pin' }] } };
const ME = { type: 'stack', index: 1, routes: [{ name: 'index' }, { name: 'pin' }] };
const FROM = {
  confirm: { type: 'stack', index: 3, routes: [{ name: '(tabs)' }, { name: 'contract/[id]/index' }, { name: 'contract/[id]/repay' }, AUTH] },
  change: { type: 'stack', index: 1, routes: [{ name: '(tabs)', state: { type: 'tab', index: 0, routes: [{ name: 'me', state: ME }] } }, AUTH] },
} as const;

for (const from of ['confirm', 'change'] as const) {
  for (const [flag, login] of [
    ['sessionReplaced', REPLACED],
    ['sessionEnded', PLAIN],
  ] as const) {
    test(`${from === 'confirm' ? 'F1i' : 'F10g'} 에서 연 F1j 의 본인인증 확인이 401(${flag}): 오류 글 없이 토큰을 지우고 쌓인 화면을 걷어 로그인으로`, async () => {
      setSearchParams({ from });
      setRootState(structuredClone(FROM[from]) as unknown as Parameters<typeof setRootState>[0]);
      const screen = await open();
      useDevState.setState({ [flag]: true });
      await verify(screen);
      await left(screen, login);
      assert.equal(toastText(), undefined);
    });
  }
}

test('새 PIN 저장이 401 이어도 로그인으로 가고, 막혔던 뒤로 때문에 갇히지 않는다', async () => {
  const screen = await open();
  await verify(screen);
  await typePin(screen);
  useDevState.setState({ sessionReplaced: true });
  await typePin(screen);
  await left(screen, REPLACED);
  assert.equal(toastText(), undefined);
  assert.equal(screen.holdsBack(), false);
});

test('저장 응답을 잃은 뒤 다시 저장할 때 로그인이 끝나면, PIN 이 이미 바뀌었을 수 있다고 알리고 로그인으로 한 번만 간다', async () => {
  const screen = await open();
  await verify(screen);
  await typePin(screen);
  pinMock.mockResetPin = () => {
    throw { code: 'TIMEOUT', message: '시간 초과', status: 0 };
  };
  await typePin(screen);
  assert.ok(await screen.until(() => toastText() !== undefined));
  useDevState.setState({ sessionEnded: true });
  await typePin(screen);
  await left(screen, PLAIN);
  assert.equal(toastText(), 'PIN이 이미 바뀌었을 수 있어요.');
});

test('안드로이드: 본인인증 창이 떠 있을 때 뒤로 버튼은 창만 취소하고 새 PIN 화면은 떠나지 않는다', async () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
  await openScreen({ path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' }, {}, client, 'android');
  const screen = await openScreen({ path: 'features/auth/F1jResetPin/F1jResetPin', name: 'F1jResetPin' }, {}, client, 'android');
  await screen.wait(400);
  await screen.press('본인인증 하기');
  assert.notEqual(getTestIdentityOpenId(), 0);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(getTestIdentityOpenId(), 0);
  assert.ok(await screen.until(() => screen.canPress('본인인증 하기')));
  assert.deepEqual(screen.navigations, []);
});
