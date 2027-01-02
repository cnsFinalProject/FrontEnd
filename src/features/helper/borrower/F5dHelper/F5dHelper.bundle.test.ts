// 약속 두 개를 함께 바꾸기(7j 보내기, 7k 진행 상황, 7l 취소됨)를 실제 화면과 목업으로 돌려 본다. 주인 탁유진(17번)
// 약속 하나일 때는 F5dHelper.test.ts, 글은 domain/helperBundle.test.ts, 목업 처리는 fixtures/helper.test.ts 가 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Helper from '../../../../domain/helper.ts';
import type { ChangeBatch } from '../../../../types/index.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setFocused } from '../../../connect/shared/testing/renderScreen.ts';

const helperMock = real<{ resetHelperMock: () => void; setMockHelperScenario: (value: string) => void }>('api/mock/fixtures/helper');
const changeMock = real<{
  lastMockChange: (contractId: number) => { changeId: number; requestNo: number; status: string; requesterRole: string; batchId: number | null; message?: string } | null;
  answerMockChange: (changeId: number, answer: string, at: string, extra?: object) => void;
  mockCancelBatch: (batchId: number, now: string) => unknown;
  undoMockAccept: (changeId: number) => void;
  mockChangeBatch: (...args: unknown[]) => unknown;
  mockChangeHistory: (...args: unknown[]) => unknown;
}>('api/mock/fixtures/change');
const { useHelperSeen } = real<{ useHelperSeen: { getState: () => { reset: () => void } } }>('store/helperSeen');
const { useTabBarHidden } = real<{ useTabBarHidden: { getState: () => { count: number; hide: () => void; show: () => void } } }>('ui/tabBarHidden');
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string; sub?: string } | null }; setState: (state: object) => void } }>('ui/toast');
const draftMock = helperMock as unknown as { mockAssistantLatest: (...args: unknown[]) => { draft: { status: string } | null; lastRejection: unknown } };
const { clearTokens } = real<{ clearTokens: () => Promise<void> }>('lib/session');
const { keepUnits } = real<{ keepUnits: (text: string) => string }>('ui/textWrap');
/** 약속 하나의 서명 화면(7a)이 아직 없다는 글(F5d b8). 묶음 서명 화면은 있으므로 7k 에는 보이지 않아야 한다 */
const { SIGN_NOT_READY } = real<typeof Helper>('domain/helper');
const changeApi = real<Record<'createChangeBatch' | 'cancelChangeBatch' | 'getChangeBatch', (...args: unknown[]) => Promise<unknown>>>('api/change');
const assistantApi = real<{ getAssistantLatest: () => Promise<unknown>; reviseAssistantDraft: (draftId: string, text: string, key: string) => Promise<unknown> }>('api/assistant');
const contractApi = real<{ getContract: (contractId: number) => Promise<unknown>; getInstallments: (...args: unknown[]) => Promise<unknown> }>('api/contract');
const mockApi = real<{ mockCall: (work: (flags: unknown) => unknown) => Promise<unknown> }>('api/mock');
const { assistantKeys } = real<{ assistantKeys: { latest: readonly unknown[] } }>('api/assistant');
const { contractKeys } = real<{ contractKeys: { detail: (contractId: number) => readonly unknown[] } }>('api/contract');
const { signKeys } = real<{ signKeys: { saved: (contractId: number) => readonly unknown[] } }>('api/sign');
const { changeKeys } = real<{ changeKeys: { history: (contractId: number) => readonly unknown[] } }>('api/change');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');

const ROUTE = { path: 'features/helper/borrower/F5dHelper/F5dHelper', name: 'F5dHelper' };
const DOYUN = 1071;
const YUNA = 1072;
const AT = '2027-02-21T03:00:00Z';
const SEND = '이대로 두 분께 보내기';
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } } });
const originals = [helperMock, changeMock, changeApi, assistantApi, contractApi, mockApi].map((module) => [module, { ...module }] as const);
/** 바꿔 끼운 것을 되돌린다 */
const restore = (module: object) => Object.assign(module, originals.find(([one]) => one === module)?.[1]);
const lost = () => apiError('NETWORK_ERROR', '', 0);
const realNow = Date.now;
const realTimeout = globalThis.setTimeout;
/** 묶음 상태(API-CTR-37)를 읽지 못하게 한다. 훅(useChangeBatch)까지 막으려고 목업에서 */
const failBatch = () => {
  changeMock.mockChangeBatch = () => {
    throw lost();
  };
};

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Action = { label: string; onPress: () => void; busy?: boolean };
type SheetProps = { tone?: string; title: string; body: unknown; primary: Action; secondary?: Action; onClose: () => void };
type PressProps = { accessibilityLabel?: string; onPress?: () => void; disabled?: boolean; accessibilityState?: { checked?: boolean } };

const textOf = (part: unknown): string => {
  if (typeof part === 'string' || typeof part === 'number') return String(part);
  if (Array.isArray(part)) return part.map(textOf).join('');
  return typeof part === 'object' && part !== null && 'props' in part ? textOf((part as { props: { children?: unknown } }).props.children) : '';
};
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const body = (screen: Screen) => textOf(sheet(screen)?.body);
const bubble = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title: string } | undefined)?.title;
const link = (screen: Screen, label: string) => (screen.parts('Pressable') as PressProps[]).find((part) => part.accessibilityLabel?.startsWith(label));
const tap = (screen: Screen, label: string) => screen.run(() => link(screen, label)?.onPress?.());
const typeMessage = (screen: Screen, text: string) => screen.run(() => (screen.parts('TextInput')[0] as { onChangeText: (text: string) => void }).onChangeText(text));
const toasted = () => useToastStore.getState().current;
const hidden = () => useTabBarHidden.getState().count > 0;
/** 내가 보낸 요청이 있는지 */
const sent = (contractId: number) => changeMock.lastMockChange(contractId)?.requesterRole === 'BORROWER';
const changeId = (contractId: number) => changeMock.lastMockChange(contractId)?.changeId ?? 0;
const on7j = (screen: Screen) => screen.has('자동 확인') || Boolean(link(screen, '도윤님께 보낼 말') ?? link(screen, '유나님께 보낼 말'));
const onPick = (screen: Screen) => screen.parts('StepCard').some((part) => (part as { header?: { title: string } }).header?.title === '약속 고르기');

async function openAt(scenario: string, ready: (screen: Screen) => boolean, props: Record<string, unknown> = {}, client = newClient(), ms?: number) {
  helperMock.setMockHelperScenario(scenario);
  const screen = await openScreen(ROUTE, { tabSpace: 78, ...props }, client);
  assert.ok(await screen.until(() => ready(screen), ms), scenario);
  return screen;
}
const open7j = (scenario = '7j', props?: Record<string, unknown>) => openAt(scenario, on7j, props);
const open7k = (scenario: string, title: string) => openAt(scenario, (screen) => bubble(screen) === title && !screen.has('불러오는 중이에요'));
const SIGN = '원문 보고 두 장 서명하기';
/** 버튼이 흐리지도 잠기지도 않음 */
const able = (screen: Screen, label: string) => screen.canPress(label) && !(screen.button(label) as { faded?: boolean }).faded;
/**
 * 5초마다 다시 읽기(CONFIRMING_POLL_MS)보다 짧은 기다림. 읽기는 300ms 네 번이라 1.3초쯤이면 뜬다.
 * 저절로 다시 그려지지 않고 다음 다시 읽기까지 멈춰 있으면 실패한다
 */
const BEFORE_POLL_MS = 3_000;
/** 7k s3 를 연다 */
async function open7kSign(scenario = '7k-all') {
  const screen = await open7k(scenario, '새 차용증에\n서명해 주세요');
  assert.ok(able(screen, SIGN) && !screen.has(SIGN_NOT_READY), '서명 화면이 있어 눌리고 까닭 글이 없다');
  return screen;
}

test.afterEach(async () => {
  Date.now = realNow;
  globalThis.setTimeout = realTimeout;
  await closeScreens();
  for (const [module] of originals) restore(module);
  useToastStore.setState({ current: null });
  helperMock.resetHelperMock();
  useHelperSeen.getState().reset();
});

test('7j: 두 약속의 안, 보낼 말 고치기, 한 번에 보내기 → 7k → 취소 → 7j 에 고친 말이 남는다', async () => {
  const screen = await open7j();
  assert.ok(screen.has('약속 두 개를\n함께 바꿔요') && screen.has('바꿀 약속 2개'));
  assert.ok(screen.has(keepUnits('2월 28일 10만원을 둘로 나눠요')) && screen.has(keepUnits('3월 9일 4만원을 둘로 나눠요')));
  assert.ok(screen.has('두 분 모두 수락해야 바뀌어요'));
  assert.ok(!screen.has('체크 안 한 약속'));
  // 저장을 눌러야 바뀐다. 고친 채 닫으면 먼저 묻는다
  await tap(screen, '도윤님께 보낼 말');
  assert.ok(screen.has('도윤님은 유나님 약속을 볼 수 없어요'));
  await typeMessage(screen, '이렇게 나눠 갚을게요');
  await tap(screen, '닫기');
  assert.equal(sheet(screen)?.title, '고쳐 쓴 말을 지울까요?');
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.press('이 말로 저장');
  assert.equal(screen.parts('TextInput').length, 0, '저장하면 창이 닫힌다');
  assert.ok(link(screen, '도윤님께 보낼 말, 내가 고친 말이 있어요'));
  assert.ok(link(screen, '유나님께 보낼 말, 도우미가 써 둔 말이 있어요'));
  assert.ok(!sent(DOYUN));
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  assert.deepEqual([toasted()?.message, toasted()?.sub?.endsWith('까지 답을 기다려요')], ['두 분께 보냈어요', true]);
  assert.equal(changeMock.lastMockChange(DOYUN)?.message, '이렇게 나눠 갚을게요');
  assert.equal(changeMock.lastMockChange(DOYUN)?.batchId, changeMock.lastMockChange(YUNA)?.batchId);
  assert.ok(await screen.until(() => screen.has('이렇게 나눠 갚을게요')), '보낸 말');
  await screen.press('요청 취소하기');
  assert.equal(sheet(screen)?.title, '요청을 취소할까요?');
  assert.ok(body(screen).includes('두 분께 취소 알림이 가요.'));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
  assert.equal(toasted()?.message, '요청을 취소했어요');
  assert.deepEqual([changeMock.lastMockChange(DOYUN)?.status, changeMock.lastMockChange(YUNA)?.status], ['WITHDRAWN', 'WITHDRAWN']);
  assert.ok(link(screen, '도윤님께 보낼 말, 내가 고친 말이 있어요'));
});

