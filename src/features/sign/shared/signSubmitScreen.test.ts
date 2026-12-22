// 원문 읽고 서명 뒤쪽(F4c 4.4.3(2/2): 손서명, 필수 확인 2개, 포트원 인증, 서명 저장 API-CTR-22, 상대 기다림 s3, 체결 s4)을
// 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 서명은 되돌릴 수 없어 몇 번 보내는지, 결과를 모를 때 다시 보내지 않는지, 실패마다 어디로 가는지를 본다.
// 포트원 창 대신 목업 테스트 인증 창(src/lib/testIdentity.ts)을 시험이 자리로 받아 「인증 완료」로 닫는다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as TestIdentity from '../../../lib/testIdentity.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, fakeSvg, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { changeStoredContract, getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { simulateSignPeer } = real<typeof SignMock>('api/mock/fixtures/sign');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { closeTestIdentityWindow, registerTestIdentityHost, subscribeTestIdentity, getTestIdentityOpenId } = real<typeof TestIdentity>('lib/testIdentity');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const id: number = SIGN_SEED_IDS.signReady;
type Screen = Awaited<ReturnType<typeof openScreen>>;
type Client = InstanceType<typeof query.QueryClient>;

const PNG = fakeSvg.pngBase64;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 30_000 } } });
/** 서명 단계 요청 가운데 서명(API-CTR-22) 수. 요청 기록에는 sealOnce 로 감싼 함수만 남는다 */
const signRequests = (client: Client) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).filter((item) => typeof item.state.variables === 'function').length;
const stored = () => getNegotiateContract(id, getDevFlags())!;
const toastTexts = () => JSON.stringify(useToastStore.getState());
const SIGN = '인증하고 서명하기';
const VERIFY = '본인 확인하기';

/** 테스트 인증 창 자리. answer = 열리면 「인증 완료」(true) / 「취소」(false). 열린 횟수를 센다 */
function identityHost(answer = true) {
  const host = { opened: 0, answer };
  const unregister = registerTestIdentityHost();
  const unsubscribe = subscribeTestIdentity(() => {
    if (getTestIdentityOpenId() === 0) return;
    host.opened += 1;
    queueMicrotask(() => closeTestIdentityWindow(host.answer));
  });
  return { host, stop: () => (unsubscribe(), unregister()) };
}
let hostStop: (() => void) | null = null;

async function openSigning(client = newClient()) {
  const screen = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  return { screen, client };
}

/** 원문 묶음과 종이 끝 표시의 자리를 잰 것처럼(onLayout) */
const layout = (screen: Screen) =>
  screen.run(() => {
    for (const part of screen.parts('View')) if (typeof part.onLayout === 'function') (part.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { x: 0, y: 900, width: 390, height: 10 } } });
  });
/** 본문을 y 까지 내린다 */
const scrollTo = (screen: Screen, y: number) =>
  screen.run(() => (screen.parts('Page')[0].onScroll as (e: unknown) => void)({ nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: 800 } } }));
/** 손서명칸에 가로로 한 획 긋는다 */
async function draw(screen: Screen) {
  const pan = () => screen.parts('View').find((part) => part.panConfig)?.panConfig as Record<string, (e: unknown) => void>;
  const at = (x: number) => ({ nativeEvent: { locationX: x, locationY: 50 } });
  await screen.run(() => pan().onPanResponderGrant(at(10)));
  for (const x of [30, 60, 90]) await screen.run(() => pan().onPanResponderMove(at(x)));
  await screen.run(() => pan().onPanResponderRelease(at(90)));
}
const consents = (screen: Screen) => screen.parts('Pressable').filter((part) => part.accessibilityRole === 'checkbox');
async function checkBoth(screen: Screen) {
  for (const index of [0, 1]) await screen.run(() => (consents(screen)[index].onPress as () => void)());
}
/** 끝까지 읽고, 서명하고, 두 곳 체크 */
async function fillAll(screen: Screen) {
  await layout(screen);
  await scrollTo(screen, 2_000);
  await draw(screen);
  await checkBoth(screen);
}
async function toVerify(screen: Screen) {
  await fillAll(screen);
  assert.equal(screen.canPress(SIGN), true);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('서명 저장 전에 본인 확인해요')));
}
const bubbleTitle = (screen: Screen) => screen.parts('BubbleHeader').map((part) => part.title).join();

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
  fakeSvg.pngBase64 = PNG;
});
test.afterEach(async () => {
  await closeScreens();
  hostStop?.();
  hostStop = null;
  useDevState.setState({ identityFailed: false, signUnavailable: false, signHashMismatch: false, signIdentityMismatch: false, signReplyLost: false, signRequestLost: false, networkError: false });
});

