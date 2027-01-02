// F5d 상환 일정 도우미를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(15번)
// 목업 이야기는 fixtures/helper.ts(약속 1071 박도윤, 1072 정유나, 오늘 2027-02-21). 상황은 ?devState= 대신 setMockHelperScenario 로 바로 고른다.
// 약속 두 개 이상(7j, 7k, 7l)은 F5dHelper.bundle.test.ts. 글과 화면 고르기는 domain/helper.test.ts, 목업 처리는 fixtures/helper.test.ts 가 따로 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Helper from '../../../../domain/helper.ts';
import type * as Session from '../../../../lib/session.ts';
import type * as DevState from '../../../../store/devState.ts';
import { closeScreens, focusListenerCount, openScreen, pressHardwareBack, pressTab, query, real, setCanDismiss, setFocused, setTabBlur } from '../../../connect/shared/testing/renderScreen.ts';

type Schedule = { label: string; dueDate: string; amount: number }[];

const { useDevState } = real<typeof DevState>('store/devState');
const helperMock = real<{
  resetHelperMock: () => void;
  setMockHelperScenario: (value: string) => void;
  mockAssistantLatest: (...args: unknown[]) => Latest;
  mockStartRun: (forceOff: boolean, ids: readonly number[], key: string, source: unknown, now: number) => { runId: string; status: string };
}>('api/mock/fixtures/helper');
const { mockAssistantSettings } = real<{ mockAssistantSettings: (forceOff: boolean) => object }>('api/mock/fixtures/assistant');
const changeMock = real<{
  seedMockChange: (detail: unknown, list: unknown, body: { type: string; newSchedule: unknown }, at: string, role: string) => unknown;
  mockChangeHistory: (detail: unknown) => object;
  lastMockChange: (contractId: number) => { changeId: number; requestNo: number; status: string; before: Schedule; after: Schedule } | null;
  mockWithdrawChange: (changeId: number, now: string) => unknown;
  answerMockChange: (changeId: number, answer: string, at: string, extra?: object) => void;
}>('api/mock/fixtures/change');
const { useHelperSeen } = real<{ useHelperSeen: { getState: () => { reset: () => void } } }>('store/helperSeen');
const api = real<{
  getAssistantLatest: () => Promise<{ contracts: { contractId: number; selectable: boolean }[]; draft: { draftId: string; status: string } | null; run: { status: string } | null; lastRejection: object | null }>;
  discardAssistantDraft: (draftId: string) => Promise<unknown>;
  reviseAssistantDraft: (draftId: string, text: string, key: string) => Promise<unknown>;
  answerAssistantRun: (runId: string, body: { value: string }) => Promise<unknown>;
  mockHelperSource: (flags: object) => unknown;
  startAssistantRun: (ids: readonly number[], key: string) => Promise<unknown>;
}>('api/assistant');
const changeApi = real<Record<'createChange' | 'withdrawChange', (...args: unknown[]) => Promise<unknown>>>('api/change');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');
const { contractKeys } = real<{ contractKeys: { detail: (contractId: number) => readonly unknown[] } }>('api/contract');
const contractApi = real<{ getContract: (contractId: number) => Promise<unknown>; getInstallments: (contractId: number) => Promise<unknown> }>('api/contract');
const { goDone } = real<{ goDone: (contractId: number) => void }>('features/contract/shared/hooks/useDetailLinks');
const session = real<typeof Session>('lib/session');
const { SIGN_NOT_READY } = real<typeof Helper>('domain/helper');
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { id: number; message: string } | null }; setState: (state: object) => void } }>('ui/toast');

const ROUTE = { path: 'features/helper/borrower/F5dHelper/F5dHelper', name: 'F5dHelper' };
const DOYUN = 1071;
const YUNA = 1072;
// gcTime Infinity: 화면을 닫은 뒤 늦게 온 응답이 캐시에 들어가도 비우는 시계(5분)가 남지 않아 시험이 바로 끝난다
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000, gcTime: Infinity } } });

const readContract = contractApi.getContract;
/** 시험이 바꿔 끼우는 요청들. 시험마다 되돌린다 */
const originals = [contractApi, api, changeApi, helperMock, changeMock].map((module) => [module, { ...module }] as const);
const lost = () => apiError('NETWORK_ERROR', '', 0);
const AI = { type: 'SPLIT', source: 'AI' };

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Action = { label: string; onPress: () => void; busy?: boolean };
type SheetProps = { title: string; body: string; primary: Action; secondary?: Action };
type PressProps = { accessibilityLabel?: string; accessibilityRole?: string; onPress?: () => void; disabled?: boolean; accessibilityState?: { checked?: boolean } };
type StepCardProps = { header?: { title: string; index?: number; total?: number } };

const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const plate = (screen: Screen, title: string) => screen.parts('StepCard').some((part) => (part as StepCardProps).header?.title === title);
const link = (screen: Screen, label: string) => (screen.parts('Pressable') as PressProps[]).find((part) => part.accessibilityLabel === label);
const starts = (screen: Screen, text: string) => (screen.parts('Pressable') as PressProps[]).find((part) => part.accessibilityLabel?.startsWith(text));
const tap = (screen: Screen, label: string) => screen.run(() => link(screen, label)?.onPress?.());
/** 버튼이 있고 흐리지도 잠기지도 않음 */
const able = (screen: Screen, label: string) => screen.canPress(label) && !(screen.button(label) as { faded?: boolean }).faded;
const pose = (screen: Screen) => (screen.parts('Otter')[0] as { pose: string } | undefined)?.pose;
const badges = (screen: Screen) => (screen.parts('Badge') as { label: string }[]).map((part) => part.label);
const open = (props: Record<string, unknown> = {}, client = newClient()) => openScreen(ROUTE, { tabSpace: 78, ...props }, client);
/** 안드로이드 뒤로 키를 누른다. 도우미가 맡았으면 true, 아니면(하단 탭 기본 동작) false */
async function pressBackKey(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}
/** 카카오톡에서 바로 열린 것처럼: 아래에 쌓인 화면이 없고, 옮겨 가면 실제 하단 탭처럼 blur 를 받는다 */
function openedDirectly(): void {
  setCanDismiss(false);
  setTabBlur('/(tabs)/helper');
}
/** 나가 있는 읽기가 없음 */
const idle = (client: { isFetching: () => number }) => client.isFetching() === 0;
const toasted = () => useToastStore.getState().current;
/** 「도우미에게 다시 부탁하기」 창을 열어 보낸다 */
async function askAgain(screen: Screen, text: string) {
  await tap(screen, '도우미에게 다시 부탁하기');
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText(text));
  await screen.press('다시 부탁하기');
}
/** 고르기 목록 줄을 읽어 주는 글: 이름, 회차, 알약, 고를 수 없는 이유(알약 모양은 domain/helper.test.ts) */
const rows = (screen: Screen) => (screen.parts('Pressable') as PressProps[]).filter((part) => part.accessibilityRole === 'checkbox').map((part) => part.accessibilityLabel);
type Latest = { run: object | null; question: object | null; draft: object | null; lastRejection: object | null; contracts: object[] };
/** 목업 응답을 진짜 서버가 준 모양으로 바꿔 끼운다 */
function fromServer(change: (value: Latest) => Latest) {
  const read = helperMock.mockAssistantLatest;
  helperMock.mockAssistantLatest = (...args) => change(read(...args));
}
const sent = (contractId: number) => changeMock.lastMockChange(contractId)?.requestNo ?? 0;

async function openAt(scenario: string, title: string, props: Record<string, unknown> = {}) {
  helperMock.setMockHelperScenario(scenario);
  const screen = await open(props);
  assert.ok(await screen.until(() => plate(screen, title)), `${scenario}: 판 「${title}」`);
  return screen;
}

test.afterEach(async () => {
  await closeScreens();
  for (const [module, saved] of originals) Object.assign(module, saved);
  useToastStore.setState({ current: null });
  useDevState.getState().reset();
  helperMock.resetHelperMock();
  useHelperSeen.getState().reset();
  query.onlineManager.setOnline(true);
});

test('정상 흐름: s1 → s2 → s3 → s4 → 보내기 → s5 → 요청 취소 → 요청안', async () => {
  const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  // s1: 약속 상세에서 들어왔으니 그 약속이 체크돼 있다
  assert.ok(screen.has('2만 8천원이\n모자라요'));
  assert.ok(screen.has('2/28(일)에 모자란 돈'));
  assert.ok(screen.has('2/28에 있을 돈') && !screen.has('지금 있는 돈'), '모자라는 날이 뒤면 그날을 말한다');
  assert.equal(spokenOf(screen, '2/28에 있을 돈'), '2/28에 있을 돈, 7만 2천원', '읽기 도구 글도 같다');
  assert.ok(screen.has('2회차, 7일 남았어요'));
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, true);
  assert.equal(starts(screen, '정유나')?.accessibilityState?.checked, false);
  assert.equal(pose(screen), 'calendarMoney');
  await screen.press('요청안 만들어 줘요');
  // s2
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')), 's2');
  assert.ok(await screen.until(() => screen.has('도윤님 약속, 2회차 2/28(일) 10만원')));
  assert.ok(screen.has('화면을 나가도 계속 만들어요'));
  assert.ok(able(screen, '다른 일 하기'));
  // s3
  assert.ok(await screen.until(() => plate(screen, '도우미 질문'), 12_000), 's3');
  assert.ok(screen.has('매달 5일쯤 월급이 들어왔어요'));
  assert.equal(able(screen, '답하기'), false, '고르기 전에는 누를 수 없다');
  await tap(screen, '3/5 월급');
  assert.ok(able(screen, '답하기'));
  await screen.press('답하기');
  // s4
  assert.ok(await screen.until(() => plate(screen, '요청안'), 12_000), 's4');
  assert.ok(await screen.until(() => screen.has('2회차를 둘로 나눠요')));
  assert.ok(screen.has('2-1회차') && screen.has('2-2회차'));
  assert.deepEqual(badges(screen), ['이번 차례', '새 회차', '그대로', '변경 3번 남음']);
  assert.ok(screen.has('남은 돈 20만원 그대로'));
  assert.ok(screen.has('마지막 갚는 날 3/31 그대로'));
  assert.ok(screen.has('도윤님께 보낼 말'));
  assert.equal(sent(DOYUN), 0, '도우미는 아무것도 보내지 않았다');
  await screen.press('도윤님께 요청 보내기');
  // s5
  assert.ok(await screen.until(() => plate(screen, '답 기다림')), 's5');
  assert.ok(await screen.until(() => screen.has('23시간') || screen.has('24시간')), '남은 시간');
  assert.ok(screen.has('도윤님이 답하면 알려 드릴게요'));
  assert.equal(sent(DOYUN), 1);
  // 취소: a4 로 묻고 거두면 요청안으로 돌아온다
  await tap(screen, '요청 취소하기');
  assert.equal(sheet(screen)?.title, '요청을 취소할까요?');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '요청안')), '취소하면 요청안');
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'WITHDRAWN');
  assert.equal(sheet(screen), undefined);
});

