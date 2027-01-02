// 원문 읽고 서명 뒤쪽(F4c 4.4.3(2/2): 손서명, 필수 확인 2개, 포트원 인증, 서명 저장 API-CTR-22, 상대 기다림 s3, 체결 s4)을
// 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 서명은 되돌릴 수 없어 몇 번 보내는지, 결과를 모를 때 다시 보내지 않는지, 실패마다 어디로 가는지를 본다.
// 포트원 창 대신 목업 테스트 인증 창(src/lib/testIdentity.ts)을 시험이 자리로 받아 「인증 완료」로 닫는다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DocumentApi from '../../../api/document.ts';
import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as TestIdentity from '../../../lib/testIdentity.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, fakeSvg, openScreen, pressHardwareBack, query, real, setSearchParams } from '../../connect/shared/testing/renderScreen.ts';
import { bubbleTitle, checkBoth, consents, draw, fillAll, identityHost, layout, replaceOriginal, rereadOriginal, type Screen, scrollTo, SIGN, toVerify, VERIFY, watchToasts } from './testing/signing.ts';

const { getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const signMock = real<typeof SignMock>('api/mock/fixtures/sign');
const { simulateSignPeer } = signMock;
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { documentKeys } = real<typeof DocumentApi>('api/document');
const { signKeys } = real<typeof SignApi>('api/sign');
const { closeTestIdentityWindow, registerTestIdentityHost, getTestIdentityOpenId } = real<typeof TestIdentity>('lib/testIdentity');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const id: number = SIGN_SEED_IDS.signReady;
type Client = InstanceType<typeof query.QueryClient>;

const PNG = fakeSvg.pngBase64;
let clients: Client[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 30_000 } } });
  clients.push(client);
  return client;
};
/** 서명 단계 요청 가운데 서명(API-CTR-22) 수. 요청 기록에는 sealOnce 로 감싼 함수만 남는다 */
const signRequests = (client: Client) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).filter((item) => typeof item.state.variables === 'function').length;
const stored = () => getNegotiateContract(id, getDevFlags())!;
const toastTexts = () => JSON.stringify(useToastStore.getState());
let hostStop: (() => void) | null = null;
let originalStop: (() => void) | null = null;