test('「인증하고 서명하기」는 끝까지 읽기, 손서명, 두 곳 체크를 모두 해야 켜진다', async () => {
  const { screen } = await openSigning();
  assert.equal(screen.canPress(SIGN), false);
  assert.ok(screen.has('끝까지 읽고 서명한 뒤 두 곳을 체크하면 켜져요'));
  await layout(screen);
  await draw(screen);
  await checkBoth(screen);
  // 아직 끝까지 내리지 않음
  assert.equal(screen.canPress(SIGN), false);
  assert.equal(screen.button(SIGN)?.accessibilityHint, '원문을 끝까지 내려 읽어 주세요');
  await scrollTo(screen, 300);
  assert.equal(screen.canPress(SIGN), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(SIGN), true);
  // 체크 하나를 풀면 다시 꺼짐
  await screen.run(() => (consents(screen)[1].onPress as () => void)());
  assert.equal(screen.canPress(SIGN), false);
  assert.equal(screen.has('끝까지 읽고 서명한 뒤 두 곳을 체크하면 켜져요'), true);
});

test('서명 → 본인 확인 → 저장 한 번 → 상대 서명 기다림(s3) → 상대가 서명하면 체결(s4) → 보내러 가기', async () => {
  const identity = identityHost();
  hostStop = identity.stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  assert.ok(screen.has('테스트 인증, 실제 본인인증이 아니에요'));
  const { onPress } = screen.button(VERIFY) as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(identity.host.opened, 1);
  assert.equal(signRequests(client), 1);
  assert.equal(stored().myAction, 'WAIT_PEER_SIGN');
  assert.deepEqual(stored().document?.signatures.map((item) => item.role), ['LENDER']);
  assert.ok(screen.canPress('홈에서 기다리기'));
  // 상대가 서명하면 5초 다시 읽기로 체결
  simulateSignPeer(id, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요'), 8_000));
  assert.equal(stored().status, 'CONCLUDED');
  assert.equal(screen.navigations.length, 0);
  await screen.press('30만 원 보내러 가기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/fund', params: { id: String(id) } } });
});

test('상대가 먼저 서명했으면 내 서명으로 바로 체결(s4)', async () => {
  const identity = identityHost();
  hostStop = identity.stop;
  const { screen } = await openSigning();
  simulateSignPeer(id, 'sign', getDevFlags());
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요')));
  assert.equal(stored().status, 'CONCLUDED');
});

test('포트원 인증이 안 되면 a1, 서명은 보내지 않는다. 「다시 인증하기」로 새 인증', async () => {
  const identity = identityHost(false);
  hostStop = identity.stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '본인 확인이 안 됐어요'));
  assert.equal(signRequests(client), 0);
  identity.host.answer = true;
  // 「다시 인증하기」는 알림창만 닫고 s5 로(닫히는 알림창 위에 인증 창을 바로 열지 않음, iOS)
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(identity.host.opened, 1);
  assert.ok(screen.has('서명 저장 전에 본인 확인해요'));
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(identity.host.opened, 2);
  assert.equal(signRequests(client), 1);
});

test('서버가 본인 아님(IDENTITY_MISMATCH)이면 a1', async () => {
  useDevState.setState({ signIdentityMismatch: true });
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '본인 확인이 안 됐어요'));
  assert.equal(stored().myAction, 'SIGN');
});

test('503 이면 「지금 서명을 마치지 못했어요」, 「다시 시도」는 같은 인증으로 다시 보낸다(창은 한 번)', async () => {
  useDevState.setState({ signUnavailable: true });
  const identity = identityHost();
  hostStop = identity.stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '지금 서명을 마치지 못했어요'));
  assert.equal(stored().myAction, 'SIGN');
  useDevState.setState({ signUnavailable: false });
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(identity.host.opened, 1);
  assert.equal(signRequests(client), 2);
});