test('보내기를 두 번 눌러도 한 번만 나간다', async () => {
  const screen = await openAt('s4', '요청안');
  const button = screen.button('도윤님께 요청 보내기') as { onPress: () => void };
  await screen.run(() => {
    button.onPress();
    button.onPress();
  });
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.equal(sent(DOYUN), 1);
});

test('보내기 결과 모름(서버는 받음): 다시 읽어 확인하고 s5 로, 다시 보내지 않는다', async () => {
  const screen = await openAt('a11-lost', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  await screen.wait(700); // 약속 상세 확인까지 끝난 뒤
  assert.equal(sheet(screen), undefined, '알림창 없이 바로 s5');
  assert.equal(sent(DOYUN), 1);
});

test('보내기 결과 모름(서버가 못 받음): 읽어서 없으면 a11, 「다시 해 보기」도 읽은 뒤 한 번만 보낸다', async () => {
  const screen = await openAt('a11', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  assert.equal(sheet(screen)?.body, '요청이 갔는지 확인하고 있어요.\n갔으면 답 기다림 화면으로 바뀌어요.', '갔을 수도 있어 약속이 그대로라고 하지 않는다');
  assert.equal(sent(DOYUN), 0);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.equal(sent(DOYUN), 1);
  assert.equal(sheet(screen), undefined);
});

test('로그아웃한 뒤 늦게 온 보내기 결과는 화면을 바꾸지 않는다', async () => {
  const screen = await openAt('s4', '요청안');
  await screen.press('도윤님께 요청 보내기');
  await screen.run(() => session.clearTokens());
  await screen.wait(800);
  assert.ok(plate(screen, '요청안'), 's5 로 넘어가지 않는다');
  assert.equal(sheet(screen), undefined);
});

test('탭으로 바로 열면 체크 없이 목록부터, 탭을 다시 누르면 고른 것이 비워진다', async () => {
  const screen = await openAt('s1', '약속 고르기');
  assert.ok(screen.has('어떤 약속을\n같이 볼까요?'));
  assert.equal(able(screen, '요청안 만들어 줘요'), false);
  assert.ok(screen.has('약속을 골라 주세요'));
  await screen.run(() => starts(screen, '박도윤')?.onPress?.());
  assert.ok(able(screen, '요청안 만들어 줘요'));
  assert.ok(screen.has('2/28(일)에 모자란 돈'));
  await screen.run(() => pressTab());
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, false);
  await tap(screen, '닫기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('닫기: 약속 상세에서 왔으면 그 약속 상세, 연체 화면에서 왔으면 그 연체 화면으로', async () => {
  const detail = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  await tap(detail, '닫기');
  assert.deepEqual(detail.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1071' } } });
  await closeScreens();
  const late = await openAt('b13', '약속 고르기', { contractId: 1049, from: 'overdue' });
  await tap(late, '닫기');
  assert.deepEqual(late.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]/overdue', params: { id: '1049' } } });
});

test('닫기: 알림함에서 왔으면 약속 번호가 있든 없든 알림함. 탭을 직접 누르면 들어온 곳을 잊고 홈', async () => {
  for (const props of [{ contractId: DOYUN, from: 'inbox' }, { from: 'inbox' }]) {
    const screen = await openAt('s1', '약속 고르기', props);
    assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, 'contractId' in props);
    await tap(screen, '닫기');
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/inbox' }]);
    // 알림함에 다녀와 하단 탭으로 다시 연다
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await screen.run(() => pressTab());
    await tap(screen, '닫기');
    assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
    await closeScreens();
  }
});

test('안드로이드 뒤로 키: 약속 상세, 연체 화면, 알림함, 탭 어디서 왔든 「닫기」와 같은 곳으로 한 번만', async () => {
  const cases = [
    [{ contractId: DOYUN }, { pathname: '/contract/[id]', params: { id: '1071' } }],
    [{ contractId: DOYUN, from: 'overdue' }, { pathname: '/contract/[id]/overdue', params: { id: '1071' } }],
    [{ contractId: DOYUN, from: 'inbox' }, '/(tabs)/inbox'],
    [{ from: 'inbox' }, '/(tabs)/inbox'],
    [{}, '/(tabs)/home'],
  ] as const;
  for (const [props, to] of cases) {
    const closed = await openAt('s1', '약속 고르기', props);
    await tap(closed, '닫기');
    assert.deepEqual(closed.navigations, [{ how: 'dismissTo', to }]);
    await closeScreens();
    const screen = await openAt('s1', '약속 고르기', props);
    assert.equal(await pressBackKey(screen), true);
    assert.equal(await pressBackKey(screen), true, '옮기는 사이 또 눌러도 기본 동작(홈)으로 새지 않는다');
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to }]);
    await closeScreens();
  }
});

test('안드로이드 뒤로 키: 처음 불러오는 중과 도우미의 모든 구역에서 들어온 약속 상세로', async () => {
  const to = { pathname: '/contract/[id]', params: { id: '1071' } };
  const loading = await open({ contractId: DOYUN });
  assert.ok(!plate(loading, '약속 고르기'), '아직 읽는 중');
  assert.equal(await pressBackKey(loading), true);
  assert.deepEqual(loading.navigations, [{ how: 'dismissTo', to }]);
  await closeScreens();
  const zones = [
    ['s2', '살펴보는 중'],
    ['s3', '도우미 질문'],
    ['s4', '요청안'],
    ['s5', '답 기다림'],
    ['b1', '도우미 켜기 동의'],
    ['b2', '내가 빌린 약속'],
    ['b3', '내가 빌린 약속'],
    ['b8', '서명할 차례'],
  ] as const;
  for (const [scenario, title] of zones) {
    // b2 는 들어온 약속이 있으면 요청안을 만든 뒤에만 보여(helperView), 알림함에서 약속 번호 없이 온 것으로 본다
    const inbox = scenario === 'b2';
    const screen = await openAt(scenario, title, inbox ? { from: 'inbox' } : { contractId: DOYUN });
    assert.equal(await pressBackKey(screen), true, scenario);
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: inbox ? '/(tabs)/inbox' : to }], scenario);
    await closeScreens();
  }
});

test('안드로이드 뒤로 키: 다른 화면으로 간 뒤에는 듣지 않고, 돌아오면 다시 듣는다. 하단 탭을 다시 누른 뒤에는 홈', async () => {
  const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  await screen.run(() => setFocused(false));
  assert.equal(await pressBackKey(screen), false);
  assert.deepEqual(screen.navigations, []);
  await screen.run(() => setFocused(true));
  await screen.run(() => pressTab());
  assert.equal(await pressBackKey(screen), true);
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
  await screen.close();
  assert.equal(pressHardwareBack(), false, '화면이 닫히면 뗀다');
});

test('쌓인 화면 없이 바로 열림: 뒤로 키와 「닫기」는 홈을 거쳐 약속 상세를 열어, 그 뒤로가 도우미로 되돌아오지 않는다', async () => {
  for (const from of [undefined, 'overdue']) {
    const expected = [
      { how: 'dismissTo', to: '/(tabs)/home' },
      { how: 'push', to: { pathname: from ? '/contract/[id]/overdue' : '/contract/[id]', params: { id: '1071' } } },
    ];
    for (const leave of [pressBackKey, (screen: Screen) => tap(screen, '닫기')]) {
      openedDirectly();
      const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN, from });
      await leave(screen);
      assert.deepEqual(screen.navigations, expected);
      // 옮겨 간 화면과 그 뒤 홈에서 도우미가 뒤로 키를 막지 않는다
      assert.equal(await pressBackKey(screen), false);
      assert.deepEqual(screen.navigations, expected);
      assert.equal(focusListenerCount(), 0, '듣던 것이 남지 않는다');
      // 도우미 탭을 다시 열면(들어온 곳을 잊음) 「닫기」가 다시 듣고, 홈으로만 간다
      await screen.run(() => setFocused(true));
      await screen.run(() => pressTab());
      await tap(screen, '닫기');
      assert.deepEqual(screen.navigations, [...expected, expected[0]]);
      assert.equal(await pressBackKey(screen), false);
      await closeScreens();
    }
  }
});

