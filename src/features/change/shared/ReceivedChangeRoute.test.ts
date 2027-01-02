// 받은 변경 요청 주소와 7m 묶음 조정 요청 받기를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(18번)
// 수락, 거절, 서명은 되돌리기 어려워 몇 번 보내는지, 결과를 모를 때 다시 보내지 않는지, 무엇을 보내는지를 본다.
// 글과 상태 고르기는 domain/bundleReceived.test.ts, 목업 처리는 fixtures/bundleReceived.test.ts 가 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as BundleReceivedMock from '../../../api/mock/fixtures/bundleReceived.ts';
import type { ChangeRequest, Contract, DocumentList, InstallmentList } from '../../../types/index.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';
import { identityHost, layout, type Screen, scrollTo, SIGN, VERIFY, watchToasts } from '../../sign/shared/testing/signing.ts';

type Fn = (...args: unknown[]) => unknown;
const receivedMock = real<typeof BundleReceivedMock & Record<string, Fn>>('api/mock/fixtures/bundleReceived');
const changeMock = real<{
  lastMockChange: (contractId: number) => ChangeRequest | null;
  putMockChange: (contractId: number, change: ChangeRequest) => void;
  editMockChange: (changeId: number, patch: Partial<ChangeRequest>) => void;
  withMockChangeDocuments: Fn;
  withMockChanges: Fn;
  mockChangeHistory: Fn;
}>('api/mock/fixtures/change');
const { rejectedToast } = real<{ rejectedToast: { message: string } }>('domain/bundleReceived');
const changeApi = real<Record<string, Fn>>('api/change');
const signApi = real<Record<string, Fn>>('api/sign');
const contractApi = real<Record<string, Fn>>('api/contract');
const { useDevState } = real<{ useDevState: { setState: (state: object) => void } }>('store/devState');
const { contractKeys } = real<{ contractKeys: { installments: (id: number) => readonly unknown[] } }>('api/contract');
const { documentKeys } = real<{ documentKeys: { list: (id: number) => readonly unknown[] } }>('api/document');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');

const ROUTE = { path: 'features/change/shared/ReceivedChangeRoute', name: 'ReceivedChangeRoute' };
const DETAIL_ROUTE = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const { RECEIVED_CONTRACT_ID: ID, RECEIVED_CHANGE_ID: CHANGE, setReceivedScenario } = receivedMock;
const DETAIL = { pathname: '/contract/[id]', params: { id: String(ID) } };
const LEAVE = { how: 'dismissTo', to: DETAIL };
const FLAGS_OFF = { identityFailed: false, signUnavailable: false, signHashMismatch: false, signIdentityMismatch: false, signReplyLost: false, signRequestLost: false, originalGenerating: false, originalHashMismatch: false };

const originals = [receivedMock, changeMock, changeApi, signApi, contractApi].map((module) => [module, { ...module }] as const);
type Client = InstanceType<typeof query.QueryClient>;
let clients: Client[] = [];
let stops: (() => void)[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  clients.push(client);
  return client;
};
/** 목업 함수를 몇 번, 무엇으로 불렀는지 */
function spy(name: string): unknown[][] {
  const calls: unknown[][] = [];
  const before = receivedMock[name] as Fn;
  Object.assign(receivedMock, {
    [name]: (...args: unknown[]) => {
      calls.push(args);
      return before(...args);
    },
  });
  return calls;
}
const toasts = () => {
  const watching = watchToasts();
  stops.push(watching.stop);
  return watching.messages;
};
const identity = (answer = true) => {
  const { host, stop } = identityHost(answer);
  stops.push(stop);
  return host;
};

/** 다음 답은 저장되고 응답만 사라진다 */
function loseReply(name: string) {
  const before = receivedMock[name] as Fn;
  Object.assign(receivedMock, {
    [name]: (...args: unknown[]) => {
      before(...args);
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
}
/** 변경 이력(API-CTR-33) 읽기가 실패한다. recover 를 부르면 다시 된다 */
function failHistory() {
  const { mockChangeHistory } = changeMock;
  const state = { reads: 0, recover: () => Object.assign(changeMock, { mockChangeHistory }) };
  Object.assign(changeMock, {
    mockChangeHistory: () => {
      state.reads += 1;
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  return state;
}
/** 5초 다시 읽기를 기다리지 않고 약속을 새로 읽는다 */
const reread = (screen: Screen, client: Client) => screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'detail', ID] }));

type Action = { label: string; onPress: () => void; busy?: boolean };
type SheetProps = { tag: string | null; title: string; body: unknown; primary: Action; secondary?: Action; onClose: () => void };
const textOf = (part: unknown): string => {
  if (typeof part === 'string' || typeof part === 'number') return String(part);
  if (Array.isArray(part)) return part.map(textOf).join(' ');
  return typeof part === 'object' && part !== null && 'props' in part ? textOf((part as { props: { children?: unknown } }).props.children) : '';
};
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const title = (screen: Screen) => sheet(screen)?.title;
const tapSheet = (screen: Screen, which: 'primary' | 'secondary' = 'primary') => screen.run(() => sheet(screen)?.[which]?.onPress());
const bubble = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title: string } | undefined)?.title;
const rows = (screen: Screen) => (screen.parts('Row') as { title: string; sub?: string }[]).map((row) => row.title);
const step = (screen: Screen) => (screen.parts('StepProgress')[0] as { current: number }).current;

