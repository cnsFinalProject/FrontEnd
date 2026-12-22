// F8b 연체 안내 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(12번)
// 목업 약속 1049(이하린 쪽, 2회차 10만원 2/28 연체 1일, 오늘 3/1). 상황은 fixtures/overdue.ts 를 바로 바꾼다(시험에서는 __DEV__ 가 꺼져 주소 값이 상황을 바꾸지 않음).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const overdueMock = real<{
  resetOverdueMock: () => void;
  setMockOverdueScenario: (value: string | null) => void;
  failNextOverdueList: () => void;
  mockOverdueNotes: (contractId: number) => { noteId: number; payDate: string; reason: string | null; message: string | null }[];
}>('api/mock/fixtures/overdue');

const ROUTE = { path: 'features/overdue/OverdueScreen', name: 'OverdueScreen' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; body: unknown; tag?: string | null; otter?: string; primary: { label: string; onPress: () => void; busy?: boolean }; secondary?: { label: string; onPress: () => void } };
type StepCardProps = { header?: { title: string; index?: number; total?: number } };
type PressableProps = { accessibilityLabel?: string; disabled?: boolean; onPress: () => void };
type ButtonProps = { label: string; faded?: boolean; disabled?: boolean; busy?: boolean; onPress: () => void };

const plate = (screen: Screen, title: string) => screen.parts('StepCard').some((part) => (part as StepCardProps).header?.title === title);
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
const tile = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => (part as PressableProps).accessibilityLabel?.startsWith(label)) as PressableProps | undefined;
const bubbleTitle = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title?: string } | undefined)?.title;

async function toChoose(screen: Screen) {
  assert.ok(await screen.until(() => screen.canPress('방법 고르기')), 's1');
  await screen.press('방법 고르기');
  assert.ok(await screen.until(() => plate(screen, '방법 고르기')), 's2');
}

async function toNotify(screen: Screen) {
  await toChoose(screen);
  await screen.run(() => tile(screen, '날짜만 알리기')?.onPress());
  assert.ok(await screen.until(() => plate(screen, '사정 알리기')), 's3');
}

/** s3 에서 날짜와 사정을 적는다 */
async function fill(screen: Screen, date = '2027-03-05', reason = '월급이 3월 5일에 들어와요') {
  await screen.run(() => (screen.parts('DateSheet')[0] as { onPick: (date: string) => void }).onPick(date));
  await screen.run(() => (screen.parts('Field')[0] as { onChangeText: (text: string) => void }).onChangeText(reason));
}

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  overdueMock.resetOverdueMock();
  query.onlineManager.setOnline(true);
});

test('s1 연체 알림: 알림 조각(3/1 오전 9:00), 밀린 돈, 「방법 고르기」 → s2 다섯 방법', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  assert.ok(await screen.until(() => plate(screen, '연체 알림')), 's1');
  assert.ok(screen.has('2회차 갚는 날이 지났어요'));
  assert.ok(screen.has('3/1 오전 9:00'));
  assert.ok(screen.has('밀린 돈'));
  assert.equal(bubbleTitle(screen), '같이 방법을\n찾아봐요');
  await screen.press('방법 고르기');
  assert.ok(await screen.until(() => plate(screen, '방법 고르기')));
  for (const label of ['지금 갚기', '회차 나누기 요청', '날짜 미루기 요청', '상환 일정 도우미', '날짜만 알리기']) assert.ok(tile(screen, label), label);
  assert.ok(screen.has('AI 추천'), '도우미 배지는 피그마대로');
  assert.ok(screen.has('2회차를 다 갚거나 새 일정이 정해지면 연체가 풀려요'));
});