test('7j 보낼 말: 100자가 넘으면 저장할 수 없고, 비우면 말 없이 간다', async () => {
  const screen = await open7j();
  await tap(screen, '유나님께 보낼 말');
  await typeMessage(screen, '가'.repeat(101));
  assert.equal(screen.canPress('이 말로 저장'), false);
  assert.ok(screen.has('100자까지 보낼 수 있어요'));
  await typeMessage(screen, '');
  await screen.press('이 말로 저장');
  assert.ok(link(screen, '유나님께 보낼 말, 말 없이 보내요'));
  // 빈칸뿐이어도 빈 글로 저장한다. 글이 있으면 앞뒤 빈칸은 그대로
  await tap(screen, '도윤님께 보낼 말');
  await typeMessage(screen, ' \n ');
  await screen.press('이 말로 저장');
  assert.ok(link(screen, '도윤님께 보낼 말, 말 없이 보내요'));
  await tap(screen, '도윤님께 보낼 말');
  assert.equal((screen.parts('TextInput')[0] as { value: string }).value, '');
  await typeMessage(screen, ' 부탁해요 ');
  await screen.press('이 말로 저장');
  await tap(screen, '도윤님께 보낼 말');
  assert.equal((screen.parts('TextInput')[0] as { value: string }).value, ' 부탁해요 ');
  await tap(screen, '닫기');
  // 고친 것이 없으면 묻지 않고 닫는다
  await tap(screen, '유나님께 보낼 말');
  await tap(screen, '닫기');
  assert.equal(sheet(screen), undefined);
  assert.equal(screen.parts('TextInput').length, 0);
});

test('7j 다른 안: 고르고 돌아가기를 눌러야 바뀌고, 약속 하나짜리 안은 한 분께만 보내 F5d s5', async () => {
  const screen = await open7j();
  await tap(screen, '다른 안 보기');
  assert.ok(screen.has('다른 안도 있어요') && screen.has('도윤님께만 가는 요청이에요'));
  await tap(screen, '안 2');
  assert.equal(link(screen, '안 2')?.accessibilityState?.checked, true);
  assert.ok(screen.button(SEND), '아직 바뀌지 않았다');
  await screen.press('고른 안으로 돌아가기');
  assert.ok(screen.has('도윤님이 수락해야 바뀌어요') && !screen.has('두 분'));
  await screen.press('이대로 도윤님께 보내기');
  assert.ok(await screen.until(() => screen.has('도윤님 답을\n기다리고 있어요')));
  assert.deepEqual([sent(DOYUN), sent(YUNA), changeMock.lastMockChange(DOYUN)?.batchId], [true, false, null]);
  assert.equal(hidden(), false, 'F5d 로 돌아오면 하단 탭이 다시 보인다');
});

test('7j 요청안은 한 장이고 다른 안이 두 장이어도 7j, 두 장짜리를 보내면 7k', async () => {
  const screen = await open7j('7j-one');
  assert.ok(screen.button('이대로 도윤님께 보내기'));
  await tap(screen, '다른 안 보기');
  await tap(screen, '안 2');
  await screen.press('고른 안으로 돌아가기');
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  assert.ok(sent(DOYUN) && sent(YUNA));
});

test('7j 상황: 체크 안 한 약속, 낼 돈이 모자란 안, 못 불러온 약속, 거절 뒤 다시 짠 안', async () => {
  const added = await open7j('7j-added');
  assert.ok(added.has('체크 안 한 약속'));
  await closeScreens();
  const short = await open7j('7j-short');
  assert.ok(short.has('이대로는\n보낼 수 없어요'));
  assert.equal((short.button(SEND) as { faded?: boolean }).faded, true);
  await closeScreens();
  const warning = await open7j('7j-warning');
  assert.ok(warning.has('민재님 약속은 불러오지 못했어요'));
  await closeScreens();
  const again = await open7j('7j-again');
  assert.ok(again.has('도윤님 이유를 넣었어요'));
});

const DIALOGS = [
  ['7j-a1', '결과를 기다리는 갚기가 있어요', '두 분 모두에게 아직 안 갔어요.'],
  ['7j-a2', '답을 기다리는 요청이 있어요', '도윤님이 보낸 요청이 아직 열려 있어요.'],
  ['7j-a3', '일정이 맞지 않아요', '합계나 날짜 순서가'],
  ['7j-a4', '더 보낼 수 없어요', '유나님 약속은 이번 변경에서'],
  ['7j-a5', '보내지 못했어요', '두 분 모두에게 아직 안 갔어요.'],
] as const;
for (const [scenario, title, part] of DIALOGS) {
  test(`${scenario} ${title}: 아무도 못 받았고 7j 그대로`, async () => {
    const screen = await open7j(scenario);
    await screen.press(SEND);
    assert.ok(await screen.until(() => Boolean(sheet(screen))));
    assert.equal(sheet(screen)?.title, title);
    assert.ok(body(screen).includes(part), body(screen));
    assert.equal(sheet(screen)?.tone, 'warn');
    assert.ok(!sent(DOYUN) && !sent(YUNA));
    assert.ok(on7j(screen));
    assert.equal(toasted(), null);
  });
}

test('7j a2 「받은 요청 보기」는 답하는 화면, a3 「다시 고치기」는 일정 바꾸기, a5 는 다시 보낸다', async () => {
  const two = await open7j('7j-a2');
  await two.press(SEND);
  assert.ok(await two.until(() => Boolean(sheet(two))));
  assert.equal(sheet(two)?.primary.label, '받은 요청 보기');
  await two.run(() => sheet(two)?.primary.onPress());
  assert.ok(await two.until(() => two.navigations.length > 0));
  assert.deepEqual(two.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change/review', params: { id: String(DOYUN) } } });
  await closeScreens();
  const three = await open7j('7j-a3');
  await three.press(SEND);
  assert.ok(await three.until(() => Boolean(sheet(three))));
  await three.run(() => sheet(three)?.primary.onPress());
  assert.deepEqual(three.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: String(DOYUN) } } });
  assert.ok(three.has('이대로는\n보낼 수 없어요'), '서버가 막은 안은 다시 못 보낸다');
  await closeScreens();
  const five = await open7j('7j-a5');
  await five.press(SEND);
  assert.ok(await five.until(() => Boolean(sheet(five))));
  await five.run(() => sheet(five)?.primary.onPress());
  assert.ok(await five.until(() => bubble(five) === '답을 기다려요' && !sheet(five)));
  assert.ok(sent(DOYUN) && sent(YUNA));
});

test('7j a3 「다시 고치기」: 서버가 짚은 막힌 약속으로 간다. 모르거나 이 안에 없는 약속이면 첫 약속', async () => {
  for (const [details, id] of [[{ contractId: YUNA }, YUNA], [undefined, DOYUN], [{ contractId: 9999 }, DOYUN]] as const) {
    const screen = await open7j();
    changeApi.createChangeBatch = () => Promise.reject(Object.assign(apiError('SCHEDULE_INVALID', '', 422), { details }));
    await screen.press(SEND);
    assert.ok(await screen.until(() => sheet(screen)?.title === '일정이 맞지 않아요'));
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: String(id) } } });
    await closeScreens();
  }
});

test('7j 변경 횟수를 다 쓴 약속: 이름을 말하고, 확인하면 나머지 약속은 체크된 채 약속 고르기로', async () => {
  const screen = await open7j('7j-limit');
  await screen.press(SEND);
  assert.ok(await screen.until(() => sheet(screen)?.title === '유나님 약속은\n일정을 3번 다 바꿨어요'));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => onPick(screen)));
  assert.deepEqual([link(screen, '박도윤')?.accessibilityState?.checked, link(screen, '정유나')?.accessibilityState?.checked], [true, false]);
});

test('7j 응답을 잃음: 간 것이 읽히면 저절로 7k, 두 번 보내지 않는다', async () => {
  const screen = await open7j('7j-lost');
  const real = changeApi.createChangeBatch;
  let calls = 0;
  changeApi.createChangeBatch = (...args) => {
    calls += 1;
    return real(...args);
  };
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  assert.equal(calls, 1);
  assert.equal(sheet(screen), undefined);
  assert.equal(toasted()?.message, '두 분께 보냈어요');
});

test('7j 결과를 모르는 동안 「아직 안 갔어요」라고 하지 않고, 다시 눌러도 먼저 읽는다', async () => {
  const screen = await open7j();
  const real = changeApi.createChangeBatch;
  let calls = 0;
  let late: unknown[] = [];
  changeApi.createChangeBatch = async (...args) => {
    calls += 1;
    late = args;
    throw lost();
  };
  await screen.press(SEND);
  assert.ok(await screen.until(() => Boolean(sheet(screen))));
  assert.ok(body(screen).startsWith('요청이 갔는지 확인하고 있어요'), body(screen));
  await screen.run(() => void real(...late));
  assert.ok(await screen.until(() => sent(YUNA)));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && !sheet(screen)));
  assert.equal(calls, 1);
});

test('7j 결과를 모른 뒤 다시 보냈는데 이미 열린 요청이 있음: 내가 보낸 것이면 7k, 아니면 그 약속 이름으로 a2', async () => {
  const screen = await open7j();
  const real = changeApi.createChangeBatch;
  let calls = 0;
  changeApi.createChangeBatch = async (...args) => {
    calls += 1;
    if (calls === 1) throw lost();
    // 첫 요청이 늦게 닿아, 두 번째는 막힌다
    await real(...args);
    throw apiError('CHANGE_ALREADY_OPEN', '', 409);
  };
  await screen.press(SEND);
  assert.ok(await screen.until(() => Boolean(sheet(screen))));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && !sheet(screen)));
  assert.equal(calls, 2);
  assert.equal(toasted()?.message, '두 분께 보냈어요');
  await closeScreens();
  // 어느 약속인지 서버가 말해 주지 않으면 모두 살펴 찾는다(정유나 약속에 유나님이 보낸 요청)
  const other = await open7j();
  const read = contractApi.getContract;
  contractApi.getContract = async (id) => ({ ...((await read(id)) as object), pendingChange: id === YUNA ? { requesterRole: 'LENDER', source: 'MANUAL', batchId: null, after: [] } : null });
  changeApi.createChangeBatch = () => Promise.reject(apiError('CHANGE_ALREADY_OPEN', '', 409));
  await other.press(SEND);
  assert.ok(await other.until(() => Boolean(sheet(other))));
  assert.equal(body(other).replaceAll('*', ''), '유나님이 보낸 요청이 아직 열려 있어요.\n그 요청이 끝나야 함께 보낼 수 있어요.');
  assert.equal(sheet(other)?.primary.label, '받은 요청 보기');
  await closeScreens();
  // 누가 보냈는지 모르면 피그마 글 그대로
  const blind = await open7j();
  contractApi.getContract = () => Promise.reject(lost());
  await blind.press(SEND);
  assert.ok(await blind.until(() => Boolean(sheet(blind))));
  assert.deepEqual([body(blind).startsWith('보낸 요청이 아직 열려 있어요.'), sheet(blind)?.primary.label], [true, '보낸 요청 보기']);
});