/** a8 */
const ENDED = '하린님 요청이 원래대로 끝났어요';
/** 묶음이 아닌 요청의 화면(7b). 자세한 시험은 lender/R7bRespond/respond.test.ts */
const SINGLE = (screen: Screen) => READY.request(screen) && Boolean(bubble(screen)?.endsWith('받을까요?'));
/** 아직 만들지 않은 화면의 자리 표시 */
const PLACEHOLDER = '아직 만들지 않은 화면';
/** 그려진 원문 종이의 글 */
const PAPER = '제1조 (차용일과 지급)';

const READY: Record<string, (screen: Screen) => boolean> = {
  request: (screen) => Boolean(screen.button('수락하기')),
  sign: (screen) => Boolean(screen.button('원문 보고 서명하기')),
  signed: (screen) => rows(screen).includes('수락하고 서명했어요'),
};
async function openAt(scenario: Parameters<typeof setReceivedScenario>[0], ready: (screen: Screen) => boolean = READY.request, props: object = {}, client = newClient()) {
  setReceivedScenario(scenario);
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined, ...props }, client);
  assert.ok(await screen.until(() => ready(screen)), scenario);
  return { screen, client };
}
/** 이 약속을 전에 읽어 캐시에 남은 저장소(닫으면 저장소가 비워져 값만 옮긴다) */
async function clientWithCache() {
  const { client: before } = await openAt('7m');
  const key = ['contracts', 'detail', ID];
  const cached = before.getQueryData(key);
  assert.ok(cached);
  await closeScreens();
  const client = newClient();
  client.setQueryData(key, cached, { updatedAt: Date.now() - 1_000 });
  return client;
}
/** s4 에서 원문을 펼치고 끝까지 내려 s4c 까지 */
async function toVerify(screen: Screen) {
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
  await layout(screen);
  assert.equal(screen.canPress(SIGN), false);
  assert.ok(screen.has('원문을 끝까지 보면 켜져요'));
  await scrollTo(screen, 300);
  assert.equal(screen.canPress(SIGN), false);
  await scrollTo(screen, 2_000);
  assert.equal(screen.canPress(SIGN), true);
  assert.equal(screen.has('원문을 끝까지 보면 켜져요'), false);
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('서명 저장 전에 본인 확인해요')));
}

test.afterEach(async () => {
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  for (const stop of stops) stop();
  stops = [];
  for (const [module, original] of originals) Object.assign(module, original);
  useDevState.setState(FLAGS_OFF);
  setCanGoBack(true);
});