test('503 뒤 「닫기」는 보내지 않고 s5 에 남는다', async () => {
  useDevState.setState({ signUnavailable: true });
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '지금 서명을 마치지 못했어요'));
  await screen.run((screen.sheet()?.secondary as { onPress: () => void }).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(signRequests(client), 1);
  assert.ok(screen.has('서명 저장 전에 본인 확인해요'));
});

test('응답을 못 받아도 다시 보내지 않고, 다시 읽은 상세에 내 서명이 있으면 s3', async () => {
  useDevState.setState({ signReplyLost: true });
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(signRequests(client), 1);
  assert.equal(screen.sheet(), undefined);
});

test('서버 원문이 바뀌었으면(HASH_MISMATCH) 원문 읽기부터 다시, 서명과 체크를 비운다', async () => {
  useDevState.setState({ signHashMismatch: true });
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => toastTexts().includes('원문이 바뀌었어요')));
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  assert.equal(screen.canPress(SIGN), false);
  assert.equal(consents(screen).every((part) => (part.accessibilityState as { checked: boolean }).checked === false), true);
  // 새 원문을 다시 내리기 전에는 끝까지 읽음이 아니다(s5 로 가기 전 스크롤 자리 2000 을 쓰지 않음, PR #79 코드래빗)
  useDevState.setState({ signHashMismatch: false });
  await layout(screen);
  await draw(screen);
  await checkBoth(screen);
  assert.equal(screen.canPress(SIGN), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(SIGN), true);
});

test('서명 그림을 만들지 못하면 s5 로 가지 않는다', async () => {
  fakeSvg.pngBase64 = '';
  const { screen } = await openSigning();
  await fillAll(screen);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => toastTexts().includes('서명 그림을 만들지 못했어요'), 4_000));
  assert.equal(screen.has('서명 저장 전에 본인 확인해요'), false);
});

test('「원문으로 돌아가기」는 서명과 체크를 그대로 둔다', async () => {
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press('원문으로 돌아가기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  assert.equal(screen.canPress(SIGN), true);
});

test('s3 에서 「약속 취소」 → 「약속을 그만둘까요?」 → 그만두면 협상 종료 화면으로', async () => {
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 그만둘까요?');
  assert.equal(screen.sheet()?.body, '하린님이 아직 서명 전이라 그만둘 수 있어요. 내 서명도 효력이 없어져요.');
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(stored().status, 'ENDED');
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } });
});

test('인증 창이 열린 동안 상세가 NOT_PARTY 로 바뀌면 이 화면이 연 창을 닫고 「약속을 찾을 수 없어요」', async () => {
  // 열려도 닫지 않는 창 자리(사람이 아직 인증 중)
  const unregister = registerTestIdentityHost();
  hostStop = unregister;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.notEqual(getTestIdentityOpenId(), 0);
  const detail = client.getQueryCache().find({ queryKey: ['contracts', 'detail', id], exact: true })!;
  await screen.run(() => detail.setState({ status: 'error', error: { code: 'NOT_PARTY', message: 'x', status: 403 } as unknown as Error, errorUpdatedAt: Date.now(), fetchStatus: 'idle' }));
  assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(signRequests(client), 0);
});

test('비대면 계약(초대)은 보는 도중 체결돼도 체결 화면이 아직 없어(F4e 4.4.4) 약속 상세로', async () => {
  hostStop = identityHost().stop;
  changeStoredContract(id, getDevFlags(), Date.now(), (detail) => ({ ...detail, method: 'INVITE' }) as typeof detail);
  const { screen } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('F4e 서명 진행')));
  assert.equal(screen.navigations.length, 0);
  simulateSignPeer(id, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  assert.equal(stored().status, 'CONCLUDED');
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]', params: { id: String(id) } } });
});

test('체결 뒤에 서명 주소를 새로 열면 약속 상세로', async () => {
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  simulateSignPeer(id, 'sign', getDevFlags());
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요')));
  await closeScreens();
  const again = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await again.until(() => again.navigations.length > 0));
  assert.deepEqual(again.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]', params: { id: String(id) } } });
});