/** 7j 인데 두 약속의 상세를 아직 한 번도 못 읽었고, 지금 하는 첫 읽기는 release 를 부를 때까지 늦는다 */
async function open7jSlowDetails() {
  const read = contractApi.getContract;
  contractApi.getContract = () => Promise.reject(lost());
  const client = newClient();
  const screen = await openAt('7j', on7j, {}, client);
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  contractApi.getContract = async (id) => {
    calls += 1;
    const value = await read(id);
    await gate;
    return value;
  };
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => calls === 2));
  const detail = (id: number) => client.getQueryData(contractKeys.detail(id)) as { pendingChange: { requesterRole: string } | null } | undefined;
  assert.deepEqual([detail(DOYUN), detail(YUNA)], [undefined, undefined]);
  changeApi.createChangeBatch = () => Promise.reject(apiError('CHANGE_ALREADY_OPEN', '', 409));
  return { screen, read, release, detail };
}

test('7j 약속을 처음 읽는 중에 보내기를 확인함: 늦게 온 첫 응답이 직접 읽은 더 새 값을 덮지 않는다', async () => {
  const { screen, read, release, detail } = await open7jSlowDetails();
  contractApi.getContract = async (id) => ({ ...((await read(id)) as object), pendingChange: id === YUNA ? { requesterRole: 'LENDER', source: 'MANUAL', batchId: null, after: [] } : null });
  await screen.press(SEND);
  assert.ok(await screen.until(() => sheet(screen)?.title === '답을 기다리는 요청이 있어요'));
  assert.equal(detail(YUNA)?.pendingChange?.requesterRole, 'LENDER');
  release();
  await screen.wait(300);
  assert.equal(detail(YUNA)?.pendingChange?.requesterRole, 'LENDER');
});

test('7j 약속을 처음 읽는 중에 보내기를 확인하다 못 읽음: 멈춘 첫 읽기를 다시 해 안 읽은 채로 남지 않는다', async () => {
  const { screen, read, detail } = await open7jSlowDetails();
  let calls = 0;
  // 보내기 확인이 직접 읽는 두 번만 실패한다. 앞의 첫 읽기는 끝까지 오지 않는다
  contractApi.getContract = (id) => {
    calls += 1;
    return calls <= 2 ? Promise.reject(lost()) : read(id);
  };
  await screen.press(SEND);
  assert.ok(await screen.until(() => Boolean(sheet(screen))));
  assert.ok(await screen.until(() => Boolean(detail(DOYUN) && detail(YUNA)), 2_000));
  assert.equal(calls, 4, '약속마다 한 번만 다시 읽는다');
});

test('7j 요청안 버리기: a7 로 먼저 묻고, 버리면 고른 약속이 체크된 채 약속 고르기', async () => {
  const screen = await open7j('7j-added');
  await screen.press('요청안 버리기');
  assert.equal(sheet(screen)?.title, '요청안을 버릴까요?');
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.ok(on7j(screen) && !sheet(screen));
  await screen.press('요청안 버리기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => onPick(screen)));
  assert.deepEqual([link(screen, '박도윤')?.accessibilityState?.checked, link(screen, '정유나')?.accessibilityState?.checked], [true, false]);
  assert.equal(hidden(), false);
});

test('7j 화면 안 칸으로 다시 부탁: 빈 말은 보내지 않고, 보내면 살펴보는 중', async () => {
  const screen = await open7j();
  const real = assistantApi.reviseAssistantDraft;
  const texts: string[] = [];
  assistantApi.reviseAssistantDraft = (draftId, text, key) => {
    texts.push(text);
    return real(draftId, text, key);
  };
  assert.equal(link(screen, '다시 부탁하기')?.disabled, true);
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText(' 조금 나중으로 '));
  await tap(screen, '다시 부탁하기');
  assert.ok(await screen.until(() => !on7j(screen)));
  assert.deepEqual(texts, ['조금 나중으로']);
});

test('7j 낼 수 있는지 확인하지 못함: 안내, 중립 확인 줄, 다른 안 시트와 고른 안까지 낼 수 있다고 하지 않고 보내기는 된다', async () => {
  const screen = await open7j('7j-income');
  const spoken = (text: string) => (screen.parts('View') as { accessibilityLabel?: string }[]).some((part) => part.accessibilityLabel === text);
  const unsure = () => {
    assert.ok(spoken('낼 수 있는지 확인하지 못했어요, 지난 3달 들어온 돈을 찾지 못했어요, 갚는 날에 낼 돈이 있을지 보고 보내 주세요'));
    assert.ok(spoken('확인하지 못함, 갚는 날 낼 수 있는지 확인하지 못했어요'));
    assert.ok(!screen.has('낼 돈이 있어요') && !screen.has('낼 수 있어요'));
    assert.deepEqual([screen.parts('CheckMark').length, screen.has('!')], [2, false], '체크는 합계와 마지막 날 둘뿐, 막힘 표시도 없다');
  };
  unsure();
  await tap(screen, '다른 안 보기');
  for (const plan of ['안 1', '안 2']) assert.ok(link(screen, plan)?.accessibilityLabel?.includes('낼 수 있는지 확인하지 못했어요'), plan);
  assert.ok(!screen.has('낼 수 있어요'));
  await tap(screen, '안 2');
  await screen.press('고른 안으로 돌아가기');
  unsure();
  assert.ok(able(screen, '이대로 도윤님께 보내기'));
});

test('7j 모자랄 돈: 같은 날 갚을 두 약속이면 그날 모자랄 돈 전부를 보인다', async () => {
  const mock = helperMock as unknown as { mockAssistantLatest: (...args: unknown[]) => { contracts: object[] } };
  const read = mock.mockAssistantLatest;
  mock.mockAssistantLatest = (...args) => {
    const value = read(...args);
    return { ...value, contracts: value.contracts.map((item, at) => ({ ...item, shortfall: { date: '2027-02-28', needed: 140_000, balance: 20_000, lacking: at === 0 ? 80_000 : 40_000 } })) };
  };
  const screen = await open7j();
  assert.ok((screen.parts('View') as { accessibilityLabel?: string }[]).some((part) => part.accessibilityLabel === '2월 28일에 모자랄 돈, 12만원'));
});

test('7j 다시 부탁을 들어줄 수 없음: 앞의 안으로 돌아와 안내를 보인다. 못 불러온 약속 안내도 남는다', async () => {
  for (const [scenario, lost] of [[undefined, false], ['7j-warning', true]] as const) {
    const screen = await (scenario ? open7j(scenario) : open7j());
    await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('회차를 빼 줘'));
    await tap(screen, '다시 부탁하기');
    assert.ok(await screen.until(() => !on7j(screen)));
    assert.ok(await screen.until(() => on7j(screen), 15_000), scenario);
    const spoken = (screen.parts('View') as { accessibilityLabel?: string }[]).map((part) => part.accessibilityLabel).find((label) => label?.startsWith('그 부탁대로는'));
    assert.ok(spoken?.startsWith('그 부탁대로는 바꿀 수 없어요, 전에 짠 요청안을 그대로 보여 드려요'), '화면 낭독');
    assert.equal(spoken?.includes('민재님 약속은 불러오지 못했어요'), lost);
    assert.ok(screen.has('그 부탁대로는 바꿀 수 없어요') && screen.has('전에 짠 요청안을 그대로 보여 드려요'));
    assert.equal(screen.has('불러오지 못했어요'), lost);
    await closeScreens();
  }
});

test('하단 탭: 7j, 7k, 7l 이 보이는 동안만 숨고, 다른 탭으로 가거나 화면이 닫히면 다시 보인다', async () => {
  const screens: [string, (screen: Screen) => boolean][] = [['7j', on7j], ['7k', (screen) => bubble(screen) === '답을 기다려요'], ['7l', (screen) => screen.has('도우미가 다시 짜지 않아요')]];
  for (const [scenario, ready] of screens) {
    const screen = await openAt(scenario, ready);
    assert.equal(hidden(), true, scenario);
    await screen.run(() => setFocused(false));
    assert.equal(hidden(), false, `${scenario} 다른 탭`);
    await screen.run(() => setFocused(true));
    assert.equal(hidden(), true, `${scenario} 다시`);
    await closeScreens();
    assert.equal(hidden(), false, `${scenario} 닫힘`);
  }
});

test('하단 탭을 숨긴 동안 TabBar 는 아무것도 그리지 않고, 다시 보이면 그린다', async () => {
  const routes = [{ key: 'home', name: 'home' }, { key: 'helper', name: 'helper' }];
  const descriptors = { home: { options: { title: '홈' } }, helper: { options: { title: '도우미' } } };
  const tabs = await openScreen(
    { path: 'ui/TabBar', name: 'TabBar' },
    { state: { routes, index: 1 }, descriptors, emitter: { emit: () => ({}) }, navigateToTab: () => undefined, insets: { top: 0, right: 0, bottom: 0, left: 0 } },
    newClient(),
  );
  assert.equal(tabs.parts('Pressable').length, 2);
  const { hide, show } = useTabBarHidden.getState();
  await tabs.run(hide);
  assert.deepEqual([tabs.parts('View').length, tabs.parts('Pressable').length], [0, 0]);
  await tabs.run(show);
  assert.equal(tabs.parts('Pressable').length, 2);
});

test('알림함에서 연 7k: 뒤로는 알림함, 「홈으로」는 홈. 7l 의 뒤로도 알림함', async () => {
  const props = { contractId: DOYUN, from: 'inbox' };
  const waiting = await openAt('7k', (screen) => bubble(screen) === '답을 기다려요' && !screen.has('불러오는 중이에요'), props);
  await waiting.back();
  assert.deepEqual(waiting.navigations, [{ how: 'dismissTo', to: '/(tabs)/inbox' }]);
  await closeScreens();
  const home = await openAt('7k', (screen) => bubble(screen) === '답을 기다려요' && !screen.has('불러오는 중이에요'), props);
  await home.press('홈으로');
  assert.deepEqual(home.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
  await closeScreens();
  const ended = await openAt('7l', (screen) => screen.has('도우미가 다시 짜지 않아요'), props);
  await ended.back();
  assert.deepEqual(ended.navigations, [{ how: 'dismissTo', to: '/(tabs)/inbox' }]);
});

test('뒤로: 들어온 약속 상세, 연체 화면, 알림함으로, 없으면 홈. 안드로이드 뒤로도 같다', async () => {
  const cases = [
    [{}, '/(tabs)/home'],
    [{ contractId: DOYUN }, { pathname: '/contract/[id]', params: { id: String(DOYUN) } }],
    [{ contractId: DOYUN, from: 'overdue' }, { pathname: '/contract/[id]/overdue', params: { id: String(DOYUN) } }],
    [{ contractId: DOYUN, from: 'inbox' }, '/(tabs)/inbox'],
    [{ from: 'inbox' }, '/(tabs)/inbox'],
  ] as const;
  for (const [props, to] of cases) {
    const screen = await open7j('7j', props);
    await screen.back();
    assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to });
    await closeScreens();
    const android = await open7j('7j', props);
    let handled = false;
    await android.run(() => {
      handled = pressHardwareBack();
    });
    assert.equal(handled, true);
    assert.deepEqual(android.navigations, [{ how: 'dismissTo', to }]);
    await closeScreens();
  }
});

// ─── 7k ─────────────────────────────────────────────────