test('수락 → 새 차용증 서명 → 본인 확인 → 기다림 → 홈. 수락과 서명은 두 번 눌러도 한 번만 보낸다', async () => {
  const accepts = spy('mockAcceptChange');
  const signs = spy('mockSignChangePaper');
  const host = identity();
  const { screen } = await openAt('7m');
  assert.equal(bubble(screen), '3월 9일 회차를\n둘로 나눠 보내겠대요');
  assert.equal(step(screen), 0);
  assert.equal((screen.parts('InstallmentList')[0] as { items: unknown[] }).items.length, 2);

  await screen.press('수락하기');
  assert.equal(accepts.length, 0);
  assert.equal(sheet(screen)?.tag, '확인');
  const accept = sheet(screen)!.primary.onPress;
  await screen.run(() => {
    accept();
    accept();
  });
  assert.ok(await screen.until(() => READY.sign(screen)));
  assert.equal(accepts.length, 1);
  assert.equal(sheet(screen), undefined);
  assert.equal(bubble(screen), '새 차용증에\n서명해 주세요');
  assert.equal(step(screen), 2);

  await toVerify(screen);
  const verify = (screen.button(VERIFY) as { onPress: () => void }).onPress;
  await screen.run(() => {
    verify();
    verify();
  });
  assert.ok(await screen.until(() => READY.signed(screen)));
  assert.equal(host.opened, 1);
  assert.equal(signs.length, 1);
  assert.equal(signs[0][0], ID);
  // 새 차용증에는 판, 지문, 인증 번호 세 칸만 보낸다(손서명과 필수 확인 없음)
  assert.deepEqual(Object.keys(signs[0][1] as object).sort(), ['docHash', 'identityVerificationId', 'version']);
  assert.equal((signs[0][1] as { version: number }).version, 2);
  assert.ok(title(screen), 'a2');
  assert.equal(sheet(screen)?.tag, null);
  await tapSheet(screen);
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('다른 분의 이름, 수, 답은 어디에도 없고, 묶음 상태(API-CTR-37)도 읽지 않는다', async () => {
  let reads = 0;
  changeApi.getChangeBatch = () => {
    reads += 1;
    return Promise.reject(new Error('읽으면 안 됨'));
  };
  for (const [scenario, ready] of [['7m', READY.request], ['7m-sign', READY.sign], ['7m-signed', READY.signed]] as const) {
    const { screen } = await openAt(scenario, ready);
    const drawn = JSON.stringify(['Text', 'Row', 'BubbleHeader', 'InstallmentList', 'SumRow'].flatMap((type) => screen.parts(type)), (key, value) => (key === '_owner' || key === '_store' ? undefined : value));
    assert.doesNotMatch(drawn, /유나|두 분|다른 분|\d ?명|두 명/, scenario);
  }
  assert.equal(reads, 0);
});

test('수락 취소: 물어본 뒤 한 번 보내고, 답하기 화면으로 돌아온다', async () => {
  const undos = spy('mockCancelAcceptChange');
  const messages = toasts();
  const { screen } = await openAt('7m-signed', READY.signed);
  assert.ok(rows(screen).includes('수락하고 서명했어요'));
  await screen.press('수락 취소하기');
  assert.equal(undos.length, 0);
  await tapSheet(screen, 'secondary');
  assert.equal(sheet(screen), undefined);
  await screen.press('수락 취소하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.request(screen)));
  assert.equal(undos.length, 1);
  assert.equal(messages.length, 1);
  assert.equal(sheet(screen), undefined);
  assert.equal(screen.canPress('수락하기'), true);
  assert.equal(screen.navigations.length, 0);
});

test('서명하기 전(s4)에도 수락을 취소할 수 있고, 서명 결과를 모르는 동안은 잠긴다', async () => {
  const undos = spy('mockCancelAcceptChange');
  const signs = spy('mockSignChangePaper');
  const { screen } = await openAt('7m-sign', READY.sign);
  await screen.press('수락 취소하기');
  assert.equal(undos.length, 0, '먼저 묻는다');
  await tapSheet(screen, 'secondary');
  identity();
  useDevState.setState({ signUnavailable: true });
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => title(screen) === '지금 서명을 마치지 못했어요', 8_000));
  assert.equal(signs.length, 1);
  await screen.press('원문으로 돌아가기');
  if (sheet(screen)) assert.equal(screen.canPress('수락 취소하기'), false, '「다시 시도」가 떠 있는 동안');
  await tapSheet(screen, 'secondary');
  await screen.press('수락 취소하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.request(screen)));
  assert.equal(undos.length, 1);
});

test('답 기한이 지난 뒤 수락을 취소하면 요청이 끝난 것이라 「취소했어요」 대신 a8 로 알린다', async () => {
  const messages = toasts();
  const { screen } = await openAt('7m-late', READY.signed);
  await screen.press('수락 취소하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => title(screen) === ENDED));
  assert.deepEqual(messages, []);
  await tapSheet(screen);
  assert.deepEqual(screen.navigations.at(-1), LEAVE);
});

test('거절: 이유와 말은 안 골라도 되고, 고른 것만 보낸 뒤 약속 상세로', async () => {
  const rejects = spy('mockRejectChange');
  const messages = toasts();
  const { screen, client } = await openAt('7m');
  await screen.press('거절하기');
  assert.equal(step(screen), 1);
  assert.equal(screen.canPress('거절 보내기'), true);
  const choice = () => screen.parts('Choice')[0] as { selected: string[]; onChange: (next: string[]) => void };
  const field = () => screen.parts('Field')[0] as { value: string; maxLength: number; onChangeText: (text: string) => void };
  await screen.run(() => choice().onChange(['DATE']));
  await screen.run(() => field().onChangeText('  시험 글  '));
  assert.deepEqual(choice().selected, ['DATE']);
  assert.equal(field().maxLength, 100);
  await screen.press('거절 보내기');
  assert.equal(rejects.length, 0);
  assert.equal(sheet(screen)?.tag, '확인');
  // 돌아가도 쓰던 말이 남는다
  await tapSheet(screen, 'secondary');
  assert.equal(field().value, '  시험 글  ');
  await screen.press('거절 보내기');
  const send = sheet(screen)!.primary.onPress;
  await screen.run(() => {
    send();
    send();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(rejects, [[CHANGE, { reasonCode: 'DATE', message: '시험 글' }]]);
  assert.deepEqual(screen.navigations, [LEAVE]);
  assert.equal(messages.length, 1);
  // 요청 기록에 거절 이유와 말이 남지 않는다
  assert.equal(JSON.stringify(client.getMutationCache().getAll().map((one) => one.state.variables)).includes('시험 글'), false);
});

test('거절 이유를 하나도 안 적으면 빈 값으로 보낸다', async () => {
  const rejects = spy('mockRejectChange');
  const { screen } = await openAt('7m');
  await screen.press('거절하기');
  await screen.press('거절 보내기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(rejects, [[CHANGE, {}]]);
});

test('수락 응답만 못 받음: 다시 읽어 수락됐으면 그대로 서명으로 간다(다시 보내지 않음)', async () => {
  const accepts = spy('mockAcceptChange');
  const { screen } = await openAt('7m-lost');
  await screen.press('수락하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.sign(screen)));
  assert.equal(accepts.length, 1);
  assert.equal(sheet(screen), undefined);
  // 수락 응답이 없어도 새 차용증 번호와 판을 문서 목록에서 읽어 서명할 수 있다
  await toVerify(screen);
});

test('수락이 닿지 않음: 저절로 다시 보내지 않고 알린 뒤, 사람이 다시 누르면 된다', async () => {
  const accepts = spy('mockAcceptChange');
  const { screen } = await openAt('7m-lost-none');
  await screen.press('수락하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => title(screen) !== undefined && sheet(screen)?.primary.label === '확인'));
  assert.equal(accepts.length, 1);
  await tapSheet(screen);
  assert.equal(sheet(screen), undefined);
  await screen.press('수락하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.sign(screen)));
  assert.equal(accepts.length, 2);
});

test('답한 뒤 약속을 다시 못 읽으면 버튼을 막고, 다시 읽히면 바로 그 결과로', async () => {
  const { screen } = await openAt('7m');
  const { getContract } = contractApi;
  contractApi.getContract = () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  const contractRead = receivedMock.receivedStoryContract;
  Object.assign(receivedMock, {
    receivedStoryContract: () => {
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  await screen.press('수락하기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => title(screen) === '불러오지 못했어요', 6_000));
  assert.equal(screen.canPress('수락하기'), false);
  contractApi.getContract = getContract;
  Object.assign(receivedMock, { receivedStoryContract: contractRead });
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.sign(screen)));
  assert.equal(sheet(screen), undefined);
});

for (const [scenario, sheetTitle, after] of [
  ['7m-a5', /기한/, 'leave'],
  ['7m-a6', /./, 'stay'],
  ['7m-a7', /남은 돈/, 'leave'],
] as const)
  test(`${scenario}: 수락이 막히면 까닭을 알리고 ${after === 'leave' ? '약속 상세로' : '그대로 둔다'}`, async () => {
    const accepts = spy('mockAcceptChange');
    const { screen } = await openAt(scenario);
    await screen.press('수락하기');
    const asked = title(screen);
    await tapSheet(screen);
    assert.ok(await screen.until(() => title(screen) !== undefined && title(screen) !== asked));
    assert.match(title(screen)!, sheetTitle);
    assert.equal(accepts.length, 1);
    await tapSheet(screen);
    if (after === 'leave') assert.deepEqual(screen.navigations, [LEAVE]);
    else {
      assert.equal(screen.navigations.length, 0);
      assert.equal(screen.canPress('수락하기'), true);
    }
  });

for (const scenario of ['7m-sign-a6', '7m-sign-a7'] as const)
  test(`${scenario}: 서명이 막히면 저장되지 않고 까닭을 알린다`, async () => {
    const signs = spy('mockSignChangePaper');
    identity();
    const { screen } = await openAt(scenario, READY.sign);
    await toVerify(screen);
    await screen.press(VERIFY);
    assert.ok(await screen.until(() => sheet(screen)?.tag === '예외'));
    assert.equal(signs.length, 1);
    await tapSheet(screen);
    if (scenario === '7m-sign-a7') assert.deepEqual(screen.navigations, [LEAVE]);
    else assert.equal(screen.navigations.length, 0);
  });

test('서명 응답만 못 받음: 다시 읽어 서명됐으면 기다림으로, 다시 보내지 않는다', async () => {
  const signs = spy('mockSignChangePaper');
  identity();
  const { screen } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  useDevState.setState({ signReplyLost: true });
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => READY.signed(screen), 8_000));
  assert.equal(signs.length, 1);
  assert.equal(sheet(screen), undefined);
});

test('서명이 저장되지 않음: 「다시 시도」는 같은 인증으로 한 번 더, 새 인증 창을 열지 않는다', async () => {
  const signs = spy('mockSignChangePaper');
  const host = identity();
  const { screen } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  useDevState.setState({ signUnavailable: true });
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => title(screen) === '지금 서명을 마치지 못했어요' && !sheet(screen)?.primary.busy, 8_000));
  useDevState.setState({ signUnavailable: false });
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.signed(screen)));
  assert.equal(host.opened, 1);
  assert.equal(signs.length, 2);
  assert.deepEqual(signs[1][1], signs[0][1]);
});

test('본인 확인이 안 되면 서명을 보내지 않는다', async () => {
  const signs = spy('mockSignChangePaper');
  const host = identity(false);
  const { screen } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => title(screen) === '본인 확인이 안 됐어요'));
  assert.equal(signs.length, 0);
  await tapSheet(screen);
  host.answer = true;
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => READY.signed(screen)));
  assert.equal(host.opened, 2);
});

test('원문 지문이 서버와 다르면 종이를 그리지 않고 서명할 수 없다', async () => {
  useDevState.setState({ originalHashMismatch: true });
  const { screen } = await openAt('7m-sign', READY.sign);
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('받은 원문이 서버 원문과 달라요')));
  await layout(screen);
  await scrollTo(screen, 2_000);
  assert.equal(screen.has(PAPER), false);
  assert.equal(screen.canPress(SIGN), false);
  useDevState.setState({ originalHashMismatch: false });
  await screen.press('다시 받기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
});