test('쌓인 화면 없이 바로 열림: 나가는 순간 다른 화면이 끼어들어 약속 상세를 못 열었으면, 다시 보일 때 버린다', async () => {
  openedDirectly();
  const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  await screen.run(() => {
    link(screen, '닫기')?.onPress?.();
    goDone(YUNA);
  });
  const moved = [...screen.navigations];
  assert.ok(!moved.some((item) => (item.to as { pathname?: string }).pathname === '/contract/[id]'), '끼어든 화면 위에 열지 않는다');
  await screen.run(() => setFocused(true));
  assert.equal(focusListenerCount(), 0);
  await screen.run(() => setFocused(false));
  assert.deepEqual(screen.navigations, moved, '나중에 나갈 때 뒤늦게 열지 않는다');
});

test('처음 읽기 실패(a11) 「닫기」도 들어온 곳으로: 약속 상세, 연체 화면, 알림함, 탭으로 열었으면 홈', async () => {
  const cases = [
    [{ contractId: DOYUN, from: 'inbox' }, '/(tabs)/inbox'],
    [{ contractId: DOYUN }, { pathname: '/contract/[id]', params: { id: '1071' } }],
    [{ contractId: DOYUN, from: 'overdue' }, { pathname: '/contract/[id]/overdue', params: { id: '1071' } }],
    [{}, '/(tabs)/home'],
  ] as const;
  for (const [props, to] of cases) {
    useDevState.setState({ networkError: true });
    const screen = await open(props);
    assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
    await screen.run(() => sheet(screen)?.secondary?.onPress());
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to }]);
    await closeScreens();
  }
});

test('s2 그만두기: a2 로 묻고, 그만두면 고르던 약속이 체크된 채 s1', async () => {
  const screen = await openAt('s2', '살펴보는 중');
  await tap(screen, '그만두기');
  assert.equal(sheet(screen)?.title, '만들기를 그만둘까요?');
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.ok(plate(screen, '살펴보는 중'), '계속 만들기');
  await tap(screen, '그만두기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(sheet(screen), undefined, '그만둔 실행은 a1 을 띄우지 않는다');
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, true);
});

test('s3 직접 쓸게요: 입력칸이 열리고 글을 써야 답할 수 있다. 직접 채울게요는 멈춘 뒤 일정 바꾸기로', async () => {
  const screen = await openAt('s3', '도우미 질문');
  assert.equal(screen.parts('Field').length, 0);
  await tap(screen, '직접 쓸게요');
  assert.equal(screen.parts('Field').length, 1);
  assert.equal(able(screen, '답하기'), false);
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('3/2 용돈'));
  assert.ok(able(screen, '답하기'));
  assert.equal(starts(screen, '이 답 기억하기')?.accessibilityState?.checked, false, '기억하기는 꺼진 채');
  await screen.press('직접 채울게요');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: '1071' } } });
});

test('a1 요청안을 만들지 못함: 같은 실행으로는 한 번만 알린다', async () => {
  helperMock.setMockHelperScenario('a1');
  const client = newClient();
  const screen = await open({}, client);
  assert.ok(await screen.until(() => sheet(screen)?.title === '요청안을 만들지 못했어요', 12_000));
  await screen.run(() => sheet(screen)?.secondary?.onPress());
  assert.equal(sheet(screen), undefined);
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: '1071' } } });
  await screen.close();
  const again = await open({}, client);
  assert.ok(await again.until(() => plate(again, '약속 고르기')));
  await again.wait(500);
  assert.equal(sheet(again), undefined);
});

for (const [scenario, title, body] of [
  ['a6', '일정을 3번 다 바꿨어요', '일정은 약속마다 3번까지 바꿀 수 있어요.\n원래 일정대로 갚아 주세요.'],
  ['a7', '이미 답을 기다리는 요청이 있어요', '답을 기다리는 요청이 끝나면\n새 요청을 보낼 수 있어요.'],
  ['a8', '갚은 돈을 확인하고 있어요', '확인이 끝나면 요청을 보낼 수 있어요.'],
  ['a9', '그사이 남은 돈이 바뀌었어요', '바뀐 금액으로 요청안을\n다시 만들어 주세요.'],
  ['a10', '거절된 것과 같은 안이에요', '도윤님이 거절한 안과 같아요.\n조금 다르게 짜 볼까요?'],
  ['a12', '이번 변경은 요청을 3번 다 보냈어요', '이번 변경은 더 보낼 수 없어요.\n원래 약속은 그대로예요.'],
] as const) {
  test(`${scenario} 보내기 거절: ${title}`, async () => {
    const screen = await openAt(scenario, '요청안');
    await screen.press('도윤님께 요청 보내기');
    assert.ok(await screen.until(() => sheet(screen)?.title === title));
    assert.equal(sheet(screen)?.body, body);
    if (scenario === 'a6' || scenario === 'a12') {
      await screen.run(() => sheet(screen)?.primary.onPress());
      assert.ok(await screen.until(() => plate(screen, '약속 고르기')), '확인하면 s1');
      assert.equal(sheet(screen), undefined);
    }
    if (scenario === 'a9') {
      await screen.run(() => sheet(screen)?.primary.onPress());
      assert.ok(await screen.until(() => plate(screen, '살펴보는 중')), '다시 만들기');
    }
  });
}

test('a3 다른 기기에서 만드는 중: 「만드는 중 보기」는 다시 읽어 s2', async () => {
  const screen = await openAt('a3', '약속 고르기', { contractId: DOYUN });
  await screen.press('요청안 만들어 줘요');
  assert.ok(await screen.until(() => sheet(screen)?.title === '이미 요청안을 만들고 있어요'));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
});

test('a5 취소보다 답이 먼저: 「결과 보기」는 서명할 차례(b8)', async () => {
  const screen = await openAt('a5', '답 기다림');
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '도윤님이 먼저 답했어요'));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '서명할 차례')));
});

test('b1 켜기: 동의해야 누를 수 있고, 켜면 약속 고르기', async () => {
  const screen = await openAt('b1', '도우미 켜기 동의');
  assert.ok(screen.has('안녕하세요'));
  assert.ok(screen.has('모자라면 변경 요청안 만들기'));
  assert.equal(able(screen, '도우미 켜기'), false);
  await screen.run(() => starts(screen, '거래내역 읽기에 동의해요')?.onPress?.());
  await screen.press('도우미 켜기');
  assert.equal(sheet(screen)?.title, '도우미를 켤까요?');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.deepEqual(mockAssistantSettings(false), { enabled: true, consentVersion: 'v1' });
});