test('7k 한 분만 수락: 답 상태와 남은 시간, 취소하면 수락까지 취소된다고 먼저 말한다(a2)', async () => {
  const screen = await open7k('7k-one', '유나님 답을\n기다려요');
  assert.ok(screen.has('수락하고 서명했어요') && screen.has('답 기다림'));
  assert.ok(screen.has('10시간 50분 남음') || screen.has('10시간 49분 남음'));
  assert.equal(toasted(), null, '처음 열 때는 알리지 않는다');
  await screen.press('요청 취소하기');
  assert.ok(body(screen).startsWith('도윤님 수락과 서명까지 취소돼요.'), body(screen));
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.equal(sheet(screen), undefined);
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'ACCEPTED');
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('7k 모두 수락했지만 상대 서명이 남음: 서명 버튼이 없고 기다린다고 말한다', async () => {
  const screen = await open7k('7k-wait-sign', '서명을\n기다려요');
  assert.equal(screen.button(SIGN), undefined);
  assert.ok(screen.has('수락했어요') && screen.has('수락하고 서명했어요'));
});

test('7k 내 서명 차례: 새 차용증 두 장, 묶음 서명 화면으로 간다. 취소 확인은 a6', async () => {
  const screen = await open7kSign();
  assert.ok(await screen.until(() => screen.has('-0042-2') && screen.has('-0031-2')), '새 차용증 번호 둘');
  assert.ok(screen.has('0 / 2장 서명') && screen.has('새 차용증 2장'));
  await screen.press('요청 취소하기');
  assert.ok(body(screen).startsWith('두 분 수락과 서명까지 모두 취소돼요.'));
  assert.equal(sheet(screen)?.secondary?.label, '닫기');
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/change-batch/[batchId]/sign', params: { batchId: String(changeMock.lastMockChange(DOYUN)?.batchId) } } }]);
});

test('7k 내 서명 차례의 「나중에 하기」는 홈', async () => {
  const screen = await open7kSign();
  await screen.press('나중에 하기');
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('7k 나까지 모두 서명해 바뀌는 중: 「서명을 기다려요」 대신 「새 일정으로 바꾸고 있어요」, 서명 버튼이 없다', async () => {
  const { getContract } = contractApi;
  contractApi.getContract = async (id) => ({ ...((await getContract(id)) as object), myAction: 'WAIT_CHANGE', document: { version: 2, signatures: [{ role: 'LENDER', signedAt: AT }, { role: 'BORROWER', signedAt: AT }] } });
  const screen = await openAt('7k-all', (now) => bubble(now) === '새 일정으로\n바꾸고 있어요', {}, newClient(), BEFORE_POLL_MS);
  assert.equal(screen.button(SIGN), undefined);
});

test('7k 한 장만 서명하고 끊김: 서명한 수와 남은 장 수를 보이고, 남은 장을 이어서 서명하러 간다', async () => {
  const screen = await openAt('7k-sign-one', (now) => now.has('1 / 2장 서명'), {}, newClient(), BEFORE_POLL_MS);
  const rest = '원문 보고 남은 한 장 서명하기';
  assert.ok(able(screen, rest) && screen.button(SIGN) === undefined);
  assert.ok(screen.has('내 차례'), '남은 장');
  await screen.press(rest);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal((screen.navigations[0].to as { pathname: string }).pathname, '/change-batch/[batchId]/sign');
});

test('7k 를 보는 사이 서명이 저장된 것을 앎(서명 화면을 나온 뒤 답이 옴): 약속 상세가 아직 내 차례여도 바로 서명한 장으로 센다', async () => {
  const client = newClient();
  const screen = await openAt('7k-all', (now) => now.has('0 / 2장 서명'), {}, client);
  // 다른 읽기가 끝나며 우연히 다시 그려지는 것에 기대지 않게, 읽기가 모두 끝난 뒤에 본다
  assert.ok(await screen.until(() => screen.has('-0031-2') && client.isFetching() === 0));
  const { changeId: id, answeredAt } = changeMock.lastMockChange(DOYUN) as unknown as { changeId: number; answeredAt: string };
  await screen.run(() => client.setQueryData(signKeys.saved(DOYUN), { version: 2, changeId: id, answeredAt }));
  assert.ok(await screen.until(() => screen.has('1 / 2장 서명'), 1_000));
  assert.ok(able(screen, '원문 보고 남은 한 장 서명하기'));
});

test('7k a3 결과를 기다리는 갚기가 있으면 서명하러 가지 않는다. 묶음을 못 읽어도 가지 않는다', async () => {
  const screen = await open7kSign('7k-a3');
  await screen.press(SIGN);
  assert.ok(await screen.until(() => sheet(screen)?.title === '결과를 기다리는 갚기가 있어요'));
  assert.ok(body(screen).startsWith('도윤님 약속에'));
  assert.deepEqual(screen.navigations, []);
  await closeScreens();
  const blind = await open7kSign();
  failBatch();
  await blind.press(SIGN);
  assert.ok(await blind.until(() => sheet(blind)?.title === '연결이 잠시 끊겼어요'));
  assert.deepEqual(blind.navigations, []);
});

test('7k 서명하러 가려는 사이 묶음이 끝났으면 가지 않고 7l', async () => {
  const screen = await open7kSign();
  changeMock.answerMockChange(changeId(YUNA), 'EXPIRED', AT, { endReason: 'SIGN_EXPIRED' });
  await screen.press(SIGN);
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요')));
  assert.deepEqual(screen.navigations, []);
  assert.equal(sheet(screen), undefined);
});

for (const slow of ['묶음', '회차'] as const) {
  test(`7k 서명하러 가기 전 확인: ${slow} 응답이 늦는 사이 다시 읽기가 끝난 묶음을 봤으면 앞에 읽은 값으로 덮지도, 가지도 않는다`, async () => {
    const screen = await open7kSign();
    let release = () => undefined as void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const late = (read: (...args: unknown[]) => Promise<unknown>) => async (...args: unknown[]) => {
      const value = await read(...args);
      await gate;
      return value;
    };
    if (slow === '묶음') changeApi.getChangeBatch = late(changeApi.getChangeBatch);
    else contractApi.getInstallments = late(contractApi.getInstallments);
    await screen.press(SIGN);
    await screen.wait(500);
    changeMock.answerMockChange(changeId(YUNA), 'EXPIRED', AT, { endReason: 'SIGN_EXPIRED' });
    assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요'), 10_000));
    const seen: boolean[] = [];
    release();
    await screen.until(() => {
      seen.push(screen.has('도우미가 다시 짜지 않아요'));
      return false;
    }, 1_000);
    assert.deepEqual(screen.navigations, []);
    assert.ok(!seen.includes(false), '7l 그대로');
    assert.equal(sheet(screen), undefined);
  });
}

test('7k 서명하러 가기 전 확인: 약속 응답이 늦는 사이 다시 읽기가 더 새 약속(수락 취소)을 봤으면 덮지도, 가지도 않는다', async () => {
  const screen = await open7kSign();
  const read = contractApi.getContract;
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  // 서명 버튼이 직접 읽는 두 번만 늦다. 그 뒤 5초마다 읽기는 바로 온다
  contractApi.getContract = async (id) => {
    calls += 1;
    const late = calls <= 2;
    const value = await read(id);
    if (late) await gate;
    return value;
  };
  await screen.press(SIGN);
  await screen.wait(500);
  assert.equal(calls, 2);
  changeMock.undoMockAccept(changeId(YUNA));
  assert.ok(await screen.until(() => calls >= 4 && bubble(screen) === '유나님 답을\n기다려요', 10_000));
  release();
  await screen.wait(500);
  assert.deepEqual(screen.navigations, []);
  assert.equal(bubble(screen), '유나님 답을\n기다려요');
});

test('7k 를 보는 동안 수락하면 토스트 한 번. 다른 탭에 다녀온 사이 온 답은 토스트하지 않는다', async () => {
  const shown: string[] = [];
  const screen = await open7k('7k', '답을 기다려요');
  const stop = (useToastStore as unknown as { subscribe: (listener: (state: { current: { message: string } | null }) => void) => () => void }).subscribe(({ current }) => {
    if (current) shown.push(current.message);
  });
  changeMock.answerMockChange(changeId(DOYUN), 'ACCEPTED', AT);
  assert.ok(await screen.until(() => bubble(screen) === '유나님 답을\n기다려요', 10_000));
  await screen.wait(5_500);
  assert.deepEqual(shown, ['도윤님이 수락했어요']);
  await screen.run(() => setFocused(false));
  changeMock.answerMockChange(changeId(YUNA), 'ACCEPTED', AT);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => bubble(screen) === '새 차용증에\n서명해 주세요', 10_000));
  stop();
  assert.deepEqual(shown, ['도윤님이 수락했어요']);
});

test('7k a4 보는 동안 남은 돈이 바뀜: 알림창을 닫으면 7l. 다시 들어오면 알림창 없이 7l', async () => {
  const client = newClient();
  const screen = await openAt('7k-all', (now) => bubble(now) === '새 차용증에\n서명해 주세요', {}, client);
  changeMock.answerMockChange(changeId(DOYUN), 'EXPIRED', AT, { endReason: 'SCHEDULE_CHANGED' });
  assert.ok(await screen.until(() => sheet(screen)?.title === '그사이 남은 돈이 바뀌었어요', 10_000));
  assert.ok(body(screen).includes('두 약속 모두 지금 일정 그대로예요.'));
  await screen.run(() => sheet(screen)?.onClose());
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요')));
  assert.equal(sheet(screen), undefined);
  await closeScreens();
  const later = await openScreen(ROUTE, { tabSpace: 78 }, newClient());
  assert.ok(await later.until(() => later.has('도우미가 다시 짜지 않아요')));
  assert.equal(sheet(later), undefined);
});

test('7k 다른 화면에 다녀온 사이 남은 돈이 바뀜: 알림창 없이 7l', async () => {
  const screen = await open7k('7k-all', '새 차용증에\n서명해 주세요');
  await screen.run(() => setFocused(false));
  changeMock.answerMockChange(changeId(DOYUN), 'EXPIRED', AT, { endReason: 'SCHEDULE_CHANGED' });
  const titles: (string | undefined)[] = [];
  await screen.run(() => setFocused(true));
  assert.ok(
    await screen.until(() => {
      titles.push(sheet(screen)?.title);
      return screen.has('도우미가 다시 짜지 않아요');
    }, 3_000),
    '돌아오면 5초를 기다리지 않고 바로 새로 읽는다',
  );
  await screen.wait(600);
  titles.push(sheet(screen)?.title);
  assert.deepEqual([...new Set(titles)], [undefined]);
});

test('7k 다녀온 뒤에도 열려 있었으면, 그 뒤에 끝난 것은 a4 로 알린다', async () => {
  const screen = await open7k('7k-all', '새 차용증에\n서명해 주세요');
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  await screen.wait(1_000);
  changeMock.answerMockChange(changeId(DOYUN), 'EXPIRED', AT, { endReason: 'SCHEDULE_CHANGED' });
  assert.ok(await screen.until(() => sheet(screen)?.title === '그사이 남은 돈이 바뀌었어요', 10_000));
});

test('7k 취소 결과를 몰라 다시 눌렀는데 이미 거둬짐: 「요청을 취소했어요」 뒤 7j', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  const batchId = changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
  let calls = 0;
  changeApi.cancelChangeBatch = () => {
    calls += 1;
    return Promise.reject(lost());
  };
  await screen.press('요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  assert.equal(toasted(), null);
  changeMock.mockCancelBatch(batchId, AT);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
  assert.equal(toasted()?.message, '요청을 취소했어요');
  assert.equal(calls, 1, '다시 거두지 않는다');
});

type Detail = { pendingChange: { batchId: number | null } | null } | undefined;
const detailIn = (client: ReturnType<typeof newClient>, id: number) => client.getQueryData(contractKeys.detail(id)) as Detail;
/** 7j 에서 안 2(도윤님 약속만)를 골라 보낸다 */
const sendDoyunOnly = async (screen: Screen) => {
  await tap(screen, '다른 안 보기');
  await tap(screen, '안 2');
  await screen.press('고른 안으로 돌아가기');
  await screen.press('이대로 도윤님께 보내기');
};
const waitsDoyun = (screen: Screen) => screen.has('도윤님 답을\n기다리고 있어요');

for (const how of ['실패함', '3초 늦음', '실패하고, 취소 앞에 떠난 읽기가 늦게 옴'] as const) {
  test(`7k 취소 뒤 유나님 약속 다시 읽기가 ${how}: 한 분께만 보내도 불러오는 중에 멈추지 않고 s5`, async () => {
    const client = newClient();
    const screen = await openAt('7j', on7j, {}, client);
    await screen.press(SEND);
    assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && detailIn(client, YUNA)?.pendingChange != null));
    const batchId = changeMock.lastMockChange(YUNA)?.batchId;
    const read = contractApi.getContract;
    const cancelled = changeApi.cancelChangeBatch;
    let release = () => undefined as void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let left = false;
    const slowDown = () => {
      contractApi.getContract = async (id) => {
        if (id !== YUNA) return read(id);
        if (how === '3초 늦음') await new Promise((resolve) => setTimeout(resolve, 3_000));
        else throw lost();
        return read(id);
      };
    };
    if (how.includes('떠난')) {
      contractApi.getContract = async (id) => {
        const value = await read(id);
        if (id === YUNA) {
          left = true;
          await gate;
        }
        return value;
      };
      assert.ok(await screen.until(() => left, 8_000));
    }
    changeApi.cancelChangeBatch = async (...args) => {
      await cancelled(...args);
      slowDown();
    };
    await screen.press('요청 취소하기');
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
    release();
    await screen.wait(100);
    assert.equal(detailIn(client, YUNA)?.pendingChange, null, '거둔 묶음이 캐시에 남지 않는다');
    await sendDoyunOnly(screen);
    assert.ok(await screen.until(() => waitsDoyun(screen), 1_500));
    assert.notEqual(batchId, null);
    // 그 뒤로도 옛 묶음으로 돌아가지 않는다
    const seen: boolean[] = [];
    await screen.until(() => {
      seen.push(waitsDoyun(screen));
      return false;
    }, 6_000);
    assert.ok(!seen.includes(false));
    assert.deepEqual([changeMock.lastMockChange(DOYUN)?.status, changeMock.lastMockChange(YUNA)?.status], ['PENDING', 'WITHDRAWN']);
  });
}