test('서버가 원문이 바뀌었다고 물리치면 새로 받아 처음부터 다시 읽게 한다', async () => {
  identity();
  const messages = toasts();
  const { screen } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  useDevState.setState({ signHashMismatch: true });
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => messages.includes('원문이 바뀌었어요')));
  assert.equal(messages.length, 1);
  assert.ok(await screen.until(() => Boolean(screen.button(SIGN))));
  assert.equal(screen.canPress(SIGN), false);
});

test('뒤로: 본인 확인 → 원문 → 서명 첫 화면 → 들어온 곳. 읽은 것은 남는다', async () => {
  const { screen } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  await screen.run(() => void pressHardwareBack());
  assert.equal(screen.canPress(SIGN), true);
  assert.equal(screen.navigations.length, 0);
  await screen.back();
  assert.equal(screen.button(SIGN), undefined);
  assert.equal(screen.navigations.length, 0);
  await screen.back();
  assert.deepEqual(screen.navigations.map(({ how }) => how), ['back']);
});

test('돌아갈 곳이 없으면 뒤로는 약속 상세', async () => {
  const { screen } = await openAt('7m');
  setCanGoBack(false);
  await screen.back();
  assert.deepEqual(screen.navigations, [LEAVE]);
});

for (const scenario of ['7m-expired', '7m-ended'] as const)
  test(`${scenario}: 끝난 요청은 버튼이 꺼지고, 알림창에서 약속 상세로`, async () => {
    const { screen } = await openAt(scenario, (one) => title(one) !== undefined, { requestId: CHANGE });
    assert.equal(screen.canPress('수락하기'), false);
    assert.equal(screen.canPress('거절하기'), false);
    assert.equal(sheet(screen)?.primary.label, '약속 보기');
    // 누구 때문인지 말하지 않는다
    assert.doesNotMatch(`${title(screen)} ${textOf(sheet(screen)?.body)}`, /거절|유나/);
    await tapSheet(screen);
    assert.deepEqual(screen.navigations, [LEAVE]);
  });