test('b2 지금 일정으로 갚을 수 있음, b3 빌린 약속 없음', async () => {
  const fine = await openAt('b2', '내가 빌린 약속');
  assert.ok(fine.has('다음 갚는 날 2/28(일)'));
  assert.ok(fine.has('지금 일정으로\n갚을 수 있어요'));
  assert.ok(fine.has('갚는 날 7, 5, 3, 1일 전에\n모자라면 알려 드릴게요'));
  await fine.press('도윤님 약속 보기');
  assert.deepEqual(fine.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]', params: { id: '1071' } } });
  await closeScreens();
  const empty = await openAt('b3', '내가 빌린 약속');
  assert.ok(empty.has('도우미가 챙길 약속이 없어요'));
  await empty.press('홈으로');
  assert.deepEqual(empty.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('b4 고를 수 있는 약속 없음: 이유가 보이고 누를 수 없다', async () => {
  const screen = await openAt('b4', '약속 고르기');
  assert.ok(screen.has('지금은 고를 수 있는\n약속이 없어요'));
  assert.ok(screen.has('답을 기다리는 요청이 있어요'));
  assert.ok(screen.has('일정을 3번 다 바꿨어요'));
  assert.deepEqual(rows(screen), ['박도윤, 2/28(일) 10만원, 답 기다림, 답을 기다리는 요청이 있어요', '정유나, 3/9(화) 4만원, 3번 바꿈, 일정을 3번 다 바꿨어요']);
  assert.equal(starts(screen, '박도윤')?.disabled, true);
  assert.equal(able(screen, '요청안 만들어 줘요'), false);
  assert.ok(screen.has('고를 수 있는 약속이 없어요'));
  assert.equal(pose(screen), 'scratchSweat');
});

test('고르기, 서버 응답 그대로: 상태 글이 null 이면 「괜찮아요」, 수락된 요청이 있으면 「서명 기다림」', async () => {
  fromServer((value) => ({ ...value, contracts: [
    { contractId: DOYUN, lenderName: '박도윤', statusLine: '28,000원 모자람', selectable: false, pendingChangeStatus: 'ACCEPTED', shortfall: { date: '2027-02-28', needed: 100_000, balance: 72_000, lacking: 28_000 } },
    { contractId: YUNA, lenderName: '정유나', statusLine: null, selectable: true, pendingChangeStatus: null, shortfall: null },
  ] }));
  const screen = await openAt('s1', '약속 고르기');
  assert.deepEqual(rows(screen), ['박도윤, 2/28(일) 10만원, 서명 기다림, 서명을 기다리는 요청이 있어요', '정유나, 3/9(화) 4만원, 괜찮아요']);
  assert.equal(starts(screen, '박도윤')?.disabled, true);
  await closeScreens();
  fromServer((value) => ({ ...value, contracts: value.contracts.map((item, at) => (at === 0 ? { ...item, statusLine: '28,000원 모자람', selectable: true, pendingChangeStatus: null } : item)) }));
  assert.equal(rows(await openAt('s1', '약속 고르기'))[0], '박도윤, 2/28(일) 10만원, 2만 8천원 모자람', '모자람은 팀 표기로');
});

test('고르기, 변경을 다 쓴 약속: 약속 상세를 못 읽어도 흐린 줄에 「괜찮아요」만 뜨지 않고 까닭을 말한다', async () => {
  contractApi.getContract = () => Promise.reject(lost());
  fromServer((value) => ({ ...value, contracts: value.contracts.map((item, at) => (at === 1 ? { ...item, statusLine: null, selectable: false, pendingChangeStatus: null } : item)) }));
  const screen = await openAt('s1', '약속 고르기');
  assert.equal(rows(screen)[1], '정유나, 3/9(화) 4만원, 다 바꿈, 변경 횟수를 다 썼어요');
  assert.ok(screen.has('변경 횟수를 다 썼어요'));
});

test('모자라는 날이 뒤 회차: 고르기 카드, 타일, 줄과 만드는 중이 모두 3회차를 말한다. 그날의 회차를 못 찾으면 날짜만', async () => {
  const lackOn = (date: string) => fromServer((value) => ({ ...value, contracts: value.contracts.map((item, at) => (at === 0 ? { ...item, shortfall: { date, needed: 100_000, balance: 72_000, lacking: 28_000 } } : item)) }));
  const read = helperMock.mockAssistantLatest;
  lackOn('2027-03-31');
  const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  assert.ok(screen.has('3/31(수)에 모자란 돈') && screen.has('3/31(수)에 낼 돈') && screen.has('3회차, 38일 남았어요'));
  assert.ok(screen.has('3/31(수) 3회차'), '말풍선');
  assert.equal(rows(screen)[0], '박도윤, 3/31(수) 10만원, 2만 8천원 모자람');
  await screen.press('요청안 만들어 줘요');
  assert.ok(await screen.until(() => screen.has('도윤님 약속, 3회차 3/31(수) 10만원')));
  assert.ok(screen.has('도윤님 3회차'), '만드는 중 말풍선');
  await closeScreens();
  helperMock.mockAssistantLatest = read;
  lackOn('2027-03-15');
  const blind = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  assert.ok(blind.has('3/15(월)에 모자란 돈') && !blind.has('낼 돈'));
  assert.equal(rows(blind)[0], '박도윤, 3/15(월), 2만 8천원 모자람');
});

/** 읽기 도구가 읽는 글 가운데 text 로 시작하는 것 */
const spokenOf = (screen: Screen, text: string) => (screen.parts('View') as PressProps[]).map((part) => part.accessibilityLabel).find((label) => label?.startsWith(text));

test('낼 수 있는지 확인하지 못함: 안내와 중립 확인 줄, 낼 수 있다고 하지 않고 보내기는 된다. 다른 안도 같다', async () => {
  const screen = await openAt('b5-income', '요청안');
  for (const plan of ['2회차를 둘로 나눠요', '2회차 날짜를 미뤄요']) {
    assert.ok(screen.has(plan));
    assert.equal(spokenOf(screen, '낼 수 있는지'), '낼 수 있는지 확인하지 못했어요, 지난 3달 들어온 돈을 찾지 못했어요, 갚는 날에 낼 돈이 있을지 보고 보내 주세요');
    assert.ok(screen.has('갚는 날 낼 수 있는지 확인하지 못했어요') && !screen.has('있는 돈으로 낼 수 있어요'));
    assert.equal(spokenOf(screen, '확인하지 못함'), '확인하지 못함, 갚는 날 낼 수 있는지 확인하지 못했어요');
    assert.deepEqual([screen.parts('CheckMark').length, screen.has('!')], [2, false], '체크는 합계와 마지막 날 둘뿐, 막힘 표시도 없다');
    assert.ok(screen.has('요청안을\n만들었어요') && able(screen, '도윤님께 요청 보내기'));
    await tap(screen, '다른 안 보기');
  }
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
});

test('요청안의 남은 횟수: 도우미의 요청 횟수가 아니라 약속 상세의 변경 횟수', async () => {
  contractApi.getContract = async (id) => {
    const detail = (await readContract(id)) as { changeLimits: object };
    return { ...detail, changeLimits: { ...detail.changeLimits, changesUsed: 2, requestsInCurrent: 0 } };
  };
  assert.ok(badges(await openAt('s4', '요청안')).includes('변경 1번 남음'));
});

test('b5 일부 못 불러옴 안내, b11 거절 뒤 다시 짠 안', async () => {
  const partial = await openAt('b5', '요청안');
  assert.ok(partial.has('유나님 약속은 불러오지 못했어요'));
  assert.ok(partial.has('그래서 도윤님 약속만 바꾸는 안이에요'));
  await closeScreens();
  const again = await openAt('b11', '요청안');
  assert.ok(again.has('도윤님이 거절했어요: 「3/5는 어려워요」'));
  assert.ok(again.has('다시 짠\n요청안이에요'));
});

test('b6 자동 확인이 안 됨: 이유가 보이고 보내기만 못 누른다', async () => {
  const screen = await openAt('b6', '요청안');
  assert.ok(screen.has('이대로는\n보낼 수 없어요'));
  assert.ok(screen.has('2/28에 있는 돈보다 8천원 많아요'));
  assert.equal(able(screen, '도윤님께 요청 보내기'), false);
  assert.equal(link(screen, '도우미에게 다시 부탁하기')?.disabled, false);
  await tap(screen, '고치기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: '1071' } } });
});

test('다시 부탁하기: 글을 써야 보낼 수 있고, 보내면 새 실행(s2) 뒤 새 안', async () => {
  const screen = await openAt('s4', '요청안');
  await tap(screen, '도우미에게 다시 부탁하기');
  assert.equal(able(screen, '다시 부탁하기'), false);
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('2-1회차를 8만원으로 해 줘'));
  await screen.press('다시 부탁하기');
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  assert.ok(await screen.until(() => screen.has('이대로는\n보낼 수 없어요'), 15_000), '8만원 안은 b6');
});

test('다시 부탁을 들어줄 수 없음: 앞의 요청안으로 돌아와 안내를 보인다. 못 불러온 약속 안내도 남고 보내기는 된다', async () => {
  for (const [scenario, lost] of [['s4', false], ['b5', true]] as const) {
    const screen = await openAt(scenario, '요청안');
    await askAgain(screen, '3만원 줄여 줘');
    assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
    assert.ok(await screen.until(() => plate(screen, '요청안'), 15_000), scenario);
    assert.ok(screen.has('그 부탁대로는 바꿀 수 없어요') && screen.has('전에 짠 요청안을 그대로 보여 드려요'), scenario);
    assert.equal(screen.has('불러오지 못했어요'), lost, scenario);
    assert.ok(screen.has('2회차를 둘로 나눠요'), '앞의 안 그대로');
    const spoken = (screen.parts('View') as PressProps[]).map((part) => part.accessibilityLabel).find((label) => label?.startsWith('그 부탁대로는'));
    assert.equal(spoken, ['그 부탁대로는 바꿀 수 없어요', '전에 짠 요청안을 그대로 보여 드려요', ...(lost ? ['유나님 약속은 불러오지 못했어요', '그래서 도윤님 약속만 바꾸는 안이에요', '못 불러온 약속 때문에 돈이 모자랄 수 있어요'] : [])].join(', '), '화면 낭독');
    assert.ok(able(screen, '도윤님께 요청 보내기'));
    await closeScreens();
  }
});

test('이 안 버리기: 확인창 없이 s1, 만들던 약속은 체크된 채', async () => {
  const screen = await openAt('s4', '요청안');
  await tap(screen, '이 안 버리기');
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, true);
  assert.equal(sheet(screen), undefined);
});

test('b7 거절된 뒤: 이유와 다시 요청 기한, 만들던 약속이 체크돼 있다. 기한 지남은 글이 다르다', async () => {
  const screen = await openAt('b7', '약속 고르기');
  assert.ok(screen.has('다시 같이\n짜 볼까요?'));
  assert.ok(screen.has('2/22(월) 도윤님이 거절했어요'));
  assert.ok(screen.has('3/5는 어려워요'));
  assert.ok(screen.has('다시 요청은 2/27(토)까지 보낼 수 있어요'));
  assert.ok(able(screen, '요청안 다시 만들어 줘요'));
  assert.equal(pose(screen), 'peek');
  await closeScreens();
  for (const [scenario, title, back] of [
    ['b7-expired', '2/22(월) 도윤님이\n24시간 안에 답하지 않았어요', false],
    ['b7-sign', '2/22(월) 서명할 시간이 지났어요', true],
    ['b7-changed', '그사이 남은 돈이 바뀌었어요', false],
    ['b7-ended', '요청 기한이 지났어요', false],
  ] as const) {
    const ended = await openAt(scenario, '약속 고르기');
    assert.ok(ended.has(title), scenario);
    assert.ok(ended.has('원래 약속은 그대로예요'));
    assert.equal(ended.has('변경 횟수도 돌아왔어요'), back, scenario);
    assert.ok(!ended.has('거절했어요') && !ended.has('까지 보낼 수 있어요'), scenario);
    await closeScreens();
  }
});

test('b7 서버 응답 그대로: 이유 글 없는 거절이고 이력도 못 찾아도 거절이라 말한다. 기한 지남은 거절이라 하지 않는다', async () => {
  const history = changeMock.mockChangeHistory;
  for (const [answer, title] of [['REJECTED', '2/22(월) 도윤님이 거절했어요'], ['EXPIRED', '요청 기한이 지났어요']] as const) {
    helperMock.setMockHelperScenario('b7');
    fromServer((value) => ({ ...value, lastRejection: { contractId: DOYUN, date: '2027-02-22', answer, reason: null } }));
    changeMock.mockChangeHistory = (detail) => ({ ...history(detail), groups: [] });
    const screen = await open();
    assert.ok(await screen.until(() => screen.has(title)), answer);
    assert.equal(screen.has('거절했어요'), answer === 'REJECTED');
    await closeScreens();
  }
});

test('b7 서버 answer 와 다르게 끝난 이력은 다른 요청일 수 있어 이유와 다시 요청 기한을 쓰지 않는다', async () => {
  helperMock.setMockHelperScenario('b7');
  fromServer((value) => ({ ...value, lastRejection: { contractId: DOYUN, date: '2027-02-22', answer: 'EXPIRED', reason: null } }));
  const screen = await open();
  assert.ok(await screen.until(() => screen.has('요청 기한이 지났어요')));
  assert.ok(!screen.has('거절했어요') && !screen.has('다시 요청은') && !screen.has('3/5는 어려워요'));
});

test('b7 이유 글이 없고 고른 칩만 있으면 칩의 글을 이유로 보인다', async () => {
  helperMock.setMockHelperScenario('b7');
  await api.getAssistantLatest();
  changeMock.answerMockChange(changeMock.lastMockChange(DOYUN)?.changeId ?? 0, 'REJECTED', '2027-02-22T01:00:00Z', { code: 'MORE_INSTALLMENTS' });
  fromServer((value) => ({ ...value, lastRejection: { contractId: DOYUN, date: '2027-02-22', answer: 'REJECTED', reason: null } }));
  const screen = await open();
  assert.ok(await screen.until(() => screen.has('2/22(월) 도윤님이 거절했어요')));
  assert.ok(screen.has('회차가 늘어나요'));
});

test('b7 뒤에 상대가 새 변경 요청을 보내도 끝난 이유는 그대로다(거절로 바뀌지 않는다)', async () => {
  for (const [scenario, title] of [['b7-sign', '2/22(월) 서명할 시간이 지났어요'], ['b7-expired', '2/22(월) 도윤님이\n24시간 안에 답하지 않았어요']] as const) {
    await openAt(scenario, '약속 고르기');
    await closeScreens();
    const last = changeMock.lastMockChange(DOYUN);
    changeMock.seedMockChange(await readContract(DOYUN), await contractApi.getInstallments(DOYUN), { type: 'POSTPONE', newSchedule: last?.before }, '2027-02-22T02:00:00Z', 'LENDER');
    assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'PENDING');
    const screen = await open();
    assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
    assert.ok(screen.has(title), scenario);
    assert.ok(!screen.has('거절했어요'), scenario);
    await closeScreens();
  }
});

test('알림함에서 들어와 요청을 보낸 뒤 「홈으로」는 알림함이 아니라 홈', async () => {
  const screen = await openAt('s5', '답 기다림', { contractId: DOYUN, from: 'inbox' });
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('「다른 안」을 보내면 s5 도 그 안을 보인다(실제로 보낸 회차와 말)', async () => {
  const screen = await openAt('s4', '요청안');
  await tap(screen, '다른 안 보기');
  assert.ok(screen.has('3/5(금)') && !screen.has('2-1회차'));
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.ok(await screen.until(() => screen.has('3/5(금)') && !screen.has('2-1회차')), '초안(둘로 나누기)이 아니라 보낸 안');
  assert.ok(!screen.has('2/28에 7만원 먼저'), '말도 보낸 것');
  assert.equal(sent(DOYUN), 1);
});

test('약속 상세 읽기가 계속 실패해도 체크와 고른 답이 남는다', async () => {
  contractApi.getContract = () => Promise.reject(new Error('실패'));
  const client = newClient();
  helperMock.setMockHelperScenario('b7');
  const screen = await open({}, client);
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  await screen.run(() => starts(screen, '정유나')?.onPress?.());
  let blank = false;
  for (let turn = 0; turn < 2; turn += 1) {
    await screen.run(() => void client.invalidateQueries());
    await screen.until(() => (blank ||= screen.has('불러오는 중')), 500);
  }
  assert.equal(blank, false, '불러오는 중으로 돌아가지 않는다');
  assert.equal(starts(screen, '정유나')?.accessibilityState?.checked, true);
  await closeScreens();
  const other = newClient();
  helperMock.setMockHelperScenario('s3');
  const asking = await open({}, other);
  assert.ok(await asking.until(() => plate(asking, '도우미 질문')));
  await tap(asking, '3/5 월급');
  await asking.run(() => void other.invalidateQueries());
  await asking.wait(700);
  assert.ok(able(asking, '답하기'), '고른 답이 그대로');
});

test('다시 부탁이 안 됨: 앞의 요청안 위에 a1 을 한 번, 「다시 만들기」는 같은 말로 새 안', async () => {
  const screen = await openAt('a1-revise', '요청안');
  await tap(screen, '도우미에게 다시 부탁하기');
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('8만원으로 해 줘'));
  await screen.press('다시 부탁하기');
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  assert.ok(await screen.until(() => sheet(screen)?.title === '요청안을 만들지 못했어요', 15_000));
  assert.ok(plate(screen, '요청안') && screen.has('2회차를 둘로 나눠요'), '앞의 요청안은 그대로');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  assert.equal(sheet(screen), undefined);
  assert.ok(await screen.until(() => screen.has('2/28에 있는 돈보다 8천원 많아요'), 15_000), '같은 말로 다시 부탁했다');
  assert.equal(sheet(screen), undefined);
});

test('다시 부탁한 뒤 그만두기: 앞의 요청안으로 돌아온다', async () => {
  const screen = await openAt('s4', '요청안');
  await tap(screen, '도우미에게 다시 부탁하기');
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText('3/5는 어려워요'));
  await screen.press('다시 부탁하기');
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  await tap(screen, '그만두기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '요청안')));
  assert.ok(screen.has('2회차를 둘로 나눠요'));
  assert.equal(sheet(screen), undefined);
});

test('거절 뒤 다시 만들기가 안 됨: b7 위에 a1 한 번', async () => {
  const screen = await openAt('a1-again', '약속 고르기');
  await screen.press('요청안 다시 만들어 줘요');
  assert.ok(await screen.until(() => sheet(screen)?.title === '요청안을 만들지 못했어요', 15_000));
  assert.ok(screen.has('2/22(월) 도윤님이 거절했어요'));
});

test('새 일정이 막힘(SCHEDULE_INVALID): 그 안만 막히고 다른 안은 보낼 수 있다', async () => {
  const screen = await openAt('b6-invalid', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => screen.has('이대로는\n보낼 수 없어요')));
  assert.equal(able(screen, '도윤님께 요청 보내기'), false);
  await tap(screen, '다른 안 보기');
  assert.ok(able(screen, '도윤님께 요청 보내기'));
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.equal(sent(DOYUN), 1);
});

test('a7 도우미로 보낸 요청이어도 지금 안이 보내기 전이면 일정 바꾸기로', async () => {
  const screen = await openAt('a7', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '이미 답을 기다리는 요청이 있어요'));
  contractApi.getContract = async (id) => {
    const found = (await readContract(id)) as { pendingChange?: object };
    return { ...found, pendingChange: { ...found.pendingChange, changeId: 1, requesterRole: 'BORROWER', source: 'AI', status: 'PENDING', before: [], after: [], batchId: null } };
  };
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change', params: { id: '1071' } } });
});

