// 묶음 서명(/change-batch/[batchId]/sign)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(27번)
// 서명은 되돌리기 어려워 몇 번, 어떤 차례로, 무엇을 보내는지와 끊긴 뒤 남은 장만 보내는지를 본다. 판단과 글은 domain/bundleSign.test.ts, 목업은 fixtures/batchPaper.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeBatch, ChangeRequest, SignResult } from '../../../../types/index.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setCanGoBack } from '../../../connect/shared/testing/renderScreen.ts';
import { identityHost, layout, type Screen, scrollTo, SIGN, VERIFY, watchToasts } from '../../../sign/shared/testing/signing.ts';

type Fn = (...args: unknown[]) => unknown;
const paperMock = real<Record<string, Fn>>('api/mock/fixtures/batchPaper');
const helperMock = real<{ resetHelperMock: () => void }>('api/mock/fixtures/helper');
const changeMock = real<{ lastMockChange: (id: number) => ChangeRequest | null; answerMockChange: Fn; undoMockAccept: Fn; setMockMySignature: Fn }>('api/mock/fixtures/change');
const assistantApi = real<{ setBatchSignDevState: (value: string) => boolean }>('api/assistant');
const changeApi = real<Record<string, Fn>>('api/change');
const contractApi = real<Record<string, Fn>>('api/contract');
const { useDevState } = real<{ useDevState: { setState: (state: object) => void } }>('store/devState');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');
const { sha256Hex } = real<{ sha256Hex: (bytes: Uint8Array) => string }>('lib/sha256');
const identityApi = real<Record<'startIdentityVerification', (...args: unknown[]) => Promise<unknown>>>('lib/identity');
const { getTestIdentityOpenId } = real<{ getTestIdentityOpenId: () => number }>('lib/testIdentity');
const session = real<{ sessionGeneration: () => number }>('lib/session');

const ROUTE = { path: 'features/helper/borrower/BatchSign/BatchSign', name: 'BatchSign' };
const [DOYUN, YUNA] = [1071, 1072];
const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
const HELPER = { how: 'dismissTo', to: '/(tabs)/helper' };
const BOTH = '원문 보고 두 장 서명하기';
const REST = '원문 보고 남은 한 장 서명하기';
const NEXT = '다음 원문 보기';
const PAPER = '제1조 (차용일과 지급)';
const FLAGS_OFF = { signUnavailable: false, signHashMismatch: false, signIdentityMismatch: false, signReplyLost: false, signRequestLost: false };

const originals = [paperMock, changeApi, contractApi, identityApi].map((module) => [module, { ...module }] as const);
type Client = InstanceType<typeof query.QueryClient>;
let clients: Client[] = [];
let stops: (() => void)[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  clients.push(client);
  return client;
};

type Sent = { contractId: number; version: number; docHash: string; identityVerificationId: string };
/** 보낸 서명을 차례로 모은다. 보내는 동안 다른 서명이 있으면 together 가 1 을 넘는다 */
function watchSigns(before?: (contractId: number) => void | Promise<void>) {
  const sent: Sent[] = [];
  const { mockSignBatchPaper } = paperMock;
  paperMock.mockSignBatchPaper = (...args: unknown[]) => {
    const contractId = args[0] as number;
    sent.push({ contractId, ...(args[1] as Omit<Sent, 'contractId'>) });
    void before?.(contractId);
    return mockSignBatchPaper(...args) as SignResult;
  };
  return sent;
}
const identity = (answer = true) => {
  const { host, stop } = identityHost(answer);
  stops.push(stop);
  return host;
};
const toasts = () => {
  const watching = watchToasts();
  stops.push(watching.stop);
  return watching.messages;
};

type SheetProps = { title: string; body: string; primary: { label: string; onPress: () => void; busy?: boolean }; secondary?: { label: string; onPress: () => void } };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const RETRY = '지금 서명을 마치지 못했어요';
/** 「다시 시도」가 뜨고, 앞 요청이 다 끝나 눌리는 때 */
const canRetry = (screen: Screen) => screen.until(() => sheet(screen)?.title === RETRY && !sheet(screen)?.primary.busy, 10_000);
/** 본인 확인 버튼이 눌리는 때(앞 요청이 다 끝남) */
const canVerify = (screen: Screen) => screen.until(() => screen.canPress(VERIFY));
const bubble = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title: string } | undefined)?.title;
const step = (screen: Screen) => (screen.parts('StepProgress')[0] as { current: number }).current;
const reason = (screen: Screen, text: string) => screen.has(text);

/** 개발 스위치(?devState=)로 상황을 연다. 시험은 실제 빌드(__DEV__ 거짓)로 돌므로 여기서만 켠다 */
function setScenario(value: string) {
  const env = globalThis as { __DEV__?: boolean };
  env.__DEV__ = true;
  assistantApi.setBatchSignDevState(value);
  env.__DEV__ = false;
}
const batchIdNow = () => changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
async function openAt(scenario = '7k-all', ready: (screen: Screen) => boolean = (screen) => Boolean(screen.canPress(BOTH)), client = newClient(), batchId?: number, platform: 'ios' | 'android' = 'ios') {
  setScenario(scenario);
  const screen = await openScreen(ROUTE, { batchId: batchId ?? batchIdNow() }, client, platform);
  assert.ok(await screen.until(() => ready(screen)), scenario);
  return { screen, client };
}
/** 열린 원문 한 장을 끝까지 읽고 label 버튼을 누른다 */
async function readPaper(screen: Screen, label: string) {
  assert.ok(await screen.until(() => screen.has(PAPER) && Boolean(screen.button(label))), label);
  await layout(screen);
  assert.equal(screen.canPress(label), false, '끝까지 읽기 전');
  await scrollTo(screen, 300);
  assert.equal(screen.canPress(label), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(label), true);
  await screen.press(label);
}
const onVerify = (screen: Screen) => screen.has('서명 저장 전에 본인 확인해요');
async function toVerify(screen: Screen) {
  await screen.press(BOTH);
  assert.ok(screen.has('원문 1/2, 도윤님'));
  await readPaper(screen, NEXT);
  assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님')));
  await readPaper(screen, SIGN);
  assert.ok(await screen.until(() => onVerify(screen)));
}
const left = (screen: Screen) => screen.until(() => screen.navigations.length > 0, 10_000);