/** 완료 화면 7d. 약속 하나를 바꾼 요청(7b)과 같은 화면 */
const CHANGED = (screen: Screen) => screen.has('두 분 모두 서명했어요') && screen.canPress('약속 보기');

test('모두 바뀐 요청은 완료 화면 7d 로 보이고, 다른 분 이야기 없이 「약속 보기」로 약속 상세에 간다', async () => {
  const messages = toasts();
  const { screen } = await openAt('7m-applied', CHANGED, { requestId: CHANGE });
  assert.ok(await screen.until(() => rows(screen).includes('새 차용증 보기')));
  assert.deepEqual(messages, []);
  assert.deepEqual(screen.navigations, []);
  const words = ['Text', 'Row', 'CenterHead'].flatMap((name) => screen.parts(name)).map((part) => `${textOf(part.children)} ${part.title} ${part.sub}`).join(' ');
  assert.doesNotMatch(words, /유나|다른 분|함께/);
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [LEAVE]);
});

test('보는 동안 모두 서명해 바뀌면 나가지 않고 그 자리에서 완료 화면 7d 로 바뀐다', async () => {
  const { screen } = await openAt('7m-live-applied', READY.signed);
  assert.ok(await screen.until(() => CHANGED(screen), 16_000));
  assert.deepEqual(screen.navigations, []);
});

test('보는 동안 끝나면 5초 다시 읽기로 안다', async () => {
  const { screen } = await openAt('7m-live-ended');
  assert.ok(await screen.until(() => sheet(screen)?.primary.label === '약속 보기', 16_000));
  assert.equal(screen.canPress('수락하기'), false);
});

test('서명한 뒤 끝나거나 바뀌면 서명함을 버튼만 끈 채 뒤에 둔다. 이력을 읽는 동안에도 s1 으로 되돌아가지 않는다', async () => {
  for (const patch of [{ status: 'WITHDRAWN' }, { status: 'APPLIED' }] as Partial<ChangeRequest>[]) {
    const { screen, client } = await openAt('7m-signed', READY.signed);
    changeMock.editMockChange(CHANGE, patch);
    let slipped = false;
    let locked = false;
    await reread(screen, client);
    assert.ok(
      await screen.until(() => {
        // 완료 화면 7d 로 바뀌면 끝
        if (patch.status === 'APPLIED' && CHANGED(screen)) return true;
        slipped ||= READY.request(screen) || !rows(screen).includes('수락하고 서명했어요');
        locked ||= !screen.canPress('수락 취소하기') && title(screen) === undefined;
        return title(screen) === ENDED;
      }),
    );
    assert.equal(slipped, false, `${patch.status} s1 으로 되돌아감`);
    assert.ok(locked, `${patch.status} 이력을 읽는 동안 버튼이 꺼짐`);
    assert.equal(screen.canPress('수락 취소하기'), false);
  }
});