test('a7 「요청 보기」를 읽는 사이 로그아웃하면 옮겨 가지 않는다', async () => {
  const screen = await openAt('a7', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '이미 답을 기다리는 요청이 있어요'));
  let read = false;
  contractApi.getContract = async (id) => {
    const found = await readContract(id);
    read = true;
    return found;
  };
  await screen.run(() => sheet(screen)?.primary.onPress());
  await screen.run(() => session.clearTokens());
  assert.ok(await screen.until(() => read));
  await screen.wait(500);
  assert.deepEqual(screen.navigations, []);
});

test('취소하려는 사이 기한이 지남: a5 없이 b7 이 말해 준다', async () => {
  const screen = await openAt('a5-expired', '답 기다림');
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.ok(await screen.until(() => screen.has('24시간 안에 답하지 않았어요')));
  assert.equal(sheet(screen), undefined);
});

test('b8 수락했지만 내 서명 차례가 아님: 기다림 글과 「홈으로」', async () => {
  const screen = await openAt('b8-wait', '서명 기다림');
  assert.ok(screen.has('도윤님이 수락했어요'));
  assert.ok(screen.has('도윤님 서명을\n기다리고 있어요'));
  assert.ok((screen.parts('Text') as { children?: unknown }[]).some((part) => part.children === '수락했어요'), '알약');
  assert.ok(!screen.has('도윤님 서명함') && !screen.has('내 서명 남음'));
  assert.equal(screen.button('새 차용증 보고 서명하기'), undefined);
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('b8 서명할 차례: 남은 시간과 새 차용증 번호. 새 차용증 줄은 눌리지 않는다', async () => {
  const screen = await openAt('b8', '서명할 차례');
  assert.ok(screen.has('도윤님이 수락했어요'));
  assert.ok(await screen.until(() => screen.has('21시간')));
  assert.ok(screen.has('도윤님 서명함') && screen.has('내 서명 남음'));
  assert.ok(await screen.until(() => screen.has('-0042-2')), '새 차용증 번호');
  assert.deepEqual(badges(screen).slice(0, 3), ['이번 차례', '새 회차', '그대로']);
  // 새 차용증 보기(7n)가 생기기 전까지 새 차용증 줄은 글만 있고 눌리지 않는다(지금 차용증이 열리지 않게, PR #127 리뷰)
  const row = screen.parts('View').find((part) => typeof part.accessibilityLabel === 'string' && /^새 차용증, .*-0042-2, 도윤님이 먼저 서명했어요$/.test(part.accessibilityLabel));
  assert.ok(row && row.onPress === undefined, '새 차용증 줄');
  const pressable = [...screen.parts('Badge'), ...screen.parts('Pressable')].filter((part) => part.onPress);
  assert.ok(!pressable.some((part) => /차용증 보기|보기 ›/.test(String(part.accessibilityLabel ?? part.label))), '누를 곳이 없다');
  assert.deepEqual(screen.navigations, []);
});

test('b8 서명 버튼은 켜져 있고 일정 바꾸기(7a)로 간다', async () => {
  const screen = await openAt('b8', '서명할 차례');
  assert.ok(able(screen, '새 차용증 보고 서명하기') && !screen.has(SIGN_NOT_READY));
  await screen.press('새 차용증 보고 서명하기');
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/change', params: { id: '1071' } } }]);
});

test('서명을 기다리는 사이 새 일정으로 바뀌면 약속 고르기로 가면서 회차도 새로 읽는다', async () => {
  const screen = await openAt('b8-wait', '서명 기다림');
  let reads = 0;
  const read = contractApi.getInstallments;
  contractApi.getInstallments = (id) => {
    if (id === DOYUN) reads += 1;
    return read(id);
  };
  Object.assign(changeMock.lastMockChange(DOYUN) as object, { status: 'APPLIED' });
  assert.ok(await screen.until(() => plate(screen, '약속 고르기'), 10_000));
  assert.ok(await screen.until(() => reads > 0, 1_500));
});

test('b12 두 번째 질문: 첫 번째 답을 보이고 기억하기 줄은 없다', async () => {
  const screen = await openAt('b12', '도우미 질문');
  assert.ok(screen.has('하나 더 물어볼게요'));
  assert.ok(screen.has('3/5에 월급이 들어와요'));
  assert.ok(await screen.until(() => screen.has('유나님 약속도 3/9(화)에 4만원 갚을 날이에요')));
  assert.equal(starts(screen, '이 답 기억하기'), undefined);
});

test('b12 서버 응답 그대로(앞 답 없음, 들어온 돈은 옴): 다른 약속 줄이 있고 들어온 돈 칸, 첫 번째 답 칸, 기억하기가 없다', async () => {
  const question = { questionId: 'q-server', topic: 'SHARE_DELAY', text: '다른 약속도 같이 바꿀까요?', chips: ['같이 미뤄도 돼요', '이 약속만 바꿔요', '잘 모르겠어요'], recentIncome: [{ date: '2027-02-05', amount: 420_000 }] };
  fromServer((value) => ({ ...value, run: value.run && { ...value.run, contractIds: [DOYUN] }, question }));
  const bodies: object[] = [];
  api.answerAssistantRun = async (_runId, body) => {
    bodies.push(body);
    return { status: 'RUNNING' };
  };
  const screen = await openAt('b12', '도우미 질문');
  assert.ok(screen.has('하나만 물어볼게요') && !screen.has('하나 더 물어볼게요'));
  assert.ok(await screen.until(() => screen.has('유나님 약속도 3/9(화)에 4만원 갚을 날이에요')));
  assert.ok(!screen.has('2/5에 들어왔어요') && !screen.has('최근 3달 들어온 돈') && !screen.has('첫 번째 답'));
  assert.equal(starts(screen, '이 답 기억하기'), undefined);
  await tap(screen, '같이 미뤄도 돼요');
  await screen.press('답하기');
  assert.deepEqual(bodies, [{ questionId: 'q-server', value: '같이 미뤄도 돼요', remember: false }]);
});

test('날짜 질문인데 앞 답이 있음: 첫 번째 답과 들어온 돈이 같이 보이고 기억할 수 있다', async () => {
  fromServer((value) => ({ ...value, question: value.question && { ...value.question, previousAnswer: '이 약속만 바꿔요' } }));
  const screen = await openAt('s3', '도우미 질문');
  assert.ok(screen.has('하나 더 물어볼게요') && screen.has('이 약속만 바꿔요'));
  assert.ok(screen.has('매달 5일쯤 월급이 들어왔어요'));
  assert.ok(starts(screen, '이 답 기억하기'));
  assert.ok(!screen.has('유나님 약속도 3/9(화)에 4만원 갚을 날이에요'));
});

test('b13 연체 중: 연체 글, 날짜와 안내, 만들기는 된다', async () => {
  const screen = await openAt('b13', '약속 고르기', { contractId: 1049, from: 'overdue' });
  assert.ok(screen.has('갚을 날이\n하루 지났어요'));
  assert.ok(screen.has('2/28(일)에 못 낸 돈'));
  assert.ok(screen.has('새 일정에 서명하기 전까지 연체는 그대로예요'));
  assert.equal(pose(screen), 'scratchSweat');
  assert.ok(able(screen, '요청안 만들어 줘요'));
  assert.ok(screen.has('지금 있는 돈') && !screen.has('있을 돈'), '모자라는 날이 이미 지난 날');
  await closeScreens();
  // 연체 회차는 낼 수 있고 뒤 회차가 모자랄 때: 카드는 연체를 말해도 이 줄은 그 뒤의 날
  fromServer((value) => ({ ...value, contracts: value.contracts.map((item, at) => (at === 0 ? { ...item, shortfall: { date: '2027-03-31', needed: 100_000, balance: 40_000, lacking: 60_000 } } : item)) }));
  const later = await openAt('b13', '약속 고르기', { contractId: 1049, from: 'overdue' });
  assert.ok(later.has('2/28(일)에 못 낸 돈'));
  assert.equal(spokenOf(later, '3/31에 있을 돈'), '3/31에 있을 돈, 4만원');
  assert.ok(!later.has('지금 있는 돈'));
});

test('불러오지 못함: a11, 「다시 해 보기」로 다시 읽는다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await open();
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  useDevState.setState({ networkError: false });
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(sheet(screen), undefined);
});

// ─── 결과를 모르는 보내기, 다른 기기에서 바뀐 요청(PR 89 리뷰) ───────────

test('남은 돈이 바뀌어 막힘(SCHEDULE_INVALID): 회차를 다시 읽어 a9. 못 읽으면 단정하지 않고 a11, 안을 막지도 않는다', async () => {
  const screen = await openAt('a9', '요청안');
  contractApi.getInstallments = () => Promise.reject(lost());
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  assert.ok(sheet(screen)?.body.startsWith('약속은 그대로예요'), '막힌 것은 확실하다');
  assert.ok(!screen.has('이대로는\n보낼 수 없어요'));
  Object.assign(contractApi, originals[0][1]);
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '그사이 남은 돈이 바뀌었어요'));
  assert.equal(sent(DOYUN), 0);
});