async function openSigning(client = newClient(), platform: 'ios' | 'android' = 'ios') {
  const screen = await openScreen(ROUTE, { contractId: id }, client, platform);
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  return { screen, client };
}

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
  fakeSvg.pngBase64 = PNG;
});
test.afterEach(async () => {
  // 끝난 요청이 저장소를 비운 뒤에 값을 남기면(타이머 5분) 시험이 끝나지 않는다. 보낸 요청이 다 끝난 뒤 닫는다
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  hostStop?.();
  hostStop = null;
  originalStop?.();
  originalStop = null;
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

// ─── 서명하는 사이 서버 원문의 지문이 바뀜(같은 합의안) ───

const CHANGED = '원문이 바뀌었어요';
const VERIFY_TITLE = '서명 저장 전에 본인 확인해요';
/** 새 원문이 보이고, 끝까지 읽음, 손서명, 체크가 모두 비어 있는지 */
async function assertStartsOver(screen: Screen) {
  assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  assert.equal(screen.has(VERIFY_TITLE), false);
  assert.equal(screen.canPress(SIGN), false);
  assert.equal(screen.parts('Path').length, 0);
  assert.equal(consents(screen).some((part) => (part.accessibilityState as { checked: boolean }).checked), false);
  // 새로 서명하고 체크해도 새 원문을 끝까지 내리기 전에는 켜지지 않는다
  await layout(screen);
  await draw(screen);
  await checkBoth(screen);
  assert.equal(screen.canPress(SIGN), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(SIGN), true);
}
function changeOriginal() {
  const next = replaceOriginal();
  originalStop = next.restore;
  return next.docHash;
}

test('원문을 다시 읽어도 지문이 같으면 읽은 것, 서명, 체크를 그대로 둔다', async () => {
  const { screen, client } = await openSigning();
  await fillAll(screen);
  await rereadOriginal(screen, client);
  await screen.wait(700);
  assert.equal(screen.canPress(SIGN), true);
  assert.equal(toastTexts().includes(CHANGED), false);
});

test('읽는 중 원문 지문이 바뀌면 알리고 처음부터 읽게 하며, 새로 읽고 서명한 지문을 보낸다', async () => {
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await fillAll(screen);
  const toasts = watchToasts();
  const docHash = changeOriginal();
  await rereadOriginal(screen, client);
  await assertStartsOver(screen);
  toasts.stop();
  assert.deepEqual(toasts.messages, [CHANGED]);
  const { sign } = signMock;
  const hashes: string[] = [];
  (signMock as { sign: unknown }).sign = (_id: number, body: { docHash: string }) => {
    hashes.push(body.docHash);
    throw { code: 'X', message: 'x', status: 400 };
  };
  try {
    await screen.press(SIGN);
    assert.ok(await screen.until(() => screen.has(VERIFY_TITLE)));
    await screen.press(VERIFY);
    assert.ok(await screen.until(() => hashes.length > 0));
    assert.deepEqual(hashes, [docHash]);
  } finally {
    (signMock as { sign: unknown }).sign = sign;
  }
});

test('서명 그림을 만드는 사이 지문이 바뀌면 옛 원문의 서명으로 s5 에 가지 않는다', async () => {
  const { screen, client } = await openSigning();
  await fillAll(screen);
  changeOriginal();
  // 그림 만들기를 붙잡아 둔다
  let finish: () => void = () => undefined;
  const base64 = fakeSvg.pngBase64;
  const real = fakeSvg.toDataURL;
  fakeSvg.toDataURL = (callback) => {
    finish = () => callback(base64);
  };
  try {
    await screen.press(SIGN);
    await rereadOriginal(screen, client);
    assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
    await screen.run(() => finish());
    await screen.wait(300);
  } finally {
    fakeSvg.toDataURL = real;
  }
  await assertStartsOver(screen);
});

test('s5 에 있을 때 지문이 바뀌면 알리고 읽기부터', async () => {
  const { screen, client } = await openSigning();
  await toVerify(screen);
  changeOriginal();
  await rereadOriginal(screen, client);
  assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
  await assertStartsOver(screen);
});

test('인증 창이 떠 있을 때 지문이 바뀌면 이 화면이 연 창을 닫고, 「본인 확인이 안 됐어요」 없이 읽기부터. 서명은 보내지 않는다', async () => {
  hostStop = registerTestIdentityHost();
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.notEqual(getTestIdentityOpenId(), 0);
  changeOriginal();
  await rereadOriginal(screen, client);
  assert.ok(await screen.until(() => getTestIdentityOpenId() === 0));
  assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
  await screen.wait(600);
  assert.equal(screen.sheet(), undefined);
  assert.equal(signRequests(client), 0);
  await assertStartsOver(screen);
});

test('안드로이드: 인증 창이 떠 있는 동안 화면이 다시 그려져도 뒤로 버튼은 창만 취소하고 s5 그대로다', async () => {
  await openScreen({ path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' }, {}, newClient(), 'android');
  const { screen, client } = await openSigning(newClient(), 'android');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.notEqual(getTestIdentityOpenId(), 0);
  // 다시 읽기 등으로 다시 그려지면 이 화면이 뒤로 키를 창보다 나중에 다시 듣는다
  await screen.run(() => setSearchParams({ again: '1' }));
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(getTestIdentityOpenId(), 0);
  // 취소 알림(a1)이 뜨고, 원문으로 돌아가지 않는다
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.ok(screen.has(VERIFY_TITLE));
  assert.equal(signRequests(client), 0);
});

test('인증을 막 마친 때(창은 닫혔고 결과를 기다림) 지문이 바뀌어도 옛 원문으로 서명을 보내지 않는다', async () => {
  hostStop = registerTestIdentityHost();
  const { screen, client } = await openSigning();
  await toVerify(screen);
  changeOriginal();
  await screen.press(VERIFY);
  // 원문을 다시 읽는 300ms 가 인증 결과(300ms)보다 먼저 끝나게 조금 뒤에 마친다
  await rereadOriginal(screen, client);
  await screen.wait(150);
  await screen.run(() => closeTestIdentityWindow(true));
  await screen.wait(900);
  assert.equal(signRequests(client), 0);
  assert.equal(screen.sheet(), undefined);
  await assertStartsOver(screen);
});

test('저장 요청 중에 지문이 바뀌었는데 서버가 저장했으면 알림 없이 s3', async () => {
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => signRequests(client) === 1));
  changeOriginal();
  await screen.run(() => client.setQueriesData({ queryKey: ['documents', 'original'] }, (old: object | undefined) => old && { ...old, docHash: 'a'.repeat(64) }));
  assert.ok(await screen.until(() => bubbleTitle(screen).includes('서명을 기다려요')));
  assert.equal(toastTexts().includes(CHANGED), false);
  assert.equal(signRequests(client), 1);
});

for (const [name, flag] of [
  ['503(저장 안 함)', 'signUnavailable'],
  ['결과 모름(2초 뒤 다시 읽어 내 서명이 없음)', 'signRequestLost'],
] as const)
  test(`저장 요청 중에 지문이 바뀌고 ${name}이면 「다시 시도」 없이 읽기부터`, async () => {
    useDevState.setState({ [flag]: true });
    hostStop = identityHost().stop;
    const { screen, client } = await openSigning();
    await toVerify(screen);
    await screen.press(VERIFY);
    assert.ok(await screen.until(() => signRequests(client) === 1));
    changeOriginal();
    await rereadOriginal(screen, client);
    assert.ok(await screen.until(() => toastTexts().includes(CHANGED), 6_000));
    assert.equal(screen.sheet(), undefined);
    await assertStartsOver(screen);
    assert.equal(signRequests(client), 1);
  });

test('「지금 서명을 마치지 못했어요」가 떠 있을 때 지문이 바뀌면 알림창을 거두고 읽기부터', async () => {
  useDevState.setState({ signUnavailable: true });
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.sheet()?.title === '지금 서명을 마치지 못했어요'));
  changeOriginal();
  await rereadOriginal(screen, client);
  assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
  assert.equal(screen.sheet(), undefined);
  await assertStartsOver(screen);
  assert.equal(signRequests(client), 1);
});