test.afterEach(async () => {
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  for (const stop of stops) stop();
  stops = [];
  for (const [module, original] of originals) Object.assign(module, original);
  useDevState.setState(FLAGS_OFF);
  setCanGoBack(true);
  helperMock.resetHelperMock();
});

test('장 목록 → 원문 1/2 → 원문 2/2 → 본인 확인 한 번 → 한 장씩 차례로 저장 → 토스트와 홈. 두 번 눌러도 한 번만', async () => {
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen, client } = await openAt();
  assert.equal(bubble(screen), '새 차용증 두 장에\n서명해 주세요');
  assert.ok(await screen.until(() => screen.has('-0042-2') && screen.has('-0031-2')), '새 번호 둘');
  assert.equal(step(screen), 0);
  // 한 장이 보내지는 동안 다른 서명이 없다
  let most = 0;
  const stop = client.getMutationCache().subscribe(() => {
    most = Math.max(most, client.getMutationCache().getAll().filter((one) => one.state.status === 'pending').length);
  });
  await toVerify(screen);
  assert.equal(step(screen), 2);
  assert.ok((screen.parts('Row') as { title: string }[]).some((row) => row.title === '새 차용증 원문 두 장'));
  const verify = (screen.button(VERIFY) as { onPress: () => void }).onPress;
  await screen.run(() => {
    verify();
    verify();
  });
  assert.ok(await left(screen));
  stop();
  assert.equal(host.opened, 1, '인증은 한 번');
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA]);
  assert.equal(most, 1, '동시에 보내지 않는다');
  assert.equal(sent[0].identityVerificationId, sent[1].identityVerificationId);
  assert.deepEqual(Object.keys(sent[0]).sort(), ['contractId', 'docHash', 'identityVerificationId', 'version'], '손서명과 필수 확인은 없다');
  assert.notEqual(sent[0].docHash, sent[1].docHash, '장마다 제 지문');
  assert.deepEqual(screen.navigations, [HOME]);
  assert.deepEqual(messages, ['새 일정으로 바뀌었어요']);
  // 요청 기록에 인증 번호가 남지 않는다
  assert.equal(JSON.stringify(client.getMutationCache().getAll().map((one) => one.state.variables)).includes(sent[0].identityVerificationId), false);
});

test('뒤로: 본인 확인 → 원문 2 → 원문 1 → 장 목록 → 들어온 곳. 읽은 장은 다시 안 읽어도 된다', async () => {
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.run(() => void pressHardwareBack());
  assert.ok(screen.has('원문 2/2, 유나님'));
  assert.ok(await screen.until(() => screen.canPress(SIGN)), '읽은 장');
  await screen.run(() => void pressHardwareBack());
  assert.ok(screen.has('원문 1/2, 도윤님'));
  assert.ok(await screen.until(() => screen.canPress(NEXT)));
  await screen.run(() => void pressHardwareBack());
  assert.ok(screen.canPress(BOTH));
  assert.deepEqual(screen.navigations, []);
  await screen.run(() => void pressHardwareBack());
  assert.deepEqual((screen.navigations as { how: string }[]).map((one) => one.how), ['back']);
});

test('안드로이드: 본인인증 창이 떠 있을 때 뒤로 버튼은 창만 닫고 본인 확인 화면은 그대로다. 서명은 보내지 않는다', async () => {
  const sent = watchSigns();
  await openScreen({ path: 'features/auth/parts/TestIdentityWindow', name: 'TestIdentityWindow' }, {}, newClient(), 'android');
  const { screen } = await openAt(undefined, undefined, undefined, undefined, 'android');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.notEqual(getTestIdentityOpenId(), 0);
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(getTestIdentityOpenId(), 0);
  assert.ok(await screen.until(() => sheet(screen) !== undefined), '본인 확인 안 됨 알림');
  assert.ok(onVerify(screen));
  assert.deepEqual(screen.navigations, []);
  assert.equal(sent.length, 0);
});

test('들어온 곳이 없으면 뒤로는 도우미, 「나중에 하기」는 홈', async () => {
  setCanGoBack(false);
  const { screen } = await openAt();
  await screen.run(() => void pressHardwareBack());
  assert.deepEqual(screen.navigations, [HELPER]);
  await closeScreens();
  const { screen: again } = await openAt();
  await again.press('나중에 하기');
  assert.deepEqual(again.navigations, [HOME]);
});

test('한 장만 서명된 묶음을 다시 엶: 서명한 장은 「서명했어요」, 남은 장만 읽고 보낸다', async () => {
  const sent = watchSigns();
  identity();
  const { screen } = await openAt('7k-sign-one', (now) => now.canPress(REST));
  assert.equal(bubble(screen), '남은 한 장에\n서명해 주세요');
  assert.ok(screen.has('서명했어요'));
  await screen.press(REST);
  assert.ok(screen.has('유나님 약속'), '한 장이면 번호가 없다');
  await readPaper(screen, SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => one.contractId), [YUNA]);
  assert.deepEqual(screen.navigations, [HOME]);
});

test('둘째 장이 저장되지 않음: 약속을 먼저 읽고 멈춘다. 「다시 시도」는 같은 인증으로 둘째 장만', async () => {
  const sent = watchSigns();
  const host = identity();
  const { screen } = await openAt('7k-sign-fail');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  assert.ok(sheet(screen)?.body.startsWith('한 장은 서명했고, 남은 한 장은 아직이에요.'), sheet(screen)?.body);
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA], '저절로 다시 보내지 않는다');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA, YUNA]);
  assert.equal(new Set(sent.map((one) => one.identityVerificationId)).size, 1);
  assert.equal(host.opened, 1);
  assert.deepEqual(screen.navigations, [HOME]);
});

test('「다시 시도」가 떴는데 앞 요청이 아직 끝나지 않음: 버튼이 도는 동안은 눌러도 보내지 않고, 끝나면 한 번에 눌린다', async () => {
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt('7k-sign-fail');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await screen.run(() => void client.getMutationCache().build(client, { mutationKey: ['sign', 'request', YUNA], mutationFn: () => gate }).execute(undefined));
  assert.ok(await screen.until(() => sheet(screen)?.primary.busy === true));
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.wait(500);
  assert.equal(sent.length, 2);
  release();
  assert.ok(await canRetry(screen));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA, YUNA]);
});