test('7k 취소: 그사이 그 약속에 열린 다른 요청은 캐시에서 지우지 않는다', async () => {
  for (const other of [{ batchId: 9999, requesterRole: 'BORROWER' }, { batchId: null, requesterRole: 'LENDER' }]) {
    const client = newClient();
    const screen = await openAt('7k', (now) => bubble(now) === '답을 기다려요', {}, client);
    const read = contractApi.getContract;
    const cancelled = changeApi.cancelChangeBatch;
    changeApi.cancelChangeBatch = async (...args) => {
      await cancelled(...args);
      contractApi.getContract = (id) => (id === YUNA ? Promise.reject(lost()) : read(id));
      client.setQueryData(contractKeys.detail(YUNA), (old: object | undefined) => ({ ...old, pendingChange: { ...changeMock.lastMockChange(YUNA), ...other } }));
    };
    await screen.press('요청 취소하기');
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
    assert.deepEqual([detailIn(client, YUNA)?.pendingChange?.batchId, detailIn(client, DOYUN)?.pendingChange], [other.batchId, null]);
    await closeScreens();
    for (const module of [contractApi, changeApi]) restore(module);
  }
});

/** 유나님 약속은 이제부터 다시 읽지 못한다. 캐시에는 끝난 묶음의 요청이 남는다 */
const failYuna = () => {
  const read = contractApi.getContract;
  contractApi.getContract = (id) => (id === YUNA ? Promise.reject(lost()) : read(id));
};

test('다른 기기에서 취소했는데 유나님 약속을 다시 못 읽음: 한 분께만 보내면 앞에 본 묶음에 머물지 않고 s5', async () => {
  const client = newClient();
  const screen = await openAt('7k', (now) => bubble(now) === '답을 기다려요', {}, client);
  const batchId = changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
  failYuna();
  changeMock.mockCancelBatch(batchId, AT);
  assert.ok(await screen.until(() => on7j(screen), 10_000));
  assert.equal(detailIn(client, YUNA)?.pendingChange?.batchId, batchId);
  await sendDoyunOnly(screen);
  assert.ok(await screen.until(() => waitsDoyun(screen)));
});