test('보내기 결과 모름: 늦게 저장된 요청이 있으면 다시 눌러도 먼저 읽어 두 번 보내지 않는다', async () => {
  const screen = await openAt('s4', '요청안');
  const real = changeApi.createChange;
  let calls = 0;
  let body: unknown[] = [];
  changeApi.createChange = async (...args) => {
    calls += 1;
    body = args;
    throw lost();
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  await screen.run(() => void real(...body));
  assert.ok(await screen.until(() => sent(DOYUN) === 1));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.equal(calls, 1);
  assert.equal(sheet(screen), undefined);
});

test('보내기 결과 모름: 다시 누른 뒤 읽지 못하면 보내지 않는다', async () => {
  const screen = await openAt('a11', '요청안');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  let reads = 0;
  contractApi.getContract = () => {
    reads += 1;
    return Promise.reject(lost());
  };
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => reads > 0 && !sheet(screen)?.primary.busy));
  assert.equal(sheet(screen)?.title, '연결이 잠시 끊겼어요');
  assert.equal(sent(DOYUN), 0);
});

test('보내기 결과 모름: 5초마다 다시 읽어 요청이 보이면 a11 이 닫히고 저절로 s5. 화면이 안 보이면 읽지 않는다', async () => {
  const screen = await openAt('s4', '요청안');
  const real = changeApi.createChange;
  let body: unknown[] = [];
  changeApi.createChange = async (...args) => {
    body = args;
    throw lost();
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  await screen.run(() => setFocused(false));
  await screen.wait(300);
  let reads = 0;
  const read = contractApi.getContract;
  contractApi.getContract = (id) => {
    reads += 1;
    return read(id);
  };
  await screen.wait(5_600);
  assert.equal(reads, 0);
  assert.ok(plate(screen, '요청안'));
  // 다시 보인 뒤에 저장된다. 5초마다 읽어야 보인다
  await screen.run(() => setFocused(true));
  await screen.wait(600);
  assert.ok(sheet(screen) && plate(screen, '요청안'));
  await screen.run(() => void real(...body));
  assert.ok(await screen.until(() => plate(screen, '답 기다림') && !sheet(screen), 10_000));
  assert.equal(sent(DOYUN), 1);
});

test('보내기 결과 모름: 다른 기기에서 다른 안을 보냈으면 보낸 것으로 보지 않고 a7, 다시 보내지도 않는다', async () => {
  const screen = await openAt('s4', '요청안');
  let calls = 0;
  changeApi.createChange = async () => {
    calls += 1;
    const detail = (await readContract(DOYUN)) as { contractId: number };
    const list = (await contractApi.getInstallments(DOYUN)) as { installments: Schedule };
    changeMock.seedMockChange(detail, list, { ...AI, newSchedule: list.installments.slice(1) }, '2027-02-21T03:00:00Z', 'BORROWER');
    throw lost();
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '이미 답을 기다리는 요청이 있어요'));
  assert.ok(plate(screen, '요청안'), 's5 로 넘어가지 않는다');
  assert.equal((await api.getAssistantLatest()).draft?.status, 'READY');
  assert.equal(calls, 1);
});