// 한 번 옮기면 화면이 다시 보일 때까지 누름을 막으므로(useNavigateOnce) 가는 곳마다 새로 연다
for (const [label, to] of [
  ['지금 갚기', { pathname: '/contract/[id]/repay', params: { id: '1049' } }],
  ['회차 나누기 요청', { pathname: '/contract/[id]/change', params: { id: '1049', type: 'SPLIT' } }],
  ['날짜 미루기 요청', { pathname: '/contract/[id]/change', params: { id: '1049', type: 'POSTPONE' } }],
  ['상환 일정 도우미', { pathname: '/(tabs)/helper', params: { contractId: '1049', from: 'overdue' } }],
] as const) {
  test(`s2 「${label}」 가는 곳(약속 번호와 종류만)`, async () => {
    const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
    await toChoose(screen);
    await screen.run(() => {
      tile(screen, label)?.onPress();
      tile(screen, label)?.onPress();
    });
    assert.deepEqual(screen.navigations, [{ how: 'push', to }], '두 번 눌러도 한 번');
  });
}

test('정상: s3 날짜와 사정 → 미리보기(금액 없음) → a1 「알리기」 → s4, 두 쪽 목록에 한 줄', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  assert.equal(screen.canPress('갚겠다고 알리기'), false, '날짜를 고르기 전에는 잠김');
  await fill(screen);
  assert.ok(screen.has('3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.'), '「도윤님께 가는 말」 미리보기');
  await screen.press('3/5에 갚겠다고 알리기');
  assert.equal(sheetTitle(screen), '이 날짜로 알릴까요?');
  const confirm = screen.sheet() as SheetProps;
  await screen.run(() => {
    confirm.primary.onPress();
    confirm.primary.onPress();
  });
  assert.ok(await screen.until(() => plate(screen, '알린 내용')), 's4');
  assert.ok(screen.has('3/5(금)'));
  assert.ok(screen.has('3/1(월)'), '알린 날(서버 createdAt)');
  assert.ok(screen.has('3/5 전에 갚아도 돼요.\n날짜를 고치면 옛 알림도 남아요.'));
  const notes = overdueMock.mockOverdueNotes(1061);
  assert.equal(notes.length, 2, '처음 알림 + 새 알림 하나(두 번 눌러도 한 번만)');
  assert.equal(notes[1].payDate, '2027-03-05');
  assert.doesNotMatch(notes[1].message ?? '', /만원/);
  assert.equal(sheetTitle(screen), undefined);
});

test('s4 「고쳐서 다시 알리기 ›」 → s3 적은 값 그대로, 다시 보내면 새 줄', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await fill(screen);
  await screen.press('3/5에 갚겠다고 알리기');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알린 내용')));
  await screen.run(() => tile(screen, '고쳐서 다시 알리기')?.onPress());
  assert.ok(await screen.until(() => plate(screen, '사정 알리기')));
  assert.ok(screen.canPress('3/5에 갚겠다고 알리기'), '날짜가 그대로');
  await fill(screen, '2027-03-08');
  await screen.press('3/8에 갚겠다고 알리기');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알린 내용')));
  assert.ok(screen.has('3/8(월)'));
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 3, '옛 알림은 남는다');
});

test('a2 보내기 끊김: 알림창, 적은 값 그대로, 「다시 알리기」로 한 줄만', async () => {
  overdueMock.setMockOverdueScenario('sendFail');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await fill(screen);
  await screen.press('3/5에 갚겠다고 알리기');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '알리지 못했어요'), 'a2');
  const failed = screen.sheet() as SheetProps;
  assert.equal(failed.tag, null);
  assert.equal(failed.otter, 'peekSweat');
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 1, '저절로 다시 보내지 않음');
  await screen.run(() => failed.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알린 내용')));
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 2);
});

test('b1 답 기다리는 변경 요청: 나누기, 미루기, 일정 바꾸기 요청 흐리게 + 이유', async () => {
  overdueMock.setMockOverdueScenario('pending');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toChoose(screen);
  assert.ok(screen.has('도윤님 답을 기다리는 요청이 있어요'));
  assert.equal(tile(screen, '회차 나누기 요청')?.disabled, true);
  assert.equal(tile(screen, '날짜 미루기 요청')?.disabled, true);
  assert.equal(tile(screen, '지금 갚기')?.disabled, false);
  assert.equal(tile(screen, '날짜만 알리기')?.disabled, false);
  await screen.run(() => tile(screen, '날짜만 알리기')?.onPress());
  assert.ok(await screen.until(() => plate(screen, '사정 알리기')));
  assert.equal((screen.button('일정 바꾸기 요청') as ButtonProps).faded, true);
});