test('둘째 장 결과를 모르는데 저장돼 있었음: 다시 보내지 않고 끝난다', async () => {
  const sent = watchSigns();
  identity();
  const { screen } = await openAt('7k-sign-lost');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(sent.length, 2);
  assert.deepEqual(screen.navigations, [HOME]);
});

test('첫 장 결과를 모르는데 저장돼 있었음: 읽어서 알아낸 뒤 남은 장으로 잇는다', async () => {
  const sent = watchSigns();
  const { mockSignBatchPaper } = paperMock;
  let lost = false;
  paperMock.mockSignBatchPaper = (...args) => {
    const result = mockSignBatchPaper(...args);
    if (lost) return result;
    lost = true;
    throw apiError('TIMEOUT', '', 0);
  };
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA]);
  assert.equal(host.opened, 1);
  assert.deepEqual(screen.navigations, [HOME]);
});

test('첫 장이 닿지 않음: 다음 장도 보내지 않고 멈춘다', async () => {
  const sent = watchSigns();
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  useDevState.setState({ signRequestLost: true });
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  assert.ok(sheet(screen)?.body.startsWith('서명이 아직 저장되지 않았어요.'));
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN]);
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.equal(sheet(screen), undefined);
  assert.deepEqual(screen.navigations, []);
});

test('첫 장을 보낸 뒤 약속을 다시 못 읽으면 둘째 장을 보내지 않고, 다시 읽히면 이어 간다', async () => {
  const { getContract } = contractApi;
  const sent = watchSigns((contractId) => {
    if (contractId === DOYUN) contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  });
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === '불러오지 못했어요', 10_000));
  await screen.wait(1_000);
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN]);
  contractApi.getContract = getContract;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA]);
});

test('인증 10분이 지났거나 본인이 아님: 새로 인증하고 남은 장만 보낸다', async () => {
  const sent = watchSigns();
  const host = identity();
  const { screen } = await openAt('7k-sign-late');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === '본인 확인이 안 됐어요', 10_000));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(onVerify(screen), '원문은 다시 안 읽는다');
  assert.ok(await canVerify(screen));
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 2);
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, YUNA, YUNA]);
  assert.notEqual(sent[1].identityVerificationId, sent[2].identityVerificationId);
});

test('인증을 취소하면 아무것도 보내지 않는다', async () => {
  const sent = watchSigns();
  identity(false);
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  await screen.wait(500);
  assert.deepEqual(sent, []);
  assert.deepEqual(screen.navigations, []);
});

test('서버가 지문이 다르다고 함: 그 장부터 다시 끝까지 읽어야 하고, 새 인증을 받는다', async () => {
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  useDevState.setState({ signHashMismatch: true });
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('원문 1/2, 도윤님'), 10_000));
  assert.deepEqual(messages, ['원문이 바뀌었어요']);
  assert.equal(sent.length, 1);
  useDevState.setState({ signHashMismatch: false });
  await readPaper(screen, NEXT);
  await readPaper(screen, SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 2);
  assert.deepEqual(sent.map((one) => one.contractId), [DOYUN, DOYUN, YUNA]);
});

test('본인 확인을 앞두고 둘째 장 원문이 바뀜: 첫 장은 두고 둘째 장부터 다시 읽는다', async () => {
  const { screen, client } = await openAt();
  await toVerify(screen);
  const { getChangePaper, fetchChangePaperBytes } = changeApi;
  const bytes = new TextEncoder().encode('바뀐 원문');
  changeApi.getChangePaper = async (...args) => ({ ...((await getChangePaper(...args)) as object), ...(args[0] === YUNA && { docHash: sha256Hex(bytes) }) });
  changeApi.fetchChangePaperBytes = async (...args) => (args[0] === YUNA ? bytes : fetchChangePaperBytes(...args));
  await screen.run(() => client.refetchQueries({ queryKey: ['changePaper'] }));
  assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님')));
  assert.equal(screen.canPress(SIGN), false);
  await screen.run(() => void pressHardwareBack());
  assert.ok(await screen.until(() => screen.canPress(NEXT)), '첫 장은 읽은 그대로');
});

test('서명 기한이 지나 묶음이 끝나면 보내던 것을 멈추고 도우미(7l)로', async () => {
  const sent = watchSigns();
  identity();
  const { screen } = await openAt('7k-sign-expired');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(sent.length, 1);
  assert.deepEqual(screen.navigations, [HELPER]);
});

test('보내는 순간 남은 돈이 바뀜: 까닭을 먼저 말하고 확인하면 도우미로', async () => {
  identity();
  const { screen } = await openAt('7k-sign-balance');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen) !== undefined, 10_000));
  assert.deepEqual(screen.navigations, []);
  assert.equal(sheet(screen)?.primary.label, '확인');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.deepEqual(screen.navigations, [HELPER]);
});

test('상대가 수락을 취소하면 장 목록으로 돌아와 버튼을 막고 진행 상황으로 가는 길을 준다', async () => {
  identity();
  const { screen } = await openAt('7k-sign-undo');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => Boolean(screen.button('진행 상황 보기')), 10_000));
  assert.equal(screen.canPress(BOTH), false);
  assert.ok(reason(screen, '도윤님 답을 기다리고 있어요'));
  await screen.press('진행 상황 보기');
  assert.deepEqual(screen.navigations, [HELPER]);
});

test('상대 서명이 아직이면 서명할 수 없다', async () => {
  const { screen } = await openAt('7k-wait-sign', (now) => Boolean(now.button('진행 상황 보기')));
  assert.equal(screen.canPress(BOTH), false);
  assert.ok(reason(screen, '유나님 서명을 기다리고 있어요'));
});

test('갚기 결과를 기다리는 중이면 7k a3 와 같은 안내, 나머지 장도 보내지 않는다', async () => {
  const sent = watchSigns();
  identity();
  const { screen } = await openAt('7k-a3');
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === '결과를 기다리는 갚기가 있어요', 10_000));
  assert.equal(sent.length, 1);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.equal(sheet(screen), undefined);
  assert.deepEqual(screen.navigations, []);
});