test('새 차용증을 읽거나 본인 확인 중에 끝나면 그 구역을 버튼만 끈 채 둔다', async () => {
  const { screen, client } = await openAt('7m-sign', READY.sign);
  await toVerify(screen);
  changeMock.editMockChange(CHANGE, { status: 'WITHDRAWN' });
  await reread(screen, client);
  assert.ok(await screen.until(() => title(screen) === ENDED));
  assert.ok(screen.has('서명 저장 전에 본인 확인해요'));
  assert.equal(screen.canPress(VERIFY), false);
});

test('캐시의 옛 요청으로 붙잡지 않는다: 새로 읽은 뒤에 고른다', async () => {
  const client = await clientWithCache();
  // 그사이 요청이 묶음이 아닌 것으로 바뀜
  changeMock.putMockChange(ID, { ...changeMock.lastMockChange(ID)!, changeId: CHANGE + 1, batchId: null });
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined }, client);
  let opened = false;
  assert.ok(await screen.until(() => ((opened ||= READY.request(screen) && !SINGLE(screen)), SINGLE(screen) || opened)));
  assert.equal(opened, false);
});

test('캐시가 있어도 새로 읽지 못하면 옛 요청을 열지 않고 다시 불러오게 한다', async () => {
  const client = await clientWithCache();
  const read = receivedMock.receivedStoryContract as Fn;
  Object.assign(receivedMock, {
    receivedStoryContract: () => {
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined }, client);
  assert.ok(await screen.until(() => title(screen) === '약속을 불러오지 못했어요', 6_000));
  Object.assign(receivedMock, { receivedStoryContract: read });
  await tapSheet(screen);
  assert.ok(await screen.until(() => READY.request(screen)));
});

test('요청을 못 찾으면(없는 번호, 열린 요청 없음) 약속 상세로 보낸다', async () => {
  const unknown = await openAt('7m', (one) => one.navigations.length > 0, { requestId: 999_999 });
  assert.deepEqual(unknown.screen.navigations, [LEAVE]);
  assert.equal(unknown.screen.has(PLACEHOLDER), false);
  await closeScreens();
  const none = await openAt('7m-ended', (one) => one.navigations.length > 0);
  assert.deepEqual(none.screen.navigations, [LEAVE]);
});

const NEW_LABELS = ['1', '2-1', '2-2', '3'];
/** 앱처럼 약속 상세를 아래에 둔 채 7m 을 연다. 상세는 회차와 문서 목록을 이미 읽었다 */
async function openOverDetail() {
  setReceivedScenario('7m-signed');
  const client = newClient();
  const below = await openScreen(DETAIL_ROUTE, { contractId: ID }, client);
  assert.ok(await below.until(() => labels(client).length > 0 && docNos(client).length > 0));
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: CHANGE }, client);
  assert.ok(await screen.until(() => READY.signed(screen)));
  return { screen, client };
}
const labels = (client: Client) => (client.getQueryData(contractKeys.installments(ID)) as InstallmentList | undefined)?.installments.map((item) => item.label) ?? [];
const docNos = (client: Client) => (client.getQueryData(documentKeys.list(ID)) as DocumentList | undefined)?.items.map((item) => `${item.docNo} ${item.superseded}`) ?? [];

test('새 일정으로 바뀌면 아래에 있던 약속 상세의 회차, 문서 목록과 홈, 캘린더도 새로 읽는다', async () => {
  const { screen, client } = await openOverDetail();
  assert.deepEqual(labels(client), ['1', '2', '3']);
  const oldDocs = docNos(client);
  const others = [
    ['contracts', 'list', 'ACTIVE', {}],
    ['contracts', 'summary', false],
    ['contracts', 'calendar', '2027-03'],
  ];
  for (const key of others) client.setQueryData(key, {});
  changeMock.editMockChange(CHANGE, { status: 'APPLIED' });
  await reread(screen, client);
  assert.ok(await screen.until(() => CHANGED(screen)));
  assert.deepEqual(screen.navigations, []);
  assert.ok(await screen.until(() => labels(client).join() === NEW_LABELS.join()), '회차');
  assert.deepEqual(labels(client), NEW_LABELS);
  assert.ok(await screen.until(() => docNos(client).join() !== oldDocs.join()), '문서 목록');
  for (const key of others) assert.equal(client.getQueryState(key)?.isInvalidated, true, key.join());
});

test('끝난 까닭을 읽기 전에 뒤로 나가도 약속 상세의 회차는 새 일정', async () => {
  const { screen, client } = await openOverDetail();
  failHistory();
  changeMock.editMockChange(CHANGE, { status: 'APPLIED' });
  await reread(screen, client);
  assert.ok(await screen.until(() => title(screen) === '불러오지 못했어요'));
  assert.deepEqual(screen.navigations, []);
  assert.ok(await screen.until(() => labels(client).join() === NEW_LABELS.join()));
});

