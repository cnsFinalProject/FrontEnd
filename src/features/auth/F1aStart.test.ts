// F1a 시작 화면의 알림창을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type * as DevState from '../../store/devState.ts';
import type * as Toast from '../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setSearchParams } from '../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');

const F1A = { path: 'features/auth/F1aStart', name: 'F1aStart' };
const open = () => openScreen(F1A, {}, new query.QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
type Screen = Awaited<ReturnType<typeof open>>;
const loginWithKakao = (screen: Screen) => screen.run(() => (screen.parts('Pressable').find((part) => part.accessibilityLabel === '카카오로 로그인') as { onPress: () => void }).onPress());

afterEach(async () => {
  await closeScreens();
  setSearchParams({});
  useDevState.getState().reset();
  useToastStore.setState({ current: null });
});

test('다른 휴대폰 로그인으로 끊겨 reason=replaced 로 와도 안내가 없다(F-USR-14). 바로 로그인할 수 있다', async () => {
  setSearchParams({ reason: 'replaced' });
  const screen = await open();
  await screen.wait(50);
  assert.equal(screen.sheet(), undefined);
  assert.equal(useToastStore.getState().current, null);
  await screen.press('아이디로 로그인');
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(auth)/login-id' }]);
});

test('카카오 미연동 알림창(a1)은 주소 값과 상관없이 그대로', async () => {
  useDevState.setState({ kakaoNotLinked: true });
  for (const reason of [undefined, 'replaced', 'other']) {
    setSearchParams({ reason });
    const screen = await open();
    assert.equal(screen.sheet(), undefined, `처음에는 창이 없다(${reason})`);
    await loginWithKakao(screen);
    assert.ok(await screen.until(() => screen.sheet() !== undefined), `a1(${reason})`);
    assert.equal(screen.sheet()?.title, '아직 연결 안 됐어요');
    await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
    assert.equal(screen.sheet(), undefined);
    await closeScreens();
  }
});