test('볼 수 없는 묶음: 번호가 이상함, 없음, 내 묶음이 아님, 빌려준 사람', async () => {
  const cannot = (screen: Screen) => sheet(screen)?.title === '이 약속을 볼 수 없어요';
  const bad = await openScreen(ROUTE, { batchId: undefined }, newClient());
  assert.ok(await bad.until(() => cannot(bad)));
  await closeScreens();
  const { getChangeBatch } = changeApi;
  for (const code of ['BATCH_NOT_FOUND', 'NOT_PARTY']) {
    changeApi.getChangeBatch = () => Promise.reject(apiError(code, '', code === 'NOT_PARTY' ? 403 : 404));
    await openAt('7k-all', cannot);
    await closeScreens();
    helperMock.resetHelperMock();
  }
  changeApi.getChangeBatch = getChangeBatch;
  const { getContract } = contractApi;
  contractApi.getContract = async (...args) => ({ ...((await getContract(...args)) as object), myRole: 'LENDER' });
  await openAt('7k-all', cannot);
});

test('처음부터 못 읽으면 다시 불러오기, 이미 끝난 묶음이면 알림 없이 도우미로', async () => {
  const { getChangeBatch } = changeApi;
  changeApi.getChangeBatch = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  const { screen } = await openAt('7k-all', (now) => sheet(now)?.title === '약속을 불러오지 못했어요');
  changeApi.getChangeBatch = getChangeBatch;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.canPress(BOTH)));
  await closeScreens();
  helperMock.resetHelperMock();
  setScenario('7k-all');
  const batchId = batchIdNow();
  changeApi.getChangeBatch = async (...args) => ({ ...((await getChangeBatch(...args)) as ChangeBatch), status: 'CANCELLED', endReason: 'SCHEDULE_CHANGED' });
  const ended = await openScreen(ROUTE, { batchId }, newClient());
  assert.ok(await left(ended));
  assert.deepEqual(ended.navigations, [HELPER]);
});

test('첫 장을 보내는 사이 화면을 떠나면 둘째 장을 보내지 않는다', async () => {
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const sent = watchSigns();
  const { getContract } = contractApi;
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  contractApi.getContract = async (...args) => {
    await gate;
    return getContract(...args);
  };
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sent.length === 1));
  await screen.close();
  release();
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  assert.equal(sent.length, 1);
});

test('첫 장을 보내는 사이 계정이 바뀌면 둘째 장을 보내지 않는다', async () => {
  const { sessionGeneration } = session;
  const sent = watchSigns(() => {
    session.sessionGeneration = () => sessionGeneration() + 1;
  });
  stops.push(() => void (session.sessionGeneration = sessionGeneration));
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sent.length === 1));
  await screen.wait(1_500);
  assert.equal(sent.length, 1);
});

// ─── 보내기 직전 확인 ─────────────────────────────────────

const REREAD = '불러오지 못했어요';
const AT = '2027-02-21T03:00:00Z';
const ids = (sent: Sent[]) => sent.map((one) => one.contractId);
/** 다른 기기에서 내가 서명함 */
const signElsewhere = (contractId: number) => changeMock.setMockMySignature(contractId, { role: 'BORROWER', signedAt: AT });
const refetchAll = (screen: Screen, client: Client) => screen.run(() => client.refetchQueries());
/** 상대가 수락을 취소했다가 다시 수락한다(다시 읽기 사이라 화면은 취소를 못 봄) */
const acceptAgain = (contractId: number) => {
  const changeId = changeMock.lastMockChange(contractId)?.changeId;
  changeMock.undoMockAccept(changeId);
  changeMock.answerMockChange(changeId, 'ACCEPTED', AT);
};
/** 다음 서명 한 번: 저장하고(save) 응답 대신 오류를 준다 */
function failOnce(code: string, save: boolean, also?: () => void) {
  const { mockSignBatchPaper } = paperMock;
  let failed = false;
  paperMock.mockSignBatchPaper = (...args) => {
    if (failed) return mockSignBatchPaper(...args);
    failed = true;
    if (save) mockSignBatchPaper(...args);
    also?.();
    throw apiError(code, '', code === 'TIMEOUT' ? 0 : 409);
  };
}

test('첫 장은 저장됐는데 응답도 약속 다시 읽기도 실패: 「다시 불러오기」가 되면 알림창 없이 둘째 장으로 잇는다', async () => {
  const { getContract } = contractApi;
  failOnce('TIMEOUT', true, () => (contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0))));
  const sent = watchSigns();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === REREAD, 10_000));
  contractApi.getContract = getContract;
  let asked = false;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(
    await screen.until(() => {
      asked ||= sheet(screen)?.title === RETRY;
      return screen.navigations.length > 0;
    }, 10_000),
  );
  assert.equal(asked, false, '저장된 것을 알았으면 묻지 않는다');
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
  assert.equal(host.opened, 1);
});

test('첫 장이 닿지 않았고 약속도 못 읽음: 다시 읽혀 서명 전이면 그때 「다시 시도」를 묻고, 같은 장부터 보낸다', async () => {
  const { getContract } = contractApi;
  failOnce('TIMEOUT', false, () => (contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0))));
  const sent = watchSigns();
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === REREAD, 10_000));
  contractApi.getContract = getContract;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await canRetry(screen));
  assert.deepEqual(ids(sent), [DOYUN]);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await left(screen));
  assert.deepEqual(ids(sent), [DOYUN, DOYUN, YUNA]);
});

test('「다시 시도」를 띄운 사이 첫 장이 저장됨: 누르면 먼저 읽고, 저장된 장은 보내지 않는다', async () => {
  failOnce('TIMEOUT', false);
  const sent = watchSigns();
  identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  signElsewhere(DOYUN);
  const retry = sheet(screen)?.primary.onPress;
  await screen.run(() => {
    retry?.();
    retry?.();
  });
  assert.ok(await left(screen));
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
});