test('약속 상세를 못 읽어도 보내기 응답으로 보낸 안을 보이고, 응답까지 잃으면 요청안으로 채우지 않는다', async () => {
  contractApi.getContract = () => Promise.reject(lost());
  const screen = await openAt('s4', '요청안');
  assert.ok(!badges(screen).some((label) => label.includes('번 남음')), '남은 변경 횟수는 약속 상세 값이라 못 읽으면 줄을 뺀다');
  await tap(screen, '다른 안 보기');
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.ok(screen.has('3/5(금)') && !screen.has('2-1회차'), '보낸 안');
  assert.equal(link(screen, '요청 취소하기')?.disabled, false);
  await closeScreens();
  const blind = await openAt('a11-lost', '요청안');
  await blind.press('도윤님께 요청 보내기');
  assert.ok(await blind.until(() => plate(blind, '답 기다림')));
  assert.ok(blind.has('불러오는 중이에요') && !blind.has('2-1회차'));
  assert.equal(link(blind, '요청 취소하기')?.disabled, true, '거둘 요청 번호를 모른다');
});

test('취소: a4 를 띄운 사이 다른 기기에서 새 요청으로 바뀌면 그 요청을 거두지 않고 화면만 새로 맞춘다', async () => {
  const screen = await openAt('s5', '답 기다림');
  await tap(screen, '요청 취소하기');
  const old = changeMock.lastMockChange(DOYUN);
  changeMock.mockWithdrawChange(old?.changeId ?? 0, '2027-02-21T03:00:00Z');
  changeMock.seedMockChange(await readContract(DOYUN), await contractApi.getInstallments(DOYUN), { ...AI, newSchedule: old?.after }, '2027-02-21T03:00:00Z', 'BORROWER');
  let calls = 0;
  changeApi.withdrawChange = async () => {
    calls += 1;
  };
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen) === undefined));
  assert.equal(calls, 0);
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'PENDING');
});

test('취소: 그사이 상대가 거절하고 새 요청을 보냈으면 a5(상대 요청을 거두려 하지 않는다)', async () => {
  const screen = await openAt('s5', '답 기다림');
  await tap(screen, '요청 취소하기');
  const old = changeMock.lastMockChange(DOYUN);
  changeMock.answerMockChange(old?.changeId ?? 0, 'REJECTED', '2027-02-21T03:00:00Z');
  changeMock.seedMockChange(await readContract(DOYUN), await contractApi.getInstallments(DOYUN), { type: 'POSTPONE', newSchedule: old?.before }, '2027-02-21T03:00:00Z', 'LENDER');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '도윤님이 먼저 답했어요'));
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'PENDING');
});

test('취소 결과 모름: 요청이 그대로면 a11, 다시 해 보면 그 요청을 거둔다. 응답만 잃었고 새 요청이 있으면 그대로 둔다', async () => {
  const screen = await openAt('s5', '답 기다림');
  const real = changeApi.withdrawChange;
  changeApi.withdrawChange = () => Promise.reject(lost());
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  assert.ok(sheet(screen)?.body.startsWith('약속은 그대로예요'));
  changeApi.withdrawChange = real;
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '요청안')));
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'WITHDRAWN');
  await closeScreens();
  const other = await openAt('s5', '답 기다림');
  changeApi.withdrawChange = async (...args) => {
    await real(...args);
    const old = changeMock.lastMockChange(DOYUN);
    changeMock.seedMockChange(await readContract(DOYUN), await contractApi.getInstallments(DOYUN), { ...AI, newSchedule: old?.after }, '2027-02-21T03:00:00Z', 'BORROWER');
    throw lost();
  };
  await tap(other, '요청 취소하기');
  await other.run(() => sheet(other)?.primary.onPress());
  assert.ok(await other.until(() => sheet(other) === undefined));
  assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'PENDING', '새 요청은 건드리지 않는다');
});

for (const how of ['실패함', '늦음', '실패하고, 거두기 앞에 떠난 읽기가 늦게 옴', '실패하고, 다른 기기에서 먼저 거둬 INVALID_STATE'] as const) {
  test(`거둔 뒤 약속 다시 읽기가 ${how}: 같은 안을 다시 보내다 응답을 잃어도(서버가 못 받음) 거둔 요청을 보고 갔다고 하지 않는다`, async () => {
    helperMock.setMockHelperScenario('s4');
    const client = newClient();
    const screen = await open({}, client);
    assert.ok(await screen.until(() => plate(screen, '요청안')));
    await screen.press('도윤님께 요청 보내기');
    assert.ok(await screen.until(() => link(screen, '요청 취소하기')?.disabled === false && idle(client)));
    const pending = () => (client.getQueryData(contractKeys.detail(DOYUN)) as { pendingChange: { changeId: number } | null }).pendingChange;
    const changeId = changeMock.lastMockChange(DOYUN)?.changeId;
    assert.equal(pending()?.changeId, changeId);
    let release = () => undefined as void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const withdraw = changeApi.withdrawChange;
    changeApi.withdrawChange = async (...args) => {
      if (how.includes('떠난')) {
        // 거두기 바로 앞에 떠난 다시 읽기: 옛 요청을 들고 늦게 온다
        contractApi.getContract = async (id) => {
          const value = await readContract(id);
          await gate;
          return value;
        };
        void client.refetchQueries({ queryKey: contractKeys.detail(DOYUN), exact: true });
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      await withdraw(...args);
      contractApi.getContract = async (id) => {
        if (how !== '늦음') throw lost();
        await new Promise((resolve) => setTimeout(resolve, 3_000));
        return readContract(id);
      };
      if (how.includes('INVALID_STATE')) throw apiError('INVALID_STATE', '', 409);
    };
    await tap(screen, '요청 취소하기');
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => able(screen, '도윤님께 요청 보내기') && !sheet(screen)));
    release();
    await screen.wait(100);
    let calls = 0;
    changeApi.createChange = () => {
      calls += 1;
      return Promise.reject(lost());
    };
    await screen.press('도윤님께 요청 보내기');
    const wrong: boolean[] = [];
    await screen.until(() => {
      wrong.push(!plate(screen, '요청안'));
      return false;
    }, 6_500);
    assert.ok(!wrong.includes(true), '답 기다림(s5)으로 가지 않는다');
    assert.equal(sheet(screen)?.title, '연결이 잠시 끊겼어요');
    assert.equal(calls, 1);
    assert.equal(changeMock.lastMockChange(DOYUN)?.status, 'WITHDRAWN');
    assert.equal(pending(), null);
  });
}

test('거둔 뒤 그 약속에 열린 다른 요청은 캐시에서 지우지 않는다', async () => {
  helperMock.setMockHelperScenario('s5');
  const client = newClient();
  const screen = await open({}, client);
  assert.ok(await screen.until(() => link(screen, '요청 취소하기')?.disabled === false && idle(client)));
  const withdraw = changeApi.withdrawChange;
  changeApi.withdrawChange = async (...args) => {
    await withdraw(...args);
    contractApi.getContract = () => Promise.reject(lost());
    client.setQueryData(contractKeys.detail(DOYUN), (old: object | undefined) => ({ ...old, pendingChange: { ...changeMock.lastMockChange(DOYUN), changeId: 9999, requesterRole: 'LENDER' } }));
  };
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '요청안') && !sheet(screen)));
  assert.equal((client.getQueryData(contractKeys.detail(DOYUN)) as { pendingChange: { changeId: number } | null }).pendingChange?.changeId, 9999);
});

test('만들기 결과 모름: 「다시 해 보기」는 같은 요청번호로 보낸다', async () => {
  const screen = await openAt('s1', '약속 고르기', { contractId: DOYUN });
  const real = api.startAssistantRun;
  const keys: string[] = [];
  api.startAssistantRun = (ids, key) => {
    keys.push(key);
    return keys.length === 1 ? Promise.reject(lost()) : real(ids, key);
  };
  await screen.press('요청안 만들어 줘요');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
});

test('화면이 안 보이면 만드는 중에도 다시 읽지 않는다', async () => {
  helperMock.setMockHelperScenario('s2');
  const client = newClient();
  const reads = () => client.getQueryState(['assistant', 'latest'])?.dataUpdateCount ?? 0;
  const screen = await open({}, client);
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  await screen.run(() => setFocused(false));
  assert.ok(await screen.until(() => idle(client)), '이미 나간 읽기가 끝날 때까지');
  const before = reads();
  await screen.wait(2_600);
  assert.equal(reads(), before);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => reads() > before, 3_000), '다시 보이면 읽는다');
});

test('들어온 약속: 옛 값에서 고를 수 없었어도 새로 읽으면 체크되고, 손으로 고른 뒤에는 다시 읽어도 그대로', async () => {
  const client = newClient();
  const old = await api.getAssistantLatest();
  client.setQueryData(['assistant', 'latest'], { ...old, contracts: old.contracts.map((item) => ({ ...item, selectable: item.contractId !== DOYUN })) });
  const screen = await open({ contractId: DOYUN }, client);
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, false);
  await screen.run(() => void client.invalidateQueries({ queryKey: ['assistant'] }));
  assert.ok(await screen.until(() => starts(screen, '박도윤')?.accessibilityState?.checked === true));
  await screen.run(() => starts(screen, '박도윤')?.onPress?.());
  await screen.run(() => starts(screen, '정유나')?.onPress?.());
  await screen.run(() => void client.invalidateQueries({ queryKey: ['assistant'] }));
  await screen.wait(500);
  assert.deepEqual([starts(screen, '박도윤')?.accessibilityState?.checked, starts(screen, '정유나')?.accessibilityState?.checked], [false, true]);
});

// ─── PR 89 12-24 리뷰 ──────────────────────────────────