test('약속 상세를 보는 사이 끝난 요청을 「받은 요청 보기」로 열면 끝났다고 알리고, 바뀐 요청이면 회차도 새로 읽는다', async () => {
  for (const [patch, after] of [
    [{ status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' }, '답 기한이 지났어요'],
    [{ status: 'WITHDRAWN' }, ENDED],
    [{ status: 'APPLIED' }, null],
  ] as [Partial<ChangeRequest>, string | null][]) {
    setReceivedScenario('7m');
    const client = newClient();
    const below = await openScreen(DETAIL_ROUTE, { contractId: ID }, client);
    const link = () => (below.parts('Badge') as { label: string; onPress?: () => void }[]).find((part) => part.label === '받은 요청 보기 ›');
    assert.ok(await below.until(() => link() !== undefined));
    changeMock.editMockChange(CHANGE, patch);
    await below.run(() => link()?.onPress?.());
    const to = below.navigations.at(-1)?.to as { pathname: string; params: { id: string; requestId?: string } };
    assert.equal(to.pathname, '/contract/[id]/change/review');
    // 그 주소를 연다(app/contract/[id]/change/review.tsx 가 주소 값을 번호로 바꿔 넘긴다)
    const screen = await openScreen(ROUTE, { contractId: Number(to.params.id), requestId: to.params.requestId === undefined ? undefined : Number(to.params.requestId) }, client);
    assert.ok(await screen.until(() => (after ? title(screen) === after : CHANGED(screen))), String(patch.status));
    if (after) await tapSheet(screen);
    else {
      assert.ok(await screen.until(() => labels(client).join() === NEW_LABELS.join()));
      await screen.press('약속 보기');
    }
    assert.deepEqual(screen.navigations, [LEAVE]);
    await closeScreens();
  }
});

test('주소의 요청을 찾으려고 읽은 이력이 실패하면 약속 상세로 보내지 않고 다시 불러오게 한다', async () => {
  const history = failHistory();
  const { screen } = await openAt('7m', (one) => title(one) === '약속을 불러오지 못했어요', { requestId: 999_999 });
  assert.ok(history.reads > 0);
  assert.deepEqual(screen.navigations, []);
  assert.equal(READY.request(screen), false);
  assert.equal(screen.has(PLACEHOLDER), false);
  // 다시 읽히면 그제야 없는 요청인 것을 알고 약속 상세로
  history.recover();
  await tapSheet(screen);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [LEAVE]);
});

test('요청이 끝났는데 이력을 못 읽으면 버튼은 꺼지고, 다시 불러오거나 홈으로 나갈 수 있다', async () => {
  const history = failHistory();
  const { screen, client } = await openAt('7m-signed', READY.signed);
  changeMock.editMockChange(CHANGE, { status: 'WITHDRAWN' });
  await reread(screen, client);
  assert.ok(await screen.until(() => title(screen) === '불러오지 못했어요'));
  assert.ok(history.reads > 0);
  assert.deepEqual(screen.navigations, []);
  assert.ok(rows(screen).includes('수락하고 서명했어요'));
  assert.equal(screen.canPress('수락 취소하기'), false);
  // 또 실패해도 멈추지 않고 같은 안내로 남는다
  const { reads } = history;
  await tapSheet(screen);
  assert.ok(await screen.until(() => history.reads > reads && sheet(screen)?.primary.busy === false));
  assert.equal(title(screen), '불러오지 못했어요');
  // 다시 읽히면 끝난 것을 알린다
  history.recover();
  await tapSheet(screen);
  assert.ok(await screen.until(() => title(screen) === ENDED));
  await closeScreens();

  const again = failHistory();
  const two = await openAt('7m-signed', READY.signed);
  changeMock.editMockChange(CHANGE, { status: 'WITHDRAWN' });
  await reread(two.screen, two.client);
  assert.ok(await two.screen.until(() => title(two.screen) === '불러오지 못했어요'));
  assert.ok(again.reads > 0);
  assert.equal(sheet(two.screen)?.secondary?.label, '홈으로');
  await tapSheet(two.screen, 'secondary');
  assert.deepEqual(two.screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('새 차용증 판을 모르면 멈추지 않고 「다시 받기」로 문서 목록과 약속을 다시 읽는다', async () => {
  const { withMockChangeDocuments: documents, withMockChanges: detail } = changeMock;
  let hidden = true;
  let reads = 0;
  Object.assign(changeMock, {
    withMockChangeDocuments: (...args: unknown[]) => {
      reads += 1;
      return hidden ? args[1] : documents(...args);
    },
    // 약속 상세의 document 도 아직 옛 차용증
    withMockChanges: (base: Contract) => ({ ...(detail(base) as Contract), ...(hidden ? { document: base.document } : null) }),
  });
  const { screen } = await openAt('7m-sign', READY.sign);
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('원문을 받지 못했어요')));
  assert.equal(screen.canPress(SIGN), false);
  hidden = false;
  const before = reads;
  const contracts = spy('receivedStoryContract');
  await screen.press('다시 받기');
  assert.ok(await screen.until(() => screen.has(PAPER)));
  assert.ok(reads > before && contracts.length > 0);
});

test('거절 응답만 못 받음: 다시 읽어 거절돼 있으면 성공했을 때와 같은 토스트', async () => {
  const rejects = spy('mockRejectChange');
  const messages = toasts();
  const { screen } = await openAt('7m');
  loseReply('mockRejectChange');
  await screen.press('거절하기');
  await screen.press('거절 보내기');
  await tapSheet(screen);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [LEAVE]);
  assert.deepEqual(messages, [rejectedToast.message]);
  assert.equal(rejects.length, 1);
});

test('수락 취소 응답만 못 받음: 다시 읽어 취소돼 있으면 같은 토스트, 다른 까닭으로 끝났으면 띄우지 않는다', async () => {
  const messages = toasts();
  const one = await openAt('7m-signed', READY.signed);
  loseReply('mockCancelAcceptChange');
  await one.screen.press('수락 취소하기');
  await tapSheet(one.screen);
  assert.ok(await one.screen.until(() => READY.request(one.screen)));
  assert.ok(await one.screen.until(() => messages.length > 0));
  assert.equal(messages.length, 1);
  await closeScreens();
  const two = await openAt('7m-signed', READY.signed);
  Object.assign(receivedMock, {
    mockCancelAcceptChange: () => {
      changeMock.editMockChange(CHANGE, { status: 'WITHDRAWN' });
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  await two.screen.press('수락 취소하기');
  await tapSheet(two.screen);
  assert.ok(await two.screen.until(() => title(two.screen) === ENDED));
  assert.equal(messages.length, 1);
});

test('묶음이 아닌 요청은 7b 로 연다', async () => {
  setReceivedScenario('7m');
  changeMock.putMockChange(ID, { ...changeMock.lastMockChange(ID)!, batchId: null });
  for (const requestId of [undefined, CHANGE]) {
    const screen = await openScreen(ROUTE, { contractId: ID, requestId }, newClient());
    assert.ok(await screen.until(() => SINGLE(screen)));
    assert.equal(screen.has(PLACEHOLDER), false);
    assert.deepEqual(screen.navigations, []);
    await closeScreens();
  }
});

test('묶음이 아닌 요청이 이미 끝났으면 까닭을 알리고(새 일정으로 바뀐 것은 완료 화면) 약속 상세로 한 번만 가고, 회차도 새로 읽는다', async () => {
  for (const patch of [{ status: 'APPLIED' }, { status: 'EXPIRED', endReason: 'ANSWER_EXPIRED' }] as Partial<ChangeRequest>[]) {
    setReceivedScenario('7m');
    changeMock.editMockChange(CHANGE, { batchId: null });
    const client = newClient();
    const below = await openScreen(DETAIL_ROUTE, { contractId: ID }, client);
    assert.ok(await below.until(() => labels(client).length > 0));
    const readAt = () => client.getQueryState(contractKeys.installments(ID))?.dataUpdateCount ?? 0;
    const before = readAt();
    changeMock.editMockChange(CHANGE, patch);
    const screen = await openScreen(ROUTE, { contractId: ID, requestId: CHANGE }, client);
    if (patch.status === 'EXPIRED') {
      assert.ok(await screen.until(() => title(screen) === '답 기한이 지났어요'));
      assert.equal(screen.canPress('수락하기'), false);
      await tapSheet(screen);
    } else {
      assert.ok(await screen.until(() => screen.has('일정이\n바뀌었어요')));
      assert.equal(screen.canPress('수락하기'), false);
      await screen.press('약속 보기');
    }
    assert.ok(await screen.until(() => screen.navigations.length > 0), String(patch.status));
    await screen.wait(1_500);
    assert.equal(screen.has(PLACEHOLDER), false);
    assert.deepEqual(screen.navigations, [LEAVE]);
    assert.ok(readAt() > before, '회차를 새로 읽는다');
    assert.deepEqual(labels(client), patch.status === 'APPLIED' ? NEW_LABELS : ['1', '2', '3']);
    await closeScreens();
  }
});

test('번호 없이 들어왔는데 열린 요청이 없으면 약속 상세로 한 번만 가고, 회차도 새로 읽는다', async () => {
  setReceivedScenario('7m');
  const client = newClient();
  const below = await openScreen(DETAIL_ROUTE, { contractId: ID }, client);
  assert.ok(await below.until(() => labels(client).length > 0));
  changeMock.editMockChange(CHANGE, { status: 'APPLIED' });
  const screen = await openScreen(ROUTE, { contractId: ID, requestId: undefined }, client);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(1_500);
  assert.deepEqual(screen.navigations, [LEAVE]);
  assert.deepEqual(labels(client), NEW_LABELS);
});

test('묶음인데 빌린 사람이면 약속 상세로 보내고 7m 을 그리지 않는다', async () => {
  const read = receivedMock.receivedStoryContract as Fn;
  Object.assign(receivedMock, { receivedStoryContract: (...args: unknown[]) => ({ ...(read(...args) as Contract), myRole: 'BORROWER' }) });
  const { screen } = await openAt('7m', (one) => one.navigations.length > 0);
  assert.deepEqual(screen.navigations, [LEAVE]);
  assert.equal(screen.button('수락하기'), undefined);
});

test('약속 번호가 잘못된 주소는 「이 약속을 볼 수 없어요」', async () => {
  const screen = await openScreen(ROUTE, { contractId: undefined, requestId: undefined }, newClient());
  assert.equal(title(screen), '이 약속을 볼 수 없어요');
});