test('「다시 시도」를 눌렀는데 약속을 못 읽으면 보내지 않는다. 「닫기」 뒤 새로 인증해도 먼저 읽는다', async () => {
  const { getContract } = contractApi;
  failOnce('TIMEOUT', false);
  const sent = watchSigns();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === REREAD, 10_000));
  assert.deepEqual(ids(sent), [DOYUN]);
  contractApi.getContract = getContract;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await canRetry(screen));
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  // 인증 창을 여는 사이 서버에 늦게 저장됨
  signElsewhere(DOYUN);
  assert.ok(await canVerify(screen));
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 2);
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
});

test('본인 확인을 앞두고 첫 장이 다른 기기에서 서명됨: 장 수가 줄고 남은 장만 보낸다', async () => {
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  signElsewhere(DOYUN);
  await refetchAll(screen, client);
  const titles = () => (screen.parts('Row') as { title: string }[]).map((row) => row.title);
  assert.ok(await screen.until(() => titles().includes('새 차용증 원문')), titles().join());
  assert.equal(onVerify(screen), true);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.deepEqual(ids(sent), [YUNA]);
});

test('인증 창이 떠 있는 사이 첫 장이 다른 기기에서 서명됨: 저장된 장은 보내지 않는다', async () => {
  const sent = watchSigns();
  const { screen, client } = await openAt();
  const { host, stop } = identityHost(true);
  stops.push(stop);
  await toVerify(screen);
  const { startIdentityVerification } = identityApi;
  identityApi.startIdentityVerification = async (...args) => {
    const outcome = await startIdentityVerification(...args);
    signElsewhere(DOYUN);
    await client.refetchQueries({ queryKey: ['contracts', 'detail', DOYUN] });
    return outcome;
  };
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 1);
  assert.deepEqual(ids(sent), [YUNA]);
});

test('본인 확인을 앞두고 이미 서명한 장의 새 차용증이 다시 생김: 보내지 않고 안 읽은 그 장부터 읽는다', async () => {
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen, client } = await openAt('7k-sign-one', (now) => now.canPress(REST));
  await screen.press(REST);
  await readPaper(screen, SIGN);
  assert.ok(onVerify(screen));
  acceptAgain(DOYUN);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => screen.has('원문 1/2, 도윤님')));
  assert.deepEqual(messages, ['원문이 바뀌었어요']);
  await readPaper(screen, NEXT);
  // 둘째 장은 읽은 그대로
  assert.ok(await screen.until(() => screen.canPress(SIGN)));
  await screen.press(SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 1);
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
});

test('서버가 이미 서명했다고 하는데 상세는 계속 내 차례: 그 장을 또 보내지 않고 남은 장으로 잇는다', async () => {
  failOnce('ALREADY_SIGNED', false);
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => bubble(screen) === '새 일정으로\n바꾸고 있어요', 10_000));
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
  assert.equal(screen.button(BOTH) ?? screen.button(REST), undefined, '서명 버튼이 없다');
  assert.equal(sheet(screen), undefined);
  // 그 약속의 수락이 취소됐다가 다시 수락되면 새 차용증이라 다시 서명한다
  acceptAgain(DOYUN);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => screen.canPress(REST)));
  await screen.press(REST);
  assert.ok(screen.has('도윤님 약속'));
});

test('첫 장이 INVALID_STATE 인데 실은 이미 서명돼 있고 상세만 늦음: 다시 읽어 안 뒤 같은 인증으로 남은 장만 보낸다', async () => {
  failOnce('INVALID_STATE', false, () => void setTimeout(() => signElsewhere(DOYUN), 1_000));
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
  assert.equal(host.opened, 1);
  assert.equal(messages.length, 1, '끝난 뒤 토스트뿐');
});

test('첫 장이 INVALID_STATE 이고 다시 읽어도 내 서명이 없음: 서명한 것으로 보지 않고 다음 장도 보내지 않는다', async () => {
  failOnce('INVALID_STATE', false);
  const sent = watchSigns();
  const messages = toasts();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => messages.length === 1 && screen.canPress(VERIFY), 10_000));
  await screen.wait(500);
  assert.deepEqual(ids(sent), [DOYUN]);
  assert.deepEqual(screen.navigations, []);
  assert.equal(client.getQueryData(['sign', 'saved', DOYUN]), undefined);
});

test('인증 창이 떠 있는 사이 계정이 바뀌면 첫 장도 보내지 않는다. 「다시 시도」도 같다', async () => {
  const { sessionGeneration } = session;
  stops.push(() => void (session.sessionGeneration = sessionGeneration));
  const sent = watchSigns();
  const { host, stop } = identityHost(true);
  stops.push(stop);
  const { startIdentityVerification } = identityApi;
  const { screen } = await openAt();
  await toVerify(screen);
  let changed = false;
  identityApi.startIdentityVerification = async (...args) => {
    const outcome = await startIdentityVerification(...args);
    session.sessionGeneration = () => sessionGeneration() + 1;
    changed = true;
    return outcome;
  };
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => changed));
  await screen.wait(1_500);
  assert.equal(host.opened, 1);
  assert.deepEqual(sent, []);

  session.sessionGeneration = sessionGeneration;
  identityApi.startIdentityVerification = startIdentityVerification;
  useDevState.setState({ signRequestLost: true });
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  session.sessionGeneration = () => sessionGeneration() + 1;
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.wait(1_000);
  assert.deepEqual(ids(sent), [DOYUN]);
  assert.equal(sheet(screen), undefined);
});

/** 서명은 저장됐는데 상세가 늦어 아직 내 차례라고 함(7k-all 의 도윤님) */
const lateDetail = (over: (detail: { pendingChange: object }) => object = () => ({})) => {
  const { getContract } = contractApi;
  contractApi.getContract = async (...args) => {
    const detail = (await getContract(...args)) as { pendingChange: object };
    return args[0] === DOYUN ? { ...detail, myAction: 'SIGN_CHANGE', document: undefined, ...over(detail) } : detail;
  };
  return () => void (contractApi.getContract = getContract);
};

test('첫 장을 보낸 뒤 응답을 받기 전에 상대가 취소하고 다시 수락함: 새 장을 서명한 것으로 보지 않고, 다시 읽고 새로 서명할 수 있다', async () => {
  const { mockSignBatchPaper } = paperMock;
  let again = false;
  paperMock.mockSignBatchPaper = (...args) => {
    const result = mockSignBatchPaper(...args);
    if (!again) acceptAgain(DOYUN);
    again = true;
    return result;
  };
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('원문 1/2, 도윤님'), 10_000), bubble(screen));
  assert.deepEqual(ids(sent), [DOYUN], '둘째 장도 보내지 않는다');
  assert.deepEqual(messages, ['원문이 바뀌었어요']);
  await readPaper(screen, NEXT);
  await readPaper(screen, SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 2);
  assert.deepEqual(ids(sent), [DOYUN, DOYUN, YUNA]);
});