test('모자라지 않는 약속만 고름: 만드는 중을 거치지 않고 바로 끝나도 한 번만 알린다. 다시 열면 알리지 않는다', async () => {
  helperMock.setMockHelperScenario('s1-fine');
  const client = newClient();
  const screen = await open({}, client);
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  await screen.run(() => starts(screen, '정유나')?.onPress?.());
  const start = api.startAssistantRun;
  const statuses: string[] = [];
  api.startAssistantRun = async (ids, key) => {
    const accepted = (await start(ids, key)) as { status: string };
    statuses.push(accepted.status);
    return accepted;
  };
  await screen.press('요청안 만들어 줘요');
  assert.ok(await screen.until(() => toasted()?.message === '지금 일정으로 갚을 수 있어요'));
  assert.deepEqual(statuses, ['SUCCEEDED']);
  assert.ok(plate(screen, '약속 고르기'));
  const id = toasted()?.id;
  // 다른 화면(꺼짐 b1)을 거쳐 같은 실행의 고르기로 돌아와도
  await screen.run(() => client.setQueryData(['assistant', 'latest'], (old: object) => ({ ...old, assistantEnabled: false })));
  // 캐시가 바뀐 것은 다음 차례(setTimeout 0)에 그려진다
  assert.ok(await screen.until(() => plate(screen, '도우미 켜기 동의')));
  await screen.run(() => void client.invalidateQueries());
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(toasted()?.id, id, '두 번 뜨지 않는다');
  await screen.close();
  useToastStore.setState({ current: null });
  const again = await open({}, client);
  assert.ok(await again.until(() => plate(again, '약속 고르기')));
  await again.wait(600);
  assert.equal(toasted(), null, '앞 실행 때문에 열자마자 뜨지 않는다');
});

test('다시 부탁한 실행이 바로 모자라지 않음으로 끝나도 알린다', async () => {
  const screen = await openAt('s4', '요청안');
  api.reviseAssistantDraft = async (_draftId, _text, key) => helperMock.mockStartRun(false, [YUNA], key, api.mockHelperSource(useDevState.getState()), Date.now() - 60_000);
  await askAgain(screen, '조금 나중으로');
  assert.ok(await screen.until(() => toasted()?.message === '지금 일정으로 갚을 수 있어요'));
  assert.ok(plate(screen, '약속 고르기'));
});

test('b12 직접 쓸게요: 서버 칩에 없어도 끝에 하나 있고, 칩 글이 아니라 쓴 글이 답으로 간다', async () => {
  const screen = await openAt('b12', '도우미 질문');
  const chips = (screen.parts('Pressable') as PressProps[]).filter((part) => part.accessibilityRole === 'radio').map((part) => part.accessibilityLabel);
  assert.deepEqual(chips, ['같이 미뤄도 돼요', '이 약속만 바꿔요', '잘 모르겠어요', '직접 쓸게요']);
  const values: string[] = [];
  const answer = api.answerAssistantRun;
  api.answerAssistantRun = (runId, body) => {
    values.push(body.value);
    return answer(runId, body);
  };
  await tap(screen, '직접 쓸게요');
  assert.equal(able(screen, '답하기'), false);
  const write = (text: string) => screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText(text));
  await write('   ');
  assert.equal(able(screen, '답하기'), false, '빈칸만으로는 답할 수 없다');
  await write('유나님은 그대로');
  await screen.press('답하기');
  assert.ok(await screen.until(() => plate(screen, '살펴보는 중')));
  assert.deepEqual(values, ['유나님은 그대로']);
});

test('보내기 INVALID_STATE: a11 없이 토스트와 함께 다시 읽는다. 이미 보낸 요청안이면 답 기다림', async () => {
  const screen = await openAt('s4', '요청안');
  const create = changeApi.createChange;
  changeApi.createChange = () => Promise.reject(apiError('INVALID_STATE', '', 409));
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => toasted()?.message === '그사이 내용이 바뀌었어요'));
  assert.equal(sheet(screen), undefined);
  assert.ok(await screen.until(() => able(screen, '도윤님께 요청 보내기')));
  useToastStore.setState({ current: null });
  changeApi.createChange = async (...args) => {
    await create(...args);
    throw apiError('INVALID_STATE', '', 409);
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.equal(toasted(), null, '이미 간 요청이라 말없이 s5');
  assert.equal(sent(DOYUN), 1);
});

test('보내기 결과를 모른 뒤 다시 보냈는데 CHANGE_ALREADY_OPEN: 열린 요청이 내가 보낸 이 안이면 a7 없이 s5', async () => {
  const screen = await openAt('s4', '요청안');
  const create = changeApi.createChange;
  let calls = 0;
  changeApi.createChange = async (...args) => {
    calls += 1;
    if (calls === 1) throw lost();
    // 첫 요청이 늦게 닿아, 두 번째는 막힌다
    await create(...args);
    throw apiError('CHANGE_ALREADY_OPEN', '', 409);
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
  const titles: (string | undefined)[] = [];
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(
    await screen.until(() => {
      titles.push(sheet(screen)?.title);
      return plate(screen, '답 기다림') && !sheet(screen);
    }),
  );
  assert.ok(!titles.includes('이미 답을 기다리는 요청이 있어요'));
  assert.deepEqual([calls, sent(DOYUN)], [2, 1]);
});

test('다시 부탁, 보내기: 다른 기기에서 버린 요청안이면 고르기로 돌아간다', async () => {
  for (const act of [(screen: Screen) => askAgain(screen, '조금 나중으로'), (screen: Screen) => screen.press('도윤님께 요청 보내기')]) {
    const screen = await openAt('s4', '요청안');
    await api.discardAssistantDraft((await api.getAssistantLatest()).draft?.draftId ?? '');
    changeApi.createChange = () => Promise.reject(apiError('INVALID_STATE', '', 409));
    useToastStore.setState({ current: null });
    await act(screen);
    assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
    assert.ok(await screen.until(() => toasted()?.message === '그사이 내용이 바뀌었어요'));
    assert.equal(sheet(screen), undefined);
    await closeScreens();
  }
});

for (const again of [false, true]) {
  test(`보내기 결과 모름${again ? ', 다시 해 보기' : ''}: 확인이 늦게 끝나기 전에 s5 로 바뀌었으면 a11 을 다시 띄우지도, 또 보내지도 않는다`, async () => {
    const screen = await openAt('s4', '요청안');
    const create = changeApi.createChange;
    let calls = 0;
    let body: unknown[] = [];
    changeApi.createChange = async (...args) => {
      calls += 1;
      body = args;
      throw lost();
    };
    let press = () => (screen.button('도윤님께 요청 보내기') as { onPress: () => void }).onPress();
    if (again) {
      await screen.run(press);
      assert.ok(await screen.until(() => sheet(screen)?.title === '연결이 잠시 끊겼어요'));
      press = sheet(screen)?.primary.onPress ?? press;
    }
    // 보이지 않는 동안에는 저절로 읽지 않으므로, 멈춰 둔 읽기는 확인하는 읽기다
    await screen.run(() => setFocused(false));
    let finish: ((late: 'fail' | 'old') => void) | undefined;
    const old = await readContract(DOYUN);
    contractApi.getContract = (id) => {
      if (finish) return readContract(id);
      return new Promise((resolve, reject) => {
        finish = (late) => (late === 'old' ? resolve(old) : reject(lost()));
      });
    };
    await screen.run(press);
    assert.ok(await screen.until(() => finish !== undefined));
    await create(...body);
    await screen.run(() => setFocused(true));
    assert.ok(await screen.until(() => plate(screen, '답 기다림') && !sheet(screen), 10_000));
    // 처음 보낸 뒤의 확인은 실패로, 다시 누른 뒤의 확인은 저장 전의 옛 값으로 늦게 끝난다
    await screen.run(() => finish?.(again ? 'old' : 'fail'));
    assert.ok(await screen.until(() => link(screen, '요청 취소하기')?.disabled === false), '하던 일이 끝났다');
    assert.equal(sheet(screen), undefined);
    assert.ok(plate(screen, '답 기다림'));
    assert.equal(calls, 1);
  });
}

test('응답을 잃은 사이 상대가 이미 거절함: 요청안을 「보냄」으로 덮지 않고 b7', async () => {
  helperMock.setMockHelperScenario('s4');
  const client = newClient();
  const screen = await open({}, client);
  assert.ok(await screen.until(() => plate(screen, '요청안')));
  const statuses = new Set<string | undefined>();
  client.getQueryCache().subscribe(() => statuses.add((client.getQueryData(['assistant', 'latest']) as { draft: { status: string } | null } | undefined)?.draft?.status));
  const create = changeApi.createChange;
  changeApi.createChange = async (...args) => {
    await create(...args);
    changeMock.answerMockChange(changeMock.lastMockChange(DOYUN)?.changeId ?? 0, 'REJECTED', '2027-02-21T03:00:00Z');
    throw lost();
  };
  await screen.press('도윤님께 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '약속 고르기') && screen.has('도윤님이 거절했어요')));
  assert.ok(!statuses.has('SENT'));
});

test('옛 거절: 이번 거절과 날짜가 다른 요청의 이유와 기한을 이번 것으로 보이지 않는다', async () => {
  helperMock.setMockHelperScenario('b7');
  await api.getAssistantLatest();
  // 이력에서 읽히는 끝난 요청을 한 달 앞의, 서명 기한이 지나 끝난 것으로 바꾼다
  const old = changeMock.lastMockChange(DOYUN);
  changeMock.answerMockChange(old?.changeId ?? 0, 'EXPIRED', '2027-01-15T01:00:00Z', { endReason: 'SIGN_EXPIRED', reproposeUntil: '2027-01-20' });
  const screen = await open();
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.ok(screen.has('도윤님이 거절했어요'), '옛 기한(1/20)이 지났다고 이번 거절을 숨기지 않는다');
  assert.ok(!screen.has('서명할 시간이 지났어요'));
});