test('요청이 서버에 닿지 않았으면(결과 모름) 다시 보내지 않고 2초 뒤 다시 읽어 내 서명이 없을 때 알림창, 「다시 시도」는 같은 인증으로', async () => {
  useDevState.setState({ signRequestLost: true });
  const identity = identityHost();
  hostStop = identity.stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  // 바로는 알림창이 아니다(2초 뒤 다시 읽기)
  await screen.wait(800);
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.canPress(VERIFY), false);
  assert.ok(await screen.until(() => screen.sheet()?.title === '지금 서명을 마치지 못했어요', 6_000));
  assert.equal(signRequests(client), 1);
  useDevState.setState({ signRequestLost: false });
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(identity.host.opened, 1);
  assert.equal(signRequests(client), 2);
});

test('그리기 사이에 다시 그리기가 없어도 선이 빠지거나 앞 선에 붙지 않는다', async () => {
  fakeSvg.pngBase64 = PNG;
  const { screen } = await openSigning();
  await layout(screen);
  await scrollTo(screen, 2_000);
  const pan = screen.parts('View').find((part) => part.panConfig)?.panConfig as Record<string, (e: unknown) => void>;
  const at = (x: number) => ({ nativeEvent: { locationX: x, locationY: 50 } });
  // 한 번의 act 안에서 두 획(첫 획 짧음, 둘째 획 김)을 모두 긋는다
  await screen.run(() => {
    pan.onPanResponderGrant(at(1));
    pan.onPanResponderMove(at(5));
    pan.onPanResponderRelease(at(5));
    pan.onPanResponderGrant(at(100));
    for (const x of [110, 120, 130, 140]) pan.onPanResponderMove(at(x));
    pan.onPanResponderRelease(at(140));
  });
  await checkBoth(screen);
  // 둘째 획 길이 40(선 좌표로 32.8)이 다 들어가야 서명으로 본다(점이 빠지면 24 를 못 넘음)
  assert.equal(screen.canPress(SIGN), true);
  // 서명칸 폭 390 을 선 좌표 폭 320 으로(x 에 320/390)
  const paths = screen.parts('Path').map((part) => part.d as string);
  assert.deepEqual(paths, ['M0.8 50 L4.1 50', 'M82.1 50 L90.3 50 L98.5 50 L106.7 50 L114.9 50']);
});

test('서명한 뒤 서명칸 폭이 줄어도 선 좌표는 그대로라 서명 전체가 칸 안에 보이고, 새 획은 줄어든 폭 기준', async () => {
  const { screen } = await openSigning();
  await layout(screen);
  await scrollTo(screen, 2_000);
  const pan = () => screen.parts('View').find((part) => part.panConfig)?.panConfig as Record<string, (e: unknown) => void>;
  const at = (x: number) => ({ nativeEvent: { locationX: x, locationY: 50 } });
  // 폭 390 의 오른쪽 끝(300~380)에 긋는다
  await screen.run(() => {
    pan().onPanResponderGrant(at(300));
    pan().onPanResponderMove(at(380));
    pan().onPanResponderRelease(at(380));
  });
  const before = screen.parts('Path').map((part) => part.d as string);
  assert.deepEqual(before, ['M246.2 50 L311.8 50']);
  // 창이 줄어 서명칸 폭이 260 이 됨
  const pad = screen.parts('View').find((part) => part.panConfig)!;
  await screen.run(() => (pad.onLayout as (e: unknown) => void)({ nativeEvent: { layout: { x: 0, y: 0, width: 260, height: 112 } } }));
  const svg = screen.parts('Svg')[0];
  assert.equal(svg.viewBox, '0 0 320 112');
  assert.equal(svg.preserveAspectRatio, 'none');
  // 선 좌표는 그대로(그릴 때 칸 폭에 맞춰 줄어듦, viewBox 320 안이라 잘리지 않음)
  assert.deepEqual(screen.parts('Path').map((part) => part.d as string), before);
  // 줄어든 칸의 가운데(130)는 선 좌표 160
  await screen.run(() => {
    pan().onPanResponderGrant(at(130));
    pan().onPanResponderMove(at(260));
    pan().onPanResponderRelease(at(260));
  });
  assert.deepEqual(screen.parts('Path').map((part) => part.d as string), [...before, 'M160 50 L320 50']);
});