test('서버가 수락한 때를 주지 않으면 저장 기억을 남기지 않는다: 상세가 늦으면 또 보내지 않고 서명 버튼으로 돌아온다', async () => {
  const stop = lateDetail(({ pendingChange }) => ({ pendingChange: { ...pendingChange, answeredAt: undefined } }));
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('원문 1/2, 도윤님'), 10_000));
  await screen.wait(500);
  assert.deepEqual(ids(sent), [DOYUN]);
  assert.equal(client.getQueryData(['sign', 'saved', DOYUN]), undefined);
  stop();
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => screen.canPress(REST)), '상세가 따라오면 남은 장만');
});

test('본인 확인을 앞두고 읽은 장이 다시 수락됨(판 번호는 같음): 보내지 않고 그 장의 원문부터. 다른 장은 읽은 그대로', async () => {
  const sent = watchSigns();
  const messages = toasts();
  const host = identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  acceptAgain(YUNA);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님')));
  assert.deepEqual(messages, ['원문이 바뀌었어요']);
  assert.deepEqual(sent, []);
  await readPaper(screen, SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.equal(host.opened, 1);
  assert.deepEqual(ids(sent), [DOYUN, YUNA]);
});

test('본인 확인에서 다시 수락됨: 옛 원문은 바로 감추고 새 지문의 원문을 보여 주며, 그 지문에 서명한다', async () => {
  const paperHash = (from: Client) => (from.getQueryData(['changePaper', YUNA, 2]) as { docHash: string } | undefined)?.docHash;
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  const before = paperHash(client);
  acceptAgain(YUNA);
  const { getChangePaper } = changeApi;
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  changeApi.getChangePaper = async (...args) => {
    await gate;
    return getChangePaper(...args);
  };
  await screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'detail', YUNA] }));
  assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님') && screen.has('원문을 불러오는 중이에요')));
  assert.equal(screen.has(PAPER), false, '받는 동안 옛 원문을 읽을 수 없다');
  release();
  assert.ok(await screen.until(() => screen.has(PAPER)));
  const after = paperHash(client);
  assert.ok(before && after && before !== after);
  await readPaper(screen, SIGN);
  await screen.press(VERIFY);
  assert.ok(await left(screen));
  assert.deepEqual(sent.map((one) => [one.contractId, one.docHash === after]), [[DOYUN, false], [YUNA, true]]);
});

test('다시 수락된 장의 원문을 받지 못함: 옛 원문 대신 「다시 받기」, 받으면 처음부터 읽는다', async () => {
  const { screen, client } = await openAt();
  await toVerify(screen);
  acceptAgain(YUNA);
  const { getChangePaper } = changeApi;
  changeApi.getChangePaper = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  await screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'detail', YUNA] }));
  assert.ok(await screen.until(() => screen.has('원문을 받지 못했어요')));
  assert.equal(screen.has(PAPER), false);
  assert.equal(screen.canPress(SIGN), false);
  changeApi.getChangePaper = getChangePaper;
  await screen.press('다시 받기');
  await readPaper(screen, SIGN);
  assert.ok(await screen.until(() => onVerify(screen)));
});

test('인증 창이 떠 있는 사이 읽은 장이 다시 수락됨: 보내지 않고 원문부터', async () => {
  const sent = watchSigns();
  const { screen, client } = await openAt();
  const { stop } = identityHost(true);
  stops.push(stop);
  await toVerify(screen);
  const { startIdentityVerification } = identityApi;
  identityApi.startIdentityVerification = async (...args) => {
    const outcome = await startIdentityVerification(...args);
    acceptAgain(DOYUN);
    await client.refetchQueries({ queryKey: ['contracts', 'detail', DOYUN] });
    return outcome;
  };
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('원문 1/2, 도윤님') && !screen.canPress(NEXT)), '끝까지 다시 읽어야 한다');
  assert.deepEqual(sent, []);
});

// 상세만 새로 읽히면 원문은 이 화면이 다시 받는다. 원문까지 함께 읽히면 지문과 수락한 때가 따로 바뀌어 보인다
for (const [what, queryKey] of [['상세만 읽힘', ['contracts', 'detail', DOYUN]], ['원문도 읽힘', []]] as const)
  test(`원문을 다 읽고 다음으로 가기 전에 그 장이 다시 수락됨(${what}): 토스트를 한 번 띄우고 처음부터`, async () => {
    const messages = toasts();
    const { screen, client } = await openAt();
    await screen.press(BOTH);
    assert.ok(await screen.until(() => screen.has(PAPER)));
    await layout(screen);
    await scrollTo(screen, 2_000);
    assert.equal(screen.canPress(NEXT), true);
    acceptAgain(DOYUN);
    const { getChangePaper } = changeApi;
    let papers = 0;
    changeApi.getChangePaper = (...args) => {
      if (args[0] === DOYUN) papers += 1;
      return getChangePaper(...args);
    };
    await screen.run(() => client.refetchQueries({ queryKey }));
    assert.ok(await screen.until(() => messages.length > 0));
    await readPaper(screen, NEXT);
    assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님')));
    assert.ok(papers > 0, '원문을 다시 받는다');
    assert.deepEqual(messages, ['원문이 바뀌었어요']);
  });