test('b4 변경 3번 다 씀: 피그마 이유 글', async () => {
  overdueMock.setMockOverdueScenario('quota');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toChoose(screen);
  assert.ok(screen.has('이 약속은 일정을 3번 다 바꿔서 더 바꿀 수 없어요'));
  assert.equal(tile(screen, '회차 나누기 요청')?.disabled, true);
});

test('b3 갚기 확인 중: s1 띠, s2 갚기와 일정 바꾸기 흐리게 + 「확인이 끝나면 알려 드릴게요」, 방법 고르기는 켜짐', async () => {
  overdueMock.setMockOverdueScenario('confirming');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  assert.ok(await screen.until(() => plate(screen, '연체 알림')));
  assert.ok(screen.has('2회차 10만원을\n은행이 확인하고 있어요'), '확인 중 띠');
  assert.ok(screen.has('확인이 끝날 때까지 다시 보내지 않아요'));
  await toChoose(screen);
  assert.ok(screen.has('확인이 끝나면 알려 드릴게요'));
  assert.equal(tile(screen, '지금 갚기')?.disabled, true);
  assert.equal(tile(screen, '회차 나누기 요청')?.disabled, true);
  assert.equal((screen.button('2회차 10만원 갚기') as ButtonProps).faded, true);
});

test('b2 연체가 풀림: 만세 말풍선, 남은 돈, 「약속 상세로」', async () => {
  overdueMock.setMockOverdueScenario('paid');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  assert.ok(await screen.until(() => plate(screen, '남은 돈')));
  assert.equal(bubbleTitle(screen), '2회차를 갚아서\n연체가 풀렸어요');
  await screen.press('약속 상세로');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]', params: { id: '1049' } } });
});

test('a3 약속을 불러오지 못함: 알림창, 「홈으로」', async () => {
  overdueMock.setMockOverdueScenario('loadFail');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요'));
});

test('s2, s3 처음 구역(개발 모드 주소 값)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049, devState: 's3' }, newClient());
  assert.ok(await screen.until(() => plate(screen, '사정 알리기')));
});

test('뒤로: s3 → s2 → s1 → 앞 화면', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await screen.back();
  assert.ok(plate(screen, '방법 고르기'));
  await screen.back();
  assert.ok(plate(screen, '연체 알림'));
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), { how: 'back' });
});

test('결과 모름 + 내역도 못 읽음 → a2. 「다시 알리기」는 내역부터 읽어 이미 저장된 알림이면 다시 보내지 않고 s4', async () => {
  overdueMock.setMockOverdueScenario('sendLost');
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await fill(screen);
  await screen.press('3/5에 갚겠다고 알리기');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '알리지 못했어요'), 'a2');
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 2, '서버에는 저장됨');
  // 다시 눌렀는데 내역을 또 못 읽음: 보내지 않고 a2 그대로
  overdueMock.failNextOverdueList();
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  await screen.wait(700);
  assert.equal(sheetTitle(screen), '알리지 못했어요');
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 2, '내역을 못 읽으면 보내지 않음');
  // 내역을 읽으면 앞 시도의 알림을 찾아 s4(새로 보내지 않음)
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알린 내용')), 's4');
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 2, '같은 알림이 두 줄 생기지 않음');
});

test('보내기 전 내역을 못 읽으면 보내지 않고 a2', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await fill(screen);
  await screen.press('3/5에 갚겠다고 알리기');
  overdueMock.failNextOverdueList();
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '알리지 못했어요'));
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 1);
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알린 내용')));
  assert.equal(overdueMock.mockOverdueNotes(1049).length, 2);
});

test('범위 밖 날짜(오늘부터 30일 뒤)는 고르지 않음', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1049 }, newClient());
  await toNotify(screen);
  await fill(screen, '2027-04-01');
  assert.equal(screen.canPress('4/1에 갚겠다고 알리기'), false);
  assert.ok(screen.button('갚겠다고 알리기'), '날짜가 비어 있음');
});
