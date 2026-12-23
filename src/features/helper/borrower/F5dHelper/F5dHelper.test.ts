// F5d 상환 일정 도우미를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(15번)
// 목업 이야기는 fixtures/helper.ts(약속 1071 박도윤, 1072 정유나, 오늘 2027-02-21). 상황은 ?devState= 대신 setMockHelperScenario 로 바로 고른다.
// 글과 화면 고르기는 domain/helper.test.ts, 목업 처리는 fixtures/helper.test.ts 가 따로 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Session from '../../../../lib/session.ts';
import type * as DevState from '../../../../store/devState.ts';
import { closeScreens, openScreen, pressTab, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const helperMock = real<{
  resetHelperMock: () => void;
  setMockHelperScenario: (value: string) => void;
}>('api/mock/fixtures/helper');
const changeMock = real<{
  seedMockChange: (detail: unknown, list: unknown, body: { type: string; newSchedule: unknown }, at: string, role: string) => unknown;
  lastMockChange: (contractId: number) => { changeId: number; requestNo: number; status: string; before: unknown } | null;
}>('api/mock/fixtures/change');
const { useHelperSeen } = real<{ useHelperSeen: { getState: () => { reset: () => void } } }>('store/helperSeen');
const api = real<{ helperSignalKeys: (signal: { type: string; contractId?: number }) => readonly unknown[] }>('api/assistant');
const contractApi = real<{ getContract: (contractId: number) => Promise<unknown>; getInstallments: (contractId: number) => Promise<unknown> }>('api/contract');
const session = real<typeof Session>('lib/session');

const ROUTE = { path: 'features/helper/borrower/F5dHelper/F5dHelper', name: 'F5dHelper' };
const DOYUN = 1071;
const YUNA = 1072;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

const readContract = contractApi.getContract;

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
const sent = (contractId: number) => changeMock.lastMockChange(contractId)?.requestNo ?? 0;

async function openAt(scenario: string, title: string, props: Record<string, unknown> = {}) {
  helperMock.setMockHelperScenario(scenario);
  const screen = await open(props);
  assert.ok(await screen.until(() => plate(screen, title)), `${scenario}: 판 「${title}」`);
  return screen;
}

test.afterEach(async () => {
  await closeScreens();
  contractApi.getContract = readContract;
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
  assert.ok(screen.has('7만 2천원'), '지금 있는 돈');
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
});

test('b2 지금 일정으로 갚을 수 있음, b3 빌린 약속 없음', async () => {
  const fine = await openAt('b2', '내가 빌린 약속');
  assert.ok(fine.has('다음 갚는 날 2/28(일)'));
  assert.ok(fine.has('지금 일정으로\n갚을 수 있어요'));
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
  assert.equal(starts(screen, '박도윤')?.disabled, true);
  assert.equal(able(screen, '요청안 만들어 줘요'), false);
  assert.ok(screen.has('고를 수 있는 약속이 없어요'));
  assert.equal(pose(screen), 'scratchSweat');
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

test('b9 고르지 않은 약속이 같이 바뀜: 타일 글과 그 약속 카드의 이유, 버리면 내가 고른 약속만 체크', async () => {
  const screen = await openAt('b9-added', '요청안 2장');
  assert.ok(screen.has('같이 바꾸는 약속 2개') && !screen.has('직접 고른 약속'));
  assert.ok(screen.has('고르지 않았지만 같이 바꿔요'));
  assert.ok(screen.has('두 약속 갚는 날이 가까워서 같이 맞췄어요'));
  await tap(screen, '이 안 버리기');
  assert.ok(await screen.until(() => plate(screen, '약속 고르기')));
  assert.equal(starts(screen, '박도윤')?.accessibilityState?.checked, true);
  assert.equal(starts(screen, '정유나')?.accessibilityState?.checked, false);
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

test('a7 묶음이면 걸린 약속 이름을 넣고, 「요청 보기」는 상대가 보낸 요청에 답하는 화면', async () => {
  const screen = await openAt('a7-batch', '요청안 2장');
  await screen.press('두 분께 한 번에 요청 보내기');
  assert.ok(await screen.until(() => sheet(screen)?.title === '이미 답을 기다리는 요청이 있어요'));
  assert.equal(sheet(screen)?.body, '유나님 약속에 답을 기다리는 요청이\n끝나면 새 요청을 보낼 수 있어요.');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/change/review', params: { id: String(YUNA) } } });
  assert.equal(sent(DOYUN), 0, '하나가 안 되면 하나도 안 나간다');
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

test('b8 서명할 차례: 남은 시간과 새 차용증 번호, 버튼은 차용증 화면으로', async () => {
  const screen = await openAt('b8', '서명할 차례');
  assert.ok(screen.has('도윤님이 수락했어요'));
  assert.ok(await screen.until(() => screen.has('21시간')));
  assert.ok(screen.has('도윤님 서명함') && screen.has('내 서명 남음'));
  assert.ok(await screen.until(() => screen.has('-0042-2')), '새 차용증 번호');
  assert.deepEqual(badges(screen).slice(0, 3), ['이번 차례', '새 회차', '그대로']);
  await screen.press('새 차용증 보고 서명하기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/sign/document', params: { id: '1071' } } });
});

test('b9 두 장 → 한 번에 보내기 → b10 두 분 답 기다림 → 취소', async () => {
  const screen = await openAt('b9', '요청안 2장');
  assert.ok(screen.has('두 분께 보낼\n요청안이에요'));
  assert.ok(screen.has('2회차를 둘로'));
  assert.ok(badges(screen).includes('두 약속 모두 변경 3번 남음'));
  assert.ok(screen.has('두 분 모두 수락해야 함께 바뀌어요'));
  await screen.press('두 분께 한 번에 요청 보내기');
  assert.ok(await screen.until(() => plate(screen, '답 기다림')));
  assert.ok(screen.has('요청 2장을 보냈어요'));
  assert.equal(sent(DOYUN), 1);
  assert.equal(sent(YUNA), 1);
  assert.ok(await screen.until(() => screen.has('유나님께 보낸 요청')));
  await tap(screen, '요청 취소하기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '요청안 2장')));
  assert.equal(changeMock.lastMockChange(YUNA)?.status, 'WITHDRAWN', '묶음은 함께 거둔다');
});

test('b10 한 분만 수락, 모두 수락하면 서명 버튼', async () => {
  const screen = await openAt('b10', '답 기다림');
  assert.ok(await screen.until(() => screen.has('20시간 남음')));
  assert.ok(screen.has('수락했어요'));
  assert.ok(able(screen, '홈으로'));
  await closeScreens();
  const all = await openAt('b10-accepted', '답 기다림');
  assert.ok(await all.until(() => able(all, '새 차용증 보고 서명하기')));
  assert.equal(link(all, '홈으로'), undefined);
  // 확정 전이라 모두 수락한 뒤에도 거둘 수 있다
  await tap(all, '요청 취소하기');
  await all.run(() => sheet(all)?.primary.onPress());
  assert.ok(await all.until(() => plate(all, '요청안 2장')));
  assert.deepEqual([changeMock.lastMockChange(DOYUN)?.status, changeMock.lastMockChange(YUNA)?.status], ['WITHDRAWN', 'WITHDRAWN']);
});

test('b12 두 번째 질문: 첫 번째 답을 보이고 기억하기 줄은 없다', async () => {
  const screen = await openAt('b12', '도우미 질문');
  assert.ok(screen.has('하나 더 물어볼게요'));
  assert.ok(screen.has('3/5에 월급이 들어와요'));
  assert.ok(await screen.until(() => screen.has('유나님 약속도 3/9(화)에 4만원 갚을 날이에요')));
  assert.equal(starts(screen, '이 답 기억하기'), undefined);
});

test('b13 연체 중: 연체 글, 날짜와 안내, 만들기는 된다', async () => {
  const screen = await openAt('b13', '약속 고르기', { contractId: 1049, from: 'overdue' });
  assert.ok(screen.has('갚을 날이\n하루 지났어요'));
  assert.ok(screen.has('2/28(일)에 못 낸 돈'));
  assert.ok(screen.has('새 일정에 서명하기 전까지 연체는 그대로예요'));
  assert.equal(pose(screen), 'scratchSweat');
  assert.ok(able(screen, '요청안 만들어 줘요'));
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

test('실시간 신호: 도우미 신호는 마지막 실행, 변경 요청 신호는 약속 상세까지 다시 읽는다', () => {
  assert.deepEqual(api.helperSignalKeys({ type: 'ASSISTANT_DRAFT_READY', contractId: DOYUN }), [['assistant', 'latest']]);
  assert.equal(api.helperSignalKeys({ type: 'CHANGE_REJECTED', contractId: DOYUN }).length, 2);
  assert.deepEqual(api.helperSignalKeys({ type: 'REPAID', contractId: DOYUN }), []);
  assert.deepEqual(api.helperSignalKeys({ type: 'CHANGE_REJECTED' }), []);
});