for (const code of ['성공', 'ALREADY_SIGNED'])
  test(`보낸 직후 화면을 나가도 저장 기억은 남는다(${code}): 다시 열면 상세가 늦어도 남은 장만. 이동과 토스트, 둘째 장은 없다`, async () => {
    const undo = lateDetail();
    if (code !== '성공') failOnce(code, true);
    const sent = watchSigns();
    const messages = toasts();
    identity();
    const { screen, client } = await openAt();
    await toVerify(screen);
    await screen.press(VERIFY);
    assert.ok(await screen.until(() => sent.length === 1));
    await screen.close();
    for (let i = 0; i < 60 && client.isMutating() > 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.deepEqual(ids(sent), [DOYUN]);
    assert.deepEqual(messages, []);
    const again = await openScreen(ROUTE, { batchId: batchIdNow() }, client);
    assert.ok(await again.until(() => again.canPress(REST)), bubble(again));
    assert.deepEqual(again.navigations, []);
    undo();
  });

test('보낸 직후 화면을 나가고 계정도 바뀌면 저장 기억을 남기지 않는다', async () => {
  const { sessionGeneration } = session;
  stops.push(() => void (session.sessionGeneration = sessionGeneration));
  lateDetail();
  const sent = watchSigns();
  identity();
  const { screen, client } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sent.length === 1));
  await screen.close();
  session.sessionGeneration = () => sessionGeneration() + 1;
  for (let i = 0; i < 60 && client.isMutating() > 0; i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(client.getQueryData(['sign', 'saved', DOYUN]), undefined);
});

/** 결과를 모른 채 「닫기」를 누르고 새로 인증했는데, 먼저 읽기가 실패한 데까지 */
async function heldPass() {
  const { getContract } = contractApi;
  failOnce('TIMEOUT', false);
  const sent = watchSigns();
  const host = identity();
  const { screen } = await openAt();
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await canRetry(screen));
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.ok(await canVerify(screen));
  contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => sheet(screen)?.title === REREAD, 10_000));
  assert.equal(host.opened, 2);
  assert.deepEqual(ids(sent), [DOYUN], '못 읽으면 보내지 않는다');
  const reread = async () => {
    contractApi.getContract = getContract;
    await screen.run(() => sheet(screen)?.primary.onPress());
  };
  return { screen, sent, host, reread };
}

test('「닫기」 뒤 새 인증을 했는데 먼저 읽기가 실패함: 다시 읽히면 그 인증으로 잇는다', async () => {
  const { screen, sent, host, reread } = await heldPass();
  await reread();
  assert.ok(await left(screen));
  assert.equal(host.opened, 2, '또 인증하지 않는다');
  assert.deepEqual(ids(sent), [DOYUN, DOYUN, YUNA]);
  assert.notEqual(sent[0].identityVerificationId, sent[1].identityVerificationId);
  assert.equal(sent[1].identityVerificationId, sent[2].identityVerificationId);
});

test('못 읽는 사이 인증 10분이 지났거나 계정이 바뀌면 그 인증을 쓰지 않는다', async () => {
  const { sessionGeneration } = session;
  const { now } = Date;
  stops.push(() => {
    session.sessionGeneration = sessionGeneration;
    Date.now = now;
  });
  for (const change of [() => void (Date.now = () => now() + 10 * 60_000), () => void (session.sessionGeneration = () => sessionGeneration() + 1)]) {
    const { screen, sent, reread } = await heldPass();
    change();
    await reread();
    assert.ok(await screen.until(() => sheet(screen) === undefined && screen.canPress(VERIFY)));
    await screen.wait(500);
    assert.deepEqual(ids(sent), [DOYUN]);
    Date.now = now;
    session.sessionGeneration = sessionGeneration;
    await closeScreens();
    for (const [module, original] of originals) Object.assign(module, original);
    helperMock.resetHelperMock();
  }
});

for (const [name, api, method, code] of [
  ['묶음', changeApi, 'getChangeBatch', 'NOT_PARTY'],
  ['없어진 묶음', changeApi, 'getChangeBatch', 'BATCH_NOT_FOUND'],
  ['약속 상세', contractApi, 'getContract', 'NOT_PARTY'],
] as const) {
  test(`보는 사이 볼 수 없게 됨(${name}): 그 뒤 다시 읽기가 통신 오류로 끝나도 장 목록과 서명 버튼이 되살아나지 않고, 새로 읽히면 다시 보인다`, async () => {
    const { screen, client } = await openAt();
    const hiddenNow = () => sheet(screen)?.title === '이 약속을 볼 수 없어요' && screen.button(BOTH) === undefined && !screen.has('유나님');
    const read = api[method];
    // 약속 상세는 두 약속 가운데 한 약속만 막는다
    const fail = (error: Error) => {
      api[method] = (...args) => (method === 'getContract' && args[0] !== YUNA ? read(...args) : Promise.reject(error));
    };
    fail(apiError(code, '', code === 'NOT_PARTY' ? 403 : 404));
    await refetchAll(screen, client);
    assert.ok(await screen.until(hiddenNow));
    // 여러 번 끊겨도 그대로. 다시 읽는 도중에도 되살아나지 않는다
    fail(apiError('NETWORK_ERROR', '', 0));
    const seen: boolean[] = [];
    for (let i = 0; i < 2; i += 1) {
      await refetchAll(screen, client);
      await screen.until(() => {
        seen.push(hiddenNow());
        return false;
      }, 700);
    }
    assert.ok(!seen.includes(false));
    api[method] = read;
    await refetchAll(screen, client);
    assert.ok(await screen.until(() => screen.canPress(BOTH) && sheet(screen) === undefined));
  });
}

test('볼 수 없는 채 화면을 떠나면 그 약속과 묶음의 옛 내용을 저장소에서 지운다. 볼 수 있던 약속은 둔다', async () => {
  const { screen, client } = await openAt();
  const keep = (id: number) => client.getQueryData(['contracts', 'detail', id]) !== undefined;
  assert.deepEqual([keep(DOYUN), keep(YUNA)], [true, true]);
  const { getContract } = contractApi;
  contractApi.getContract = (...args) => (args[0] === YUNA ? Promise.reject(apiError('NOT_PARTY', '', 403)) : getContract(...args));
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => sheet(screen)?.title === '이 약속을 볼 수 없어요'));
  await screen.close();
  assert.deepEqual([keep(DOYUN), keep(YUNA)], [true, false]);
});

test('묶음이 끝난 뒤에는 약속 상세가 볼 수 없음이어도 「볼 수 없어요」로 덮지 않고 할 일(7l 로 가기)을 한다', async () => {
  const { screen, client } = await openAt();
  changeMock.answerMockChange(changeMock.lastMockChange(YUNA)?.changeId, 'EXPIRED', AT, { endReason: 'SIGN_EXPIRED' });
  contractApi.getContract = () => new Promise((_resolve, reject) => setTimeout(() => reject(apiError('NOT_PARTY', '', 403)), 600));
  await refetchAll(screen, client);
  assert.ok(await left(screen));
  await screen.wait(800);
  assert.equal(sheet(screen)?.title === '이 약속을 볼 수 없어요', false);
});