test('거절로 끝난 묶음 뒤 새 요청안: 유나님 약속을 다시 못 읽어도, 한 분께만 보내면 옛 묶음의 7l 이 아니라 s5', async () => {
  const client = newClient();
  const screen = await openAt('7k', (now) => bubble(now) === '답을 기다려요', {}, client);
  const batchId = changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
  failYuna();
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요'), 10_000));
  assert.equal(detailIn(client, YUNA)?.pendingChange?.batchId, batchId);
  // 새 요청안: 거절된 것과 다르게 둘째 줄을 하루 미룬다. 도윤님께 보낸 뒤에는 보냄
  type Item = { after: { dueDate: string }[] };
  const later = (item: Item) => ({ ...item, after: item.after.map((row, index) => (index === 1 ? { ...row, dueDate: new Date(Date.parse(`${row.dueDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) } : row)) });
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    const draft = value.draft as unknown as { items: Item[]; options: { items: Item[] }[] };
    const next = { ...draft, draftId: 'next-draft', status: changeMock.lastMockChange(DOYUN)?.status === 'PENDING' ? 'SENT' : 'READY', items: draft.items.map(later), options: draft.options.map((option) => ({ ...option, items: option.items.map(later) })) };
    return { ...value, draft: next, lastRejection: null };
  };
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => on7j(screen)));
  const seen: boolean[] = [];
  await sendDoyunOnly(screen);
  assert.ok(
    await screen.until(() => {
      seen.push(screen.has('도우미가 다시 짜지 않아요'));
      return waitsDoyun(screen);
    }),
  );
  assert.ok(!seen.includes(true));
});

for (const [name, scenario, title] of [['취소', '7k', '답을 기다려요'], ['서명하러 가기 전 확인', '7k-all', '새 차용증에\n서명해 주세요']] as const) {
  test(`7k ${name} 도중 로그아웃이나 계정 바뀜: 화면도 토스트도 바뀌지 않는다`, async () => {
    const screen = await (scenario === '7k' ? open7k(scenario, title) : open7kSign());
    const read = changeApi.getChangeBatch;
    const cancelled = changeApi.cancelChangeBatch;
    let release = () => undefined as void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    if (scenario === '7k') {
      changeApi.cancelChangeBatch = async (...args) => {
        await cancelled(...args);
        await gate;
      };
      await screen.press('요청 취소하기');
      await screen.run(() => sheet(screen)?.primary.onPress());
      assert.ok(await screen.until(() => changeMock.lastMockChange(DOYUN)?.status === 'WITHDRAWN'));
    } else {
      changeApi.getChangeBatch = async (...args) => {
        const batch = await read(...args);
        await gate;
        return batch;
      };
      await screen.press(SIGN);
      await screen.wait(500);
    }
    await clearTokens();
    release();
    await screen.wait(200);
    assert.equal(bubble(screen), title);
    assert.deepEqual([screen.navigations, toasted(), sheet(screen)?.title], [[], null, undefined]);
  });
}

test('7k 취소를 묻는 사이 끝남: 말없이 그 상태의 화면으로. 결과를 모르면 묶음을 읽어 본다', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  await screen.press('요청 취소하기');
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요')));
  assert.equal(sheet(screen), undefined);
  assert.equal(toasted(), null, '취소했다고 하지 않는다');
  await closeScreens();
  const other = await open7k('7k', '답을 기다려요');
  const real = changeApi.cancelChangeBatch;
  changeApi.cancelChangeBatch = () => Promise.reject(lost());
  await other.press('요청 취소하기');
  await other.run(() => sheet(other)?.primary.onPress());
  assert.ok(await other.until(() => sheet(other)?.title === '연결이 잠시 끊겼어요'));
  // 이번에는 취소됐지만 응답만 잃는다
  changeApi.cancelChangeBatch = async (...args) => {
    await real(...args);
    throw lost();
  };
  await other.run(() => sheet(other)?.primary.onPress());
  assert.ok(await other.until(() => on7j(other) && !sheet(other)));
  assert.equal(toasted()?.message, '요청을 취소했어요');
});

test('7k 못 읽음: 요청안으로 채우지 않는다. 묶음을 못 읽으면 a11, 약속 상세를 못 읽으면 그 자리만 불러오는 중', async () => {
  failBatch();
  const screen = await openAt('7k', (now) => sheet(now)?.title === '연결이 잠시 끊겼어요');
  assert.ok(!screen.has('답 기다림'));
  restore(changeMock);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && !sheet(screen)));
  await closeScreens();
  const read = contractApi.getContract;
  contractApi.getContract = (id) => (id === YUNA ? Promise.reject(lost()) : read(id));
  const half = await openAt('7k', (now) => bubble(now) === '답을 기다려요');
  assert.ok(await half.until(() => half.parts('InstallmentList').length === 1));
  assert.ok(half.has('불러오는 중이에요'));
});

const refetchAll = (screen: Screen, client: ReturnType<typeof newClient>) => screen.run(() => client.refetchQueries());
const code403 = () => apiError('NOT_PARTY', '', 403);
/** ms 동안 늘 참인지 */
const stays = async (screen: Screen, check: () => boolean, ms = 700) => {
  const seen: boolean[] = [];
  await screen.until(() => {
    seen.push(check());
    return false;
  }, ms);
  return !seen.includes(false);
};
/** 약속 상세를 이 오류로만 답하게 한다. id 를 주면 그 약속만 */
const failDetail = (error: Error, id?: number) => {
  const { getContract } = originals.find(([one]) => one === contractApi)?.[1] as typeof contractApi;
  contractApi.getContract = (one) => (id === undefined || one === id ? Promise.reject(error) : getContract(one));
};
const failBatchWith = (error: Error) => {
  changeMock.mockChangeBatch = () => {
    throw error;
  };
};
const on7l = (screen: Screen) => screen.has('도우미가 다시 짜지 않아요');

for (const [name, error] of [['내 묶음이 아님', code403()], ['없어진 묶음', apiError('BATCH_NOT_FOUND', '', 404)]] as const) {
  test(`7k 를 보는 사이 묶음을 볼 수 없게 됨(${name}): 앞 내용을 감추고, 통신 오류가 이어져도 되살아나지 않으며, 새로 읽히면 다시 보인다`, async () => {
    const client = newClient();
    const screen = await openAt('7k-all', (now) => able(now, SIGN), {}, client);
    const hiddenNow = () => sheet(screen)?.title === '연결이 잠시 끊겼어요' && !screen.has('유나') && screen.button(SIGN) === undefined && screen.button('요청 취소하기') === undefined;
    failBatchWith(error);
    await refetchAll(screen, client);
    assert.ok(await screen.until(hiddenNow));
    failBatchWith(lost());
    await refetchAll(screen, client);
    assert.ok(await stays(screen, hiddenNow));
    restore(changeMock);
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => able(screen, SIGN) && !sheet(screen)));
  });
}

test('7k 를 보는 사이 한 약속을 볼 수 없게 됨: 그 자리만 비우고 서명 버튼을 뺀다. 통신 오류가 이어져도 그대로, 새로 읽히면 다시 보인다', async () => {
  const client = newClient();
  const screen = await openAt('7k-all', (now) => able(now, SIGN) && now.parts('InstallmentList').length === 2, {}, client);
  const hiddenNow = () => screen.parts('InstallmentList').length === 1 && screen.has('불러오는 중이에요') && screen.button(SIGN) === undefined && bubble(screen) === '최신 내용을\n확인하고 있어요' && !sheet(screen);
  failDetail(code403(), YUNA);
  await refetchAll(screen, client);
  assert.ok(await screen.until(hiddenNow));
  failDetail(lost(), YUNA);
  await refetchAll(screen, client);
  assert.ok(await stays(screen, hiddenNow));
  restore(contractApi);
  await refetchAll(screen, client);
  assert.ok(await screen.until(() => able(screen, SIGN) && screen.parts('InstallmentList').length === 2));
});

test('7k 볼 수 없게 된 뒤 묶음이 끝남: 7l 로 가는 길을 막지 않는다', async () => {
  for (const what of ['묶음', '약속'] as const) {
    const client = newClient();
    const screen = await openAt('7k', (now) => bubble(now) === '답을 기다려요' && now.parts('InstallmentList').length === 2, {}, client);
    if (what === '묶음') failBatchWith(code403());
    else failDetail(code403());
    await refetchAll(screen, client);
    assert.ok(await screen.until(() => screen.parts('InstallmentList').length === 0), what);
    changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
    if (what === '묶음') restore(changeMock);
    await refetchAll(screen, client);
    assert.ok(await screen.until(() => on7l(screen) && !sheet(screen)), what);
    await closeScreens();
    for (const module of [contractApi, changeMock]) restore(module);
    helperMock.resetHelperMock();
    useHelperSeen.getState().reset();
  }
});

test('볼 수 없는 약속이나 묶음이 있어도 7j 와 7l 은 가려지지 않는다', async () => {
  for (const [scenario, ready] of [['7j', on7j], ['7l', on7l]] as const) {
    const client = newClient();
    const screen = await openAt(scenario, ready, {}, client);
    assert.ok(await screen.until(() => client.isFetching() === 0));
    failBatchWith(code403());
    failDetail(code403());
    await refetchAll(screen, client);
    assert.ok(await stays(screen, () => ready(screen) && !sheet(screen), 1_500), scenario);
    await closeScreens();
    for (const module of [contractApi, changeMock]) restore(module);
    helperMock.resetHelperMock();
  }
});

// ─── 7l ─────────────────────────────────────────────────

const ENDED = [
  ['7l', '거절했어요'],
  ['7l-noreason', '거절했어요'],
  ['7l-expired', '답 없음'],
  ['7l-sign', '함께 취소됐어요'],
  ['7l-changed', '함께 취소됐어요'],
] as const;
for (const [scenario, chip] of ENDED) {
  test(`${scenario}: 원래대로라고 말하고, 「도우미에서 다시 짜기」는 약속 고르기로. 다시 와도 7l 로 돌아가지 않는다`, async () => {
    const screen = await openAt(scenario, (now) => bubble(now) === '두 약속 모두\n원래대로예요');
    assert.ok(screen.has(chip));
    assert.equal(screen.has('님이 남긴 거절 이유'), scenario === '7l');
    await screen.press('도우미에서 다시 짜기');
    assert.ok(await screen.until(() => onPick(screen)));
    assert.equal(hidden(), false);
    await closeScreens();
    const again = await openScreen(ROUTE, { tabSpace: 78 }, newClient());
    assert.ok(await again.until(() => onPick(again)));
  });
}

/** 앱을 새로 켰는데 서버의 요청안은 아직 보냄(SENT)이고 약속에는 열린 요청이 없음 */
const stillSent = () => {
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return value.draft?.status === 'REJECTED' ? { ...value, draft: { ...value.draft, status: 'SENT' }, lastRejection: null } : value;
  };
};

test('7k 묶음은 끝났는데 요청안이 아직 보냄: 바로 7l. 「다시 짜기」를 누르면 약속 고르기에 머물고 7l 로 돌아오지 않는다', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  stillSent();
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요'), 10_000));
  assert.ok(await screen.until(() => screen.has('어려워요')), '거절 이유');
  await screen.press('도우미에서 다시 짜기');
  assert.ok(await screen.until(() => onPick(screen)));
  const seen: boolean[] = [];
  await screen.until(() => {
    seen.push(onPick(screen));
    return false;
  }, 6_000);
  assert.ok(!seen.includes(false));
  // 그 뒤 서버의 요청안도 거절로 바뀌면 거절 칸이 있는 약속 고르기(b7)
  restore(helperMock);
  assert.ok(await screen.until(() => onPick(screen) && screen.has('도윤님이 거절했어요'), 10_000));
  assert.ok(!screen.has('도우미가 다시 짜지 않아요'));
});

test('7k 에서 7l 로 간 뒤 요청안이 거절로 바뀌어도 불러오는 중으로 돌아가지 않는다', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  stillSent();
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요'), 10_000));
  restore(helperMock);
  const seen: boolean[] = [];
  await screen.until(() => {
    seen.push(screen.has('도우미가 다시 짜지 않아요'));
    return false;
  }, 6_500);
  assert.ok(!seen.includes(false));
});

test('7k 를 보는 동안 남은 돈이 바뀌고 요청안은 아직 보냄: a4 를 먼저, 닫으면 7l. 다녀오면 a4 가 뜨지 않는다', async () => {
  const screen = await open7k('7k-all', '새 차용증에\n서명해 주세요');
  stillSent();
  changeMock.answerMockChange(changeId(DOYUN), 'EXPIRED', AT, { endReason: 'SCHEDULE_CHANGED' });
  let early = false;
  assert.ok(
    await screen.until(() => {
      const told = sheet(screen)?.title === '그사이 남은 돈이 바뀌었어요';
      early ||= !told && screen.has('도우미가 다시 짜지 않아요');
      return told;
    }, 10_000),
  );
  assert.equal(early, false, '7l 이 a4 보다 먼저 보이지 않는다');
  await screen.run(() => sheet(screen)?.onClose());
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요') && !sheet(screen)));
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  await screen.wait(1_000);
  assert.ok(screen.has('도우미가 다시 짜지 않아요'));
  assert.equal(sheet(screen), undefined);
});

test('7k 다른 기기에서 취소했는데 요청안이 계속 보냄: 불러오는 중에 갇히지 않고 약속 고르기, 요청안이 돌아오면 7j', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return value.draft?.status === 'READY' ? { ...value, draft: { ...value.draft, status: 'SENT' } } : value;
  };
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => onPick(screen), 10_000));
  assert.ok(!screen.has('거절했어요'));
  restore(helperMock);
  assert.ok(await screen.until(() => on7j(screen), 10_000));
});

test('요청안은 보냄인데 열린 요청이 없음: 끝난 묶음을 찾아 7l, 그 뒤 약속 고르기', async () => {
  stillSent();
  const screen = await openAt('7l', (now) => bubble(now) === '두 약속 모두\n원래대로예요');
  assert.ok(screen.has('거절했어요'));
  await screen.press('도우미에서 다시 짜기');
  assert.ok(await screen.until(() => onPick(screen)));
});

test('요청안은 보냄인데 열린 요청도 끝난 묶음도 없음: 처음 화면(s1). 새로 읽지 못하면 정하지 않고 a11', async () => {
  stillSent();
  changeMock.mockChangeHistory = () => ({ groups: [], limits: {} });
  const screen = await openAt('7l', onPick);
  assert.ok(!screen.has('거절했어요'));
  await closeScreens();
  let calls = 0;
  const read = contractApi.getContract;
  contractApi.getContract = (id) => {
    calls += 1;
    return calls > 2 ? Promise.reject(lost()) : read(id);
  };
  const blind = await openAt('7l', (now) => sheet(now)?.title === '연결이 잠시 끊겼어요');
  assert.equal(onPick(blind), false);
  contractApi.getContract = read;
  await blind.run(() => sheet(blind)?.primary.onPress());
  assert.ok(await blind.until(() => onPick(blind) && !sheet(blind)));
});

test('요청안은 보냄인데 열린 요청이 없음: 캐시에 남은 옛 이력으로 s1 이나 옛 묶음의 7l 을 잠깐이라도 보이지 않는다', async () => {
  stillSent();
  const ended = (now: Screen) => bubble(now) === '두 약속 모두\n원래대로예요';
  const seen: string[] = [];
  const watch = (done: (now: Screen) => boolean) => (now: Screen) => {
    seen.push(onPick(now) ? 's1' : ended(now) ? '7l' : '불러오는 중');
    return done(now);
  };
  // 캐시: 끝난 묶음이 없던 때의 이력, 새 이력: 끝난 묶음 있음
  const client = newClient();
  for (const id of [DOYUN, YUNA]) client.setQueryData(changeKeys.history(id), { groups: [], limits: {} });
  await openAt('7l', watch(ended), {}, client);
  assert.ok(!seen.includes('s1'));
  const old = [DOYUN, YUNA].map((id) => [id, client.getQueryData(changeKeys.history(id))] as const);
  await closeScreens();
  // 캐시: 옛 묶음이 있는 이력, 새 이력: 없음
  seen.length = 0;
  changeMock.mockChangeHistory = () => ({ groups: [], limits: {} });
  const next = newClient();
  for (const [id, history] of old) next.setQueryData(changeKeys.history(id), history);
  await openAt('7l', watch(onPick), {}, next);
  assert.ok(!seen.includes('7l'));
});

test('요청안은 보냄인데 열린 요청이 없음: 이력을 못 읽으면 s1 로 정하지 않고 a11, 다시 읽히면 7l', async () => {
  stillSent();
  const read = changeMock.mockChangeHistory;
  changeMock.mockChangeHistory = () => {
    throw lost();
  };
  const seen: boolean[] = [];
  const screen = await openAt('7l', (now) => {
    seen.push(onPick(now));
    return sheet(now)?.title === '연결이 잠시 끊겼어요';
  });
  changeMock.mockChangeHistory = read;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(
    await screen.until(() => {
      seen.push(onPick(screen));
      return bubble(screen) === '두 약속 모두\n원래대로예요' && !sheet(screen);
    }),
  );
  assert.ok(!seen.includes(true));
});

test('방금 보냈는데 약속에 요청이 늦게 보임: s1 이 잠깐도 보이지 않고 7k', async () => {
  const screen = await open7j('7j-lost');
  const read = contractApi.getContract;
  let hiding = 0;
  // 보낸 뒤 처음 한 번씩은 열린 요청이 아직 안 보인다
  contractApi.getContract = async (id) => {
    const contract = (await read(id)) as { pendingChange: unknown };
    if (!sent(DOYUN) || hiding >= 2) return contract;
    hiding += 1;
    return { ...contract, pendingChange: null };
  };
  await screen.press(SEND);
  const seen: boolean[] = [];
  assert.ok(
    await screen.until(() => {
      seen.push(onPick(screen));
      return bubble(screen) === '답을 기다려요';
    }),
  );
  assert.equal(hiding, 2);
  assert.ok(!seen.includes(true));
});

test('7k 묶음은 거둬졌는데 요청안은 보냄이고 약속을 새로 읽지 못함: 불러오는 중에 갇히지 않고 a11, 다시 읽히면 약속 고르기', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return value.draft?.status === 'READY' ? { ...value, draft: { ...value.draft, status: 'SENT' } } : value;
  };
  const read = contractApi.getContract;
  contractApi.getContract = () => Promise.reject(lost());
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요', 10_000));
  assert.equal(onPick(screen), false);
  contractApi.getContract = read;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => onPick(screen) && !sheet(screen)));
});

/** 다른 기기에서 두 약속에 새로 보낸다. days 는 새 일정의 둘째 줄을 미루는 날 수 */
const sendElsewhere = async (assistantDraftId: string, days = 0) => {
  const items = [DOYUN, YUNA].map((contractId) => {
    const { type, after, message } = changeMock.lastMockChange(contractId) as unknown as { type: string; after: { dueDate: string }[]; message: string };
    const moved = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    return { contractId, type, message, newSchedule: after.map((row, index) => (index === 1 ? { ...row, dueDate: moved(row.dueDate) } : row)) };
  });
  await changeApi.createChangeBatch({ items, assistantDraftId });
};

test('다른 기기에서 보낸 다음 묶음이 거절됨: 이력을 새로 읽는 동안 앞 묶음의 7l 을 보이지 않는다', async () => {
  const screen = await openAt('7l', (now) => now.has('한 번에 받고 싶어요'));
  await screen.run(() => setFocused(false));
  await sendElsewhere('other-draft', 1);
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
  const latest = draftMock.mockAssistantLatest;
  let came = false;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    came = true;
    return { ...value, draft: value.draft && { ...value.draft, draftId: 'other-draft' } };
  };
  const history = changeMock.mockChangeHistory;
  let release = () => undefined as void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  // 이력 응답만 늦다
  const call = mockApi.mockCall;
  changeMock.mockChangeHistory = (...args) => ({ ...(history(...args) as object), late: true });
  mockApi.mockCall = async (work) => {
    const value = await call(work);
    if ((value as { late?: boolean } | undefined)?.late) await gate;
    return value;
  };
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => came));
  await screen.wait(300);
  assert.ok(!screen.has('도우미가 다시 짜지 않아요'), '앞 묶음의 7l');
  release();
  assert.ok(await screen.until(() => screen.has('이번에는 어려워요')));
  assert.ok(!screen.has('한 번에 받고 싶어요'));
});

test('다른 기기에서 보낸 다음 묶음이 거절됐는데 이력을 새로 읽지 못함: 앞 묶음의 7l 이 아니라 약속 고르기, 다시 읽히면 새 묶음의 7l', async () => {
  const screen = await openAt('7l', (now) => now.has('한 번에 받고 싶어요'));
  const history = changeMock.mockChangeHistory;
  let failed = 0;
  const failHistory = () => {
    changeMock.mockChangeHistory = () => {
      failed += 1;
      throw lost();
    };
  };
  const comeBack = async () => {
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
  };
  // 같은 요청안이면 다시 읽기가 실패해도 앞에 읽은 이력이 맞다
  failHistory();
  await comeBack();
  assert.ok(await screen.until(() => failed > 0));
  await screen.wait(300);
  assert.ok(screen.has('도우미가 다시 짜지 않아요') && screen.has('한 번에 받고 싶어요'));
  changeMock.mockChangeHistory = history;
  await comeBack();
  await screen.wait(500);
  await sendElsewhere('other-draft', 1);
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return { ...value, draft: value.draft && { ...value.draft, draftId: 'other-draft' }, lastRejection: { ...(value.lastRejection as object), reason: '이번에는 어려워요' } };
  };
  failHistory();
  await comeBack();
  assert.ok(await screen.until(() => onPick(screen)));
  await screen.wait(300);
  assert.ok(onPick(screen) && screen.has('이번에는 어려워요') && !screen.has('도우미가 다시 짜지 않아요'));
  changeMock.mockChangeHistory = history;
  await comeBack();
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요') && screen.has('이번에는 어려워요')));
});

test('7l 이력을 못 읽음: 회차 줄 없이 이름과 답 상태만 보이고, 다시 읽히면 원래 일정이 채워진다', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  const history = changeMock.mockChangeHistory;
  changeMock.mockChangeHistory = () => {
    throw lost();
  };
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '어려워요' });
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요'), 10_000));
  await screen.wait(500);
  assert.ok(screen.has('거절했어요') && screen.has('함께 취소됐어요') && screen.has('어려워요'));
  assert.deepEqual([screen.has('그대로'), screen.has('바꾸려던 일정'), screen.parts('RailDot').length], [false, false, 0]);
  changeMock.mockChangeHistory = history;
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.has('그대로') && screen.has('바꾸려던 일정')));
});

for (const how of ['다시 읽힘', '다시 읽기가 실패함'] as const) {
  test(`7l 을 보는 채 같은 약속의 다른 요청안 거절로 바뀜(이력은 저절로 새로 읽지 않음), ${how}: 앞 묶음의 일정과 이유를 보이지 않고 이력을 한 번만 더 읽는다`, async () => {
    const client = newClient();
    const screen = await openAt('7l', (now) => now.has('한 번에 받고 싶어요') && now.has('그대로'), {}, client);
    assert.ok(await screen.until(() => client.isFetching() === 0));
    await sendElsewhere('other-draft', 1);
    changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
    const latest = draftMock.mockAssistantLatest;
    draftMock.mockAssistantLatest = (...args) => {
      const value = latest(...args);
      return { ...value, draft: value.draft && { ...value.draft, draftId: 'other-draft' }, lastRejection: { ...(value.lastRejection as object), reason: '이번에는 어려워요' } };
    };
    const history = changeMock.mockChangeHistory;
    let reads = 0;
    changeMock.mockChangeHistory = (...args) => {
      reads += 1;
      if (how === '다시 읽기가 실패함') throw lost();
      return history(...args);
    };
    // 마지막 실행만 다시 읽힘
    await screen.run(() => void client.refetchQueries({ queryKey: assistantKeys.latest, exact: true }));
    const isNew = () => screen.has('이번에는 어려워요') && (how === '다시 읽힘' ? screen.has('도우미가 다시 짜지 않아요') : onPick(screen));
    assert.ok(await screen.until(isNew));
    // 다시 읽힘: 이번 이력 하나와 7l 카드 두 장의 이력. 실패: 하나로 끝
    const seen: boolean[] = [];
    await screen.until(() => {
      seen.push(isNew() && !screen.has('한 번에 받고 싶어요'));
      return false;
    }, 1_500);
    assert.ok(!seen.includes(false));
    assert.ok(reads >= 1 && reads <= (how === '다시 읽힘' ? 3 : 1), `${reads}번`);
    if (how === '다시 읽힘') return;
    changeMock.mockChangeHistory = history;
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요') && screen.has('이번에는 어려워요')));
  });
}

/** 두 약속 모두 서명이 끝나 묶음이 확정됨(CONFIRMED). 요청안은 lag 를 풀 때까지 보냄 */
const confirmBatch = () => {
  for (const id of [DOYUN, YUNA]) Object.assign(changeMock.lastMockChange(id) as object, { status: 'APPLIED' });
  const latest = draftMock.mockAssistantLatest;
  const lag = { on: true };
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return lag.on && value.draft?.status === 'DONE' ? { ...value, draft: { ...value.draft, status: 'SENT' } } : value;
  };
  return lag;
};

test('7k 를 보는 동안 묶음이 확정됐는데 요청안은 아직 보냄: 불러오는 중에 머물지 않고 s1, 취소와 서명 버튼이 없다', async () => {
  const screen = await open7k('7k-all', '새 차용증에\n서명해 주세요');
  const batchId = changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
  let cancels = 0;
  changeApi.cancelChangeBatch = () => {
    cancels += 1;
    return Promise.reject(lost());
  };
  // 취소 확인을 띄워 둔 채 확정돼도 그 버튼이 남지 않는다
  await screen.press('요청 취소하기');
  assert.equal(sheet(screen)?.title, '요청을 취소할까요?');
  const lag = confirmBatch();
  assert.equal(((await changeApi.getChangeBatch(batchId)) as ChangeBatch).status, 'CONFIRMED');
  assert.ok(await screen.until(() => onPick(screen), 10_000));
  const wrong: boolean[] = [];
  const watch = (ms: number) =>
    screen.until(() => {
      wrong.push(!onPick(screen) || Boolean(sheet(screen)) || Boolean(screen.button('요청 취소하기')) || Boolean(screen.button(SIGN)) || Boolean(screen.button(SEND)));
      return false;
    }, ms);
  await watch(1_500);
  // 요청안이 확정(DONE)으로 바뀌어도 그대로
  lag.on = false;
  await watch(6_000);
  assert.ok(!wrong.includes(true));
  assert.equal(hidden(), false);
  assert.equal(cancels, 0);
});

test('확정된 묶음 번호가 다시 못 읽은 약속에 남아도, 새 요청안을 한 분께만 보내면 s5', async () => {
  const client = newClient();
  const screen = await openAt('7k-all', (now) => bubble(now) === '새 차용증에\n서명해 주세요', {}, client);
  const batchId = changeMock.lastMockChange(DOYUN)?.batchId ?? 0;
  failYuna();
  confirmBatch();
  assert.ok(await screen.until(() => onPick(screen), 10_000));
  assert.equal(detailIn(client, YUNA)?.pendingChange?.batchId, batchId);
  const latest = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = latest(...args);
    return { ...value, draft: value.draft && { ...value.draft, draftId: 'next-draft', status: changeMock.lastMockChange(DOYUN)?.status === 'PENDING' ? 'SENT' : 'READY' } };
  };
  assert.ok(await screen.until(() => on7j(screen), 10_000));
  await sendDoyunOnly(screen);
  assert.ok(await screen.until(() => waitsDoyun(screen)));
});

test('같은 요청안을 다른 기기에서 거두고 다시 보냈다가 거절됨: 앞에 본 묶음이 아니라 이력의 새 묶음으로 7l', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  const { draft } = (await assistantApi.getAssistantLatest()) as { draft: { draftId: string } };
  await screen.run(() => setFocused(false));
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  await sendElsewhere(draft.draftId);
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.has('도우미가 다시 짜지 않아요') && screen.has('이번에는 어려워요')));
});

test('7l 묶음을 못 읽으면 막히지 않고 약속 고르기(b7)', async () => {
  failBatch();
  const screen = await openAt('7l', onPick);
  assert.ok(screen.has('도윤님이 거절했어요'));
});

test('7k 다른 기기에서 취소하면 7l 이 아니라 7j', async () => {
  const screen = await open7k('7k', '답을 기다려요');
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => on7j(screen), 10_000));
  assert.equal(((await changeApi.getChangeBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0)) as ChangeBatch).endReason, 'WITHDRAWN');
});

// ─── 보냄 소식이 요청안에 늦게 닿는 서버(12-30 점검 C2) ───

/** 요청은 만들어졌는데 마지막 실행은 아직 READY 를 준다. left 번 그러고 나면 진짜 상태 */
function lateNews(left: number) {
  const late = { left, seen: 0 };
  const read = draftMock.mockAssistantLatest;
  draftMock.mockAssistantLatest = (...args) => {
    const value = read(...args);
    if (late.left <= 0 || !value.draft || value.draft.status === 'READY') return value;
    late.left -= 1;
    late.seen += 1;
    return { ...value, lastRejection: null, draft: { ...value.draft, status: 'READY' } };
  };
  return late;
}
/** 기다리는 동안 7j 가 한 번이라도 보였는지 */
function watch7j(screen: Screen) {
  const watch = { back: false };
  const until = (done: () => boolean, ms = 20_000) =>
    screen.until(() => {
      watch.back ||= on7j(screen);
      return done();
    }, ms);
  return { watch, until };
}

test('묶음을 보낸 뒤 서버가 몇 번 READY 를 주다가 SENT 를 줘도 7k 그대로, 거두면 7j', async () => {
  const screen = await open7j();
  const late = lateNews(3);
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  const { watch, until } = watch7j(screen);
  assert.ok(await until(() => late.left === 0), '5초마다 다시 읽는다');
  await until(() => false, 1_000);
  assert.deepEqual([watch.back, bubble(screen)], [false, '답을 기다려요']);
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => on7j(screen), 12_000));
});

test('묶음 보냄 소식이 닿기 전: 여기서 거두면 7j, 다시 보내면 7k, 다른 곳에서 거두면 7j', async () => {
  const screen = await open7j();
  lateNews(Infinity);
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && screen.canPress('요청 취소하기')));
  await screen.press('요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  const { watch, until } = watch7j(screen);
  await until(() => false, 1_500);
  assert.equal(watch.back, false);
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => on7j(screen), 12_000));
});

test('묶음 보냄 소식이 닿기 전: 앱을 다시 켜도 7k, 거절되면 7l 을 지키고 요청안이 바뀌어도 7l', async () => {
  const sender = await open7j();
  const late = lateNews(Infinity);
  await sender.press(SEND);
  assert.ok(await sender.until(() => bubble(sender) === '답을 기다려요'));
  await closeScreens();
  const screen = await openScreen(ROUTE, { tabSpace: 78 }, newClient());
  const { watch, until } = watch7j(screen);
  assert.ok(await until(() => bubble(screen) === '답을 기다려요'));
  assert.equal(watch.back, false);
  // 묶음이 끝난 것을 먼저 읽게 약속 상세는 그 뒤에 새로 읽힌다
  const read = contractApi.getContract;
  const kept = new Map<number, unknown>();
  for (const id of [DOYUN, YUNA]) kept.set(id, await read(id));
  const hold = { on: true };
  contractApi.getContract = (id) => (hold.on && kept.has(id) ? Promise.resolve(kept.get(id)) : read(id));
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
  assert.ok(await until(() => screen.has('도우미가 다시 짜지 않아요'), 12_000), '7l');
  hold.on = false;
  await until(() => false, 7_000);
  late.left = 0;
  await until(() => false, 7_000);
  assert.deepEqual([watch.back, screen.has('도우미가 다시 짜지 않아요')], [false, true]);
});

test('7j 에서 한 분께만 보낸 뒤 서버가 아직 READY 여도 s5, 거두면 7j', async () => {
  const screen = await open7j();
  const late = lateNews(3);
  await sendDoyunOnly(screen);
  assert.ok(await screen.until(() => waitsDoyun(screen)));
  const { watch, until } = watch7j(screen);
  assert.ok(await until(() => late.left === 0));
  await until(() => false, 1_000);
  assert.deepEqual([watch.back, waitsDoyun(screen)], [false, true]);
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => on7j(screen) && !sheet(screen)));
});

/** 화면의 시계를 앞으로. 시험마다 되돌린다 */
const later = (ms: number) => {
  Date.now = () => realNow() + ms;
};
/** 늦은 소식을 기다리는 60초(useHelperData LATE_NEWS_MS)만 짧게. 시험마다 되돌린다 */
const shortWait = (ms: number) => {
  globalThis.setTimeout = ((work: () => void, delay?: number, ...rest: []) => realTimeout(work, delay === 60_000 ? ms : delay, ...rest)) as typeof setTimeout;
};

/** 묶음 상태는 지금 값에 붙들어, 약속 상세가 먼저 읽히게 한다 */
function holdBatch() {
  const read = changeMock.mockChangeBatch;
  const old = read(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, () => '박도윤');
  const hold = { on: true };
  changeMock.mockChangeBatch = (...args) => (hold.on ? old : read(...args));
  return hold;
}
/** 약속 상세는 지금 값에 붙들어, 묶음 상태가 먼저 읽히게 한다 */
async function holdDetails() {
  const read = contractApi.getContract;
  const kept = new Map<number, unknown>();
  for (const id of [DOYUN, YUNA]) kept.set(id, await read(id));
  contractApi.getContract = (id) => (kept.has(id) ? Promise.resolve(kept.get(id)) : read(id));
}
const canceled7l = (screen: Screen) => screen.has('도우미가 다시 짜지 않아요');

for (const [how, answer] of [
  ['보낸 뒤 바로', 'REJECTED'],
  ['앱을 다시 켠 뒤', 'REJECTED'],
  ['앱을 다시 켠 뒤', 'EXPIRED'],
  ['보내고 60초가 넘은 뒤', 'REJECTED'],
] as const) {
  test(`묶음 보냄 소식이 닿기 전, ${how} ${answer}, 약속 상세가 먼저 읽힘: 7j 를 거치지 않고 7l`, async () => {
    let screen = await open7j();
    const late = lateNews(Infinity);
    await screen.press(SEND);
    assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
    if (how === '앱을 다시 켠 뒤') {
      await closeScreens();
      screen = await openScreen(ROUTE, { tabSpace: 78 }, newClient());
      assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
    } else if (how === '보내고 60초가 넘은 뒤') later(61_000);
    const hold = holdBatch();
    const { watch, until } = watch7j(screen);
    changeMock.answerMockChange(changeId(DOYUN), answer, AT, { reason: '이번에는 어려워요' });
    await until(() => false, 7_000);
    assert.deepEqual([watch.back, bubble(screen)], [false, '답을 기다려요'], '묶음을 읽기 전에는 7k 그대로');
    hold.on = false;
    assert.ok(await until(() => canceled7l(screen), 8_000), '7l');
    late.left = 0;
    await until(() => false, 7_000);
    assert.deepEqual([watch.back, canceled7l(screen)], [false, true]);
  });
}

test('묶음 보냄 소식이 닿기 전에 확정됨: 7j 가 아니라 약속 고르기', async () => {
  const screen = await open7j();
  const late = lateNews(Infinity);
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
  const { watch, until } = watch7j(screen);
  const hold = holdBatch();
  for (const id of [DOYUN, YUNA]) Object.assign(changeMock.lastMockChange(id) as object, { status: 'APPLIED' });
  await until(() => false, 7_000);
  hold.on = false;
  assert.ok(await until(() => onPick(screen), 8_000), 's1');
  late.left = 0;
  await until(() => false, 6_000);
  assert.deepEqual([watch.back, onPick(screen)], [false, true]);
});

test('묶음을 보낸 직후 약속 상세를 계속 못 읽어도 7k, 묶음이 거둬진 것을 읽으면 7j', async () => {
  for (const failed of [[DOYUN, YUNA], [YUNA]]) {
    const screen = await open7j();
    lateNews(Infinity);
    shortWait(500);
    const read = contractApi.getContract;
    contractApi.getContract = (id) => (failed.includes(id) ? Promise.reject(lost()) : read(id));
    await screen.press(SEND);
    assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요'));
    const { watch, until } = watch7j(screen);
    await until(() => false, 7_000);
    assert.deepEqual([watch.back, bubble(screen)], [false, '답을 기다려요'], '기다리는 시간이 지나도 그대로');
    changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
    assert.ok(await screen.until(() => on7j(screen), 12_000), '다른 기기에서 거둠');
    await closeScreens();
    restore(contractApi);
    restore(helperMock);
    helperMock.resetHelperMock();
  }
});

test('묶음이 거둬진 것을 읽었으면 약속 상세에 옛 요청이 남아 있어도 7j', async () => {
  const screen = await open7j();
  lateNews(Infinity);
  await screen.press(SEND);
  assert.ok(await screen.until(() => bubble(screen) === '답을 기다려요' && screen.canPress('요청 취소하기')));
  await screen.wait(1_000);
  await holdDetails();
  changeMock.mockCancelBatch(changeMock.lastMockChange(DOYUN)?.batchId ?? 0, AT);
  assert.ok(await screen.until(() => on7j(screen), 12_000));
  await screen.wait(1_000);
  assert.ok(on7j(screen));
});

test('7j 에서 한 분께만 보낸 뒤 보냄 소식보다 거절이 먼저: s5 를 지키다가 b7', async () => {
  const screen = await open7j();
  const late = lateNews(Infinity);
  await sendDoyunOnly(screen);
  assert.ok(await screen.until(() => waitsDoyun(screen)));
  await screen.wait(1_000);
  const { watch, until } = watch7j(screen);
  changeMock.answerMockChange(changeId(DOYUN), 'REJECTED', AT, { reason: '이번에는 어려워요' });
  let left = false;
  await until(() => ((left ||= !waitsDoyun(screen)), false), 8_000);
  assert.deepEqual([watch.back, left], [false, false]);
  late.left = 0;
  assert.ok(await until(() => screen.has('이번에는 어려워요'), 10_000), 'b7');
  assert.equal(watch.back, false);
});