test('저장 요청 중에 지문이 바뀌고 상세도 읽지 못했으면, 다시 불러온 뒤 내 서명이 없을 때 읽기부터', async () => {
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => signRequests(client) === 1));
  useDevState.setState({ networkError: true });
  await screen.run(() => client.setQueriesData({ queryKey: ['documents', 'original'] }, (old: object | undefined) => old && { ...old, docHash: 'a'.repeat(64) }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요', 6_000));
  assert.equal(toastTexts().includes(CHANGED), false);
  useDevState.setState({ networkError: false });
  changeOriginal();
  await rereadOriginal(screen, client);
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => toastTexts().includes(CHANGED)));
  await assertStartsOver(screen);
  assert.equal(signRequests(client), 1);
});

test('HASH_MISMATCH 뒤 새 원문이 오면 알림은 한 번', async () => {
  useDevState.setState({ signHashMismatch: true });
  hostStop = identityHost().stop;
  const { screen } = await openSigning();
  await toVerify(screen);
  const toasts = watchToasts();
  changeOriginal();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => toasts.messages.length > 0));
  await screen.wait(900);
  await assertStartsOver(screen);
  toasts.stop();
  assert.deepEqual(toasts.messages, [CHANGED]);
});

test('저장 요청 중에 새 원문을 확인한 뒤 HASH_MISMATCH 가 와도, 그 새 원문이 또 바뀌면 다시 알린다', async () => {
  useDevState.setState({ signHashMismatch: true });
  hostStop = identityHost().stop;
  const { screen, client } = await openSigning();
  await toVerify(screen);
  const toasts = watchToasts();
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => signRequests(client) === 1));
  // 답이 오기 전에 둘째 원문을 받아 지문 확인까지 마친 것으로 둔다
  const second = changeOriginal();
  await screen.run(() => {
    client.setQueryData(documentKeys.originalHash(id, second), second);
    client.setQueriesData({ queryKey: ['documents', 'original'] }, (old: object | undefined) => old && { ...old, docHash: second });
  });
  assert.deepEqual(toasts.messages, []);
  assert.ok(await screen.until(() => toasts.messages.length > 0));
  // 물리친 것은 보낸 첫 원문이다. 둘째 원문을 아직 만지지 않았어도 셋째로 바뀌면 알린다
  await screen.wait(900);
  assert.deepEqual(toasts.messages, [CHANGED]);
  originalStop?.();
  originalStop = replaceOriginal('셋째 원문').restore;
  await rereadOriginal(screen, client);
  assert.ok(await screen.until(() => toasts.messages.length > 1));
  toasts.stop();
  assert.deepEqual(toasts.messages, [CHANGED, CHANGED]);
});