for (const end of ['새로 읽힘', '묶음이 끝남'] as const) {
  test(`상대 서명을 기다리다 한 약속을 볼 수 없게 되고 묶음은 모두 서명함으로 바뀜(아직 모름): 장 목록이 되살아나지 않고, ${end}이면 풀린다`, async () => {
    const { getChangeBatch } = changeApi;
    const { getContract } = contractApi;
    const { screen, client } = await openAt('7k-wait-sign', (now) => Boolean(now.button('진행 상황 보기')));
    const hiddenNow = () => sheet(screen)?.title === '이 약속을 볼 수 없어요' && !screen.has('유나님');
    const fail = (error: Error) => {
      contractApi.getContract = (...args) => (args[0] === YUNA ? Promise.reject(error) : getContract(...args));
    };
    fail(apiError('NOT_PARTY', '', 403));
    await refetchAll(screen, client);
    assert.ok(await screen.until(hiddenNow));
    // 유나님 상세는 옛것(기다림)이라 내 차례인지 알 수 없다. 거부가 이어지든 통신이 끊기든 감춘 그대로
    changeApi.getChangeBatch = async (...args) => {
      const batch = (await getChangeBatch(...args)) as ChangeBatch;
      return { ...batch, items: batch.items.map((one) => ({ ...one, signed: true })) };
    };
    const seen: boolean[] = [];
    for (const error of [apiError('NOT_PARTY', '', 403), apiError('NETWORK_ERROR', '', 0)]) {
      fail(error);
      await refetchAll(screen, client);
      await screen.until(() => {
        seen.push(hiddenNow());
        return false;
      }, 1_000);
    }
    assert.ok(!seen.includes(false));
    if (end === '묶음이 끝남') {
      changeApi.getChangeBatch = getChangeBatch;
      changeMock.answerMockChange(changeMock.lastMockChange(YUNA)?.changeId, 'EXPIRED', AT, { endReason: 'SIGN_EXPIRED' });
      await refetchAll(screen, client);
      assert.ok(await left(screen));
      assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/helper' }]);
      return assert.equal(sheet(screen), undefined);
    }
    contractApi.getContract = async (...args) => ({ ...((await getContract(...args)) as object), myAction: 'SIGN_CHANGE' });
    await refetchAll(screen, client);
    assert.ok(await screen.until(() => screen.canPress(BOTH) && sheet(screen) === undefined));
  });
}

// ─── 기다림과 모름 ───────────────────────────────────────

test('상대가 모두 서명한 것을 막 봄: 그 전에 읽은 「기다림」을 내 서명으로 짐작하지 않고, 바로 다시 읽어 내 차례를 안다', async () => {
  const { getChangeBatch } = changeApi;
  const { getContract } = contractApi;
  const { screen, client } = await openAt('7k-wait-sign', (now) => Boolean(now.button('진행 상황 보기')));
  assert.equal(bubble(screen), '서명을\n기다려요');
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const reads: unknown[] = [];
  contractApi.getContract = async (...args) => {
    reads.push(args[0]);
    await gate;
    return { ...((await getContract(...args)) as object), myAction: 'SIGN_CHANGE' };
  };
  changeApi.getChangeBatch = async (...args) => {
    const batch = (await getChangeBatch(...args)) as ChangeBatch;
    return { ...batch, items: batch.items.map((one) => ({ ...one, signed: true })) };
  };
  await screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'changeBatch'] }));
  assert.ok(await screen.until(() => bubble(screen) === '최신 내용을\n확인하고 있어요'), bubble(screen));
  assert.deepEqual(reads, [YUNA], '5초를 기다리지 않고, 모르는 약속만 바로 다시 읽는다');
  assert.equal(screen.has('서명했어요'), false);
  assert.equal(screen.canPress(BOTH), false);
  release();
  assert.ok(await screen.until(() => screen.canPress(BOTH)));
});

test('한 장을 서명한 뒤 다른 분이 수락을 취소함: 서명한 장은 그대로, 그분 답을 기다린다. 다시 수락하면 남은 장만', async () => {
  const { screen, client } = await openAt('7k-sign-one', (now) => now.canPress(REST));
  changeMock.undoMockAccept(changeMock.lastMockChange(YUNA)?.changeId);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  assert.ok(screen.has('서명했어요') && screen.has('유나님 답을 기다리고 있어요'));
  assert.equal(screen.has('내 차례'), false);
  assert.equal(screen.canPress(REST), false);
  changeMock.answerMockChange(changeMock.lastMockChange(YUNA)?.changeId, 'ACCEPTED', AT);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => screen.canPress(REST)));
  assert.equal(bubble(screen), '남은 한 장에\n서명해 주세요');
});

test('원문을 읽는 도중 서버 원문이 바뀜: 7m 과 같은 토스트를 띄우고 그 장을 처음부터 읽는다', async () => {
  const messages = toasts();
  const { screen, client } = await openAt();
  await screen.press(BOTH);
  assert.ok(await screen.until(() => screen.has(PAPER)));
  await layout(screen);
  await scrollTo(screen, 300);
  const { getChangePaper, fetchChangePaperBytes } = changeApi;
  const bytes = new TextEncoder().encode('바뀐 원문');
  changeApi.getChangePaper = async (...args) => ({ ...((await getChangePaper(...args)) as object), ...(args[0] === DOYUN && { docHash: sha256Hex(bytes) }) });
  changeApi.fetchChangePaperBytes = async (...args) => (args[0] === DOYUN ? bytes : fetchChangePaperBytes(...args));
  await screen.run(() => client.refetchQueries({ queryKey: ['changePaper'] }));
  assert.ok(await screen.until(() => messages.length > 0));
  await readPaper(screen, NEXT);
  assert.ok(await screen.until(() => screen.has('원문 2/2, 유나님')));
  assert.deepEqual(messages, ['원문이 바뀌었어요']);
});
