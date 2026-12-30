// 본인인증 창의 겉 틀(IdentityWindowFrame)과 아래 화면 가리기(BehindIdentityWindow)를 테스트 인증 창으로 돌려 본다
// (connect/shared/testing/renderScreen.ts). 포트원 창은 PortOneIdentityWindow.test.ts 가 본다. 주인 탁유진

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type * as TestIdentity from '../../../lib/testIdentity.ts';
import { colors } from '../../../ui/theme.ts';
import { closeScreens, fakePackage, openScreen, pressHardwareBack, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { closeTestIdentityWindow, getTestIdentityOpenId, openTestIdentityWindow, registerTestIdentityHost } = real<typeof TestIdentity>('lib/testIdentity');

/** 창이 열릴 때 부른 기기 기능 */
const calls: string[] = [];
fakePackage('react-native', {
  Keyboard: { dismiss: () => calls.push('keyboard') },
  AccessibilityInfo: { announceForAccessibility: (text: string) => calls.push(text) },
  StyleSheet: { create: (styles: unknown) => styles, absoluteFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } },
});
// 시험 도우미는 모양을 빈 값으로 바꾼다. 겉 틀만은 실제 모양과 색으로 그려 화면을 다 덮는지 본다
fakePackage('@/ui/theme', { colors });
fakePackage('./IdentityWindowFrame.styles', real<Record<string, unknown>>('features/auth/parts/IdentityWindowFrame.styles'));

const HOST = { path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' };
const BEHIND = { path: 'features/auth/parts/IdentityWindowFrame', name: 'BehindIdentityWindow' };
type Platform = 'ios' | 'web' | 'android';
type Screen = Awaited<ReturnType<typeof openScreen>>;
const shown = (screen: Screen) => screen.has('테스트 인증 창, 실제 본인인증이 아니에요');

async function openWindow(platform: Platform) {
  const screen = await openScreen(HOST, {}, new query.QueryClient(), platform);
  let waiting!: Promise<boolean>;
  await screen.run(() => {
    waiting = openTestIdentityWindow() as Promise<boolean>;
  });
  assert.equal(shown(screen), true);
  return { screen, waiting };
}

afterEach(async () => {
  await closeScreens();
  calls.length = 0;
});

test('안드로이드: Modal 없이 그리고, 열 때 자판을 내리고 창 이름을 읽어 준다. 뒤로 버튼은 취소', async () => {
  const { screen, waiting } = await openWindow('android');
  assert.equal(screen.parts('Modal').length, 0);
  assert.deepEqual(calls, ['keyboard', '테스트 본인인증']);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  // 닫히지 않았으면 결과를 기다리다 매달리지 않고 여기서 바로 실패한다
  assert.equal(shown(screen), false);
  assert.equal(await waiting, false);
  // 닫힌 뒤에는 뒤로 키를 듣지 않는다(아래 화면이 받게)
  await screen.run(() => assert.equal(pressHardwareBack(), false));
});

for (const platform of ['ios', 'web'] as const) {
  test(`${platform}: Modal 그대로이고 닫기 요청(웹 Esc)은 취소. 안드로이드용 일은 하지 않는다`, async () => {
    const { screen, waiting } = await openWindow(platform);
    const modal = screen.parts('Modal')[0] as { visible: boolean; animationType: string; accessibilityLabel: string; onRequestClose: () => void };
    assert.deepEqual([modal.visible, modal.animationType, modal.accessibilityLabel], [true, 'slide', '테스트 본인인증']);
    assert.ok(screen.parts('View').some((part) => part.accessibilityViewIsModal === true));
    assert.deepEqual(calls, []);
    await screen.run(() => assert.equal(pressHardwareBack(), false));
    assert.notEqual(getTestIdentityOpenId(), 0);
    await screen.run(() => modal.onRequestClose());
    assert.equal(shown(screen), false);
    assert.equal(await waiting, false);
  });
}

test('안드로이드: 창은 화면을 다 덮는 불투명한 판이고, 아래 화면을 감싼 View 는 화면을 다 쓴다', async () => {
  const { screen } = await openWindow('android');
  const covers = screen.parts('View').filter((part) => (part.style as { position?: string } | undefined)?.position === 'absolute');
  assert.deepEqual(covers.map((part) => part.style), [{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#FFFFFF' }]);
  const behind = await openScreen(BEHIND, {}, new query.QueryClient(), 'android');
  assert.deepEqual(behind.parts('View').map((part) => part.style), [{ flex: 1 }]);
});

test('안드로이드: 창이 열린 동안만 아래 화면을 화면 읽기 도구에서 가린다. iOS, 웹은 감싸지 않는다', async () => {
  const unhost = registerTestIdentityHost();
  try {
    const screen = await openScreen(BEHIND, {}, new query.QueryClient(), 'android');
    const hides = () => screen.parts('View').map((part) => [part.importantForAccessibility, part.collapsable]);
    assert.deepEqual(hides(), [['auto', false]]);
    await screen.run(() => void openTestIdentityWindow());
    assert.deepEqual(hides(), [['no-hide-descendants', false]]);
    await screen.run(() => closeTestIdentityWindow(true));
    assert.deepEqual(hides(), [['auto', false]]);
    for (const platform of ['ios', 'web'] as const) {
      const plain = await openScreen(BEHIND, { children: null }, new query.QueryClient(), platform);
      assert.equal(plain.parts('View').length, 0);
    }
  } finally {
    unhost();
  }
});
