// 서명 화면 시험 도우미(F4c, F4h 가 같이 씀): 원문을 끝까지 내리고, 손서명을 긋고, 두 곳을 체크하고, 본인 확인 구역까지 간다. 주인 진성민
// 테스트에서만 불러온다(eslint.config.js 의 testing 폴더 규칙).

import assert from 'node:assert/strict';

import type * as TestIdentity from '../../../../lib/testIdentity.ts';
import { type openScreen, real } from '../../../connect/shared/testing/renderScreen.ts';

const { closeTestIdentityWindow, registerTestIdentityHost, subscribeTestIdentity, getTestIdentityOpenId } = real<typeof TestIdentity>('lib/testIdentity');

export type Screen = Awaited<ReturnType<typeof openScreen>>;

export const SIGN = '인증하고 서명하기';
export const VERIFY = '본인 확인하기';

/** 테스트 인증 창 자리. answer = 열리면 「인증 완료」(true) / 「취소」(false). 열린 횟수를 센다 */
export function identityHost(answer = true) {
  const host = { opened: 0, answer };
  const unregister = registerTestIdentityHost();
  const unsubscribe = subscribeTestIdentity(() => {
    if (getTestIdentityOpenId() === 0) return;
    host.opened += 1;
    queueMicrotask(() => closeTestIdentityWindow(host.answer));
  });
  return { host, stop: () => (unsubscribe(), unregister()) };
}
/** 원문 묶음과 종이 끝 표시의 자리를 잰 것처럼(onLayout) */
export const layout = (screen: Screen) =>
  screen.run(() => {
    for (const part of screen.parts('View')) if (typeof part.onLayout === 'function') (part.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { x: 0, y: 900, width: 390, height: 10 } } });
  });
/** 본문을 y 까지 내린다 */
export const scrollTo = (screen: Screen, y: number) =>
  screen.run(() => (screen.parts('Page')[0].onScroll as (e: unknown) => void)({ nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: 800 } } }));
/** 손서명칸에 가로로 한 획 긋는다 */
export async function draw(screen: Screen) {
  const pan = () => screen.parts('View').find((part) => part.panConfig)?.panConfig as Record<string, (e: unknown) => void>;
  const at = (x: number) => ({ nativeEvent: { locationX: x, locationY: 50 } });
  await screen.run(() => pan().onPanResponderGrant(at(10)));
  for (const x of [30, 60, 90]) await screen.run(() => pan().onPanResponderMove(at(x)));
  await screen.run(() => pan().onPanResponderRelease(at(90)));
}
export const consents = (screen: Screen) => screen.parts('Pressable').filter((part) => part.accessibilityRole === 'checkbox');
export async function checkBoth(screen: Screen) {
  for (const index of [0, 1]) await screen.run(() => (consents(screen)[index].onPress as () => void)());
}
/** 끝까지 읽고, 서명하고, 두 곳 체크 */
export async function fillAll(screen: Screen) {
  await layout(screen);
  await scrollTo(screen, 2_000);
  await draw(screen);
  await checkBoth(screen);
}
export async function toVerify(screen: Screen) {
  await fillAll(screen);
  assert.equal(screen.canPress(SIGN), true);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('서명 저장 전에 본인 확인해요')));
}
export const bubbleTitle = (screen: Screen) => screen.parts('BubbleHeader').map((part) => part.title).join();
