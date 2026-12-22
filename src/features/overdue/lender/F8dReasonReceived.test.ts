// F8d 사정 알림 받기 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(12번)
// 목업 약속 1061(박도윤 쪽, 같은 약속의 빌려준 사람 화면, 하린님의 처음 알림 3/5(금)). 상황은 fixtures/overdue.ts 를 바로 바꾼다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const overdueMock = real<{
  resetOverdueMock: () => void;
  setMockOverdueScenario: (value: string | null) => void;
  mockOverdueNotes: (contractId: number) => { noteId: number; answer: string | null }[];
  mockCreateOverdueNote: (contractId: number, myRole: string, list: unknown, body: { payDate: string; message: string }) => { noteId: number };
  overdueStoryList: (contractId: number, flags: Record<string, boolean>) => unknown;
}>('api/mock/fixtures/overdue');

const ROUTE = { path: 'features/overdue/OverdueScreen', name: 'OverdueScreen' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; tag?: string | null; otter?: string; primary: { label: string; onPress: () => void } };
type StepCardProps = { header?: { title: string } };
type ButtonProps = { label: string; faded?: boolean; onPress: () => void };

const plate = (screen: Screen, title: string) => screen.parts('StepCard').some((part) => (part as StepCardProps).header?.title === title);
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
const bubbleTitle = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title?: string } | undefined)?.title;

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  overdueMock.resetOverdueMock();
});

async function open(scenario: string | null = null) {
  overdueMock.setMockOverdueScenario(scenario);
  const screen = await openScreen(ROUTE, { contractId: 1061 }, newClient());
  return screen;
}

test('s1 하린님이 알렸어요: 보낸 말, 원래 → 알린 것(금액 그대로), 알림만 받은 거라는 안내', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => plate(screen, '하린님이 알렸어요')), 's1');
  assert.equal(bubbleTitle(screen), '3/5(금)에\n갚을 수 있대요');
  assert.ok(screen.has('하린님이 갚을 날을 알렸어요'));
  assert.ok(screen.has('3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.'));
  assert.ok(screen.has('2/28(일)'));
  assert.ok(screen.has(' 그대로'));
  assert.ok(screen.has('알림만 받은 거라 약속 조건과 연체는 그대로예요'));
  assert.ok(screen.canPress('알겠어요'));
  assert.ok(screen.canPress('거절하기'));
});

test('정상 「알겠어요」 → s2, 두 번 눌러도 한 번, 약속 보기', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  const ack = screen.button('알겠어요') as ButtonProps;
  await screen.run(() => {
    ack.onPress();
    ack.onPress();
  });
  assert.ok(await screen.until(() => plate(screen, '알겠다고 했어요')), 's2');
  assert.ok(screen.has('하린님이 날짜를 고치면 옛 알림도 남아요'));
  assert.equal(overdueMock.mockOverdueNotes(1061)[0].answer, 'ACK');
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]', params: { id: '1061' } } });
});

test('「거절하기」 → a1 확인 → s3 거절했어요(약속 조건은 그대로, 다음 회차)', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('거절하기')));
  await screen.press('거절하기');
  assert.equal(sheetTitle(screen), '거절할까요?');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '거절했어요')), 's3');
  assert.ok(screen.has('약속 조건은 그대로예요'));
  assert.ok(screen.has('3/31(수), 10만원'));
  assert.equal(overdueMock.mockOverdueNotes(1061)[0].answer, 'DECLINE');
  assert.equal(sheetTitle(screen), undefined);
});

test('a2 답 보내기 끊김: 알림창, 답은 아직 없음, 「다시 보내기」로 고른 답 그대로', async () => {
  const screen = await open('answerFail');
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await screen.press('알겠어요');
  assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
  const failed = screen.sheet() as SheetProps;
  assert.equal(failed.tag, null);
  assert.equal(failed.otter, 'peekSweat');
  assert.equal(overdueMock.mockOverdueNotes(1061)[0].answer, null);
  await screen.run(() => failed.primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알겠다고 했어요')));
});

test('b1 다시 알림: 새로 알린 날 + 「지난 알림」 줄, 칩 「다시 알렸어요」', async () => {
  const screen = await open('resent');
  assert.ok(await screen.until(() => plate(screen, '하린님이 알렸어요')));
  assert.ok(screen.has('하린님이 갚을 날을 다시 알렸어요'));
  assert.ok(screen.has('지난 알림'));
  assert.ok(screen.has('3/5(금)으로 알렸어요, 3/1 오전 10:12'));
  assert.equal(bubbleTitle(screen), '3/8(월)에\n갚을 수 있대요');
});

test('b2 이미 답함: 답 버튼 대신 상태 줄과 약속 보기', async () => {
  const screen = await open('declined');
  assert.ok(await screen.until(() => screen.has('3/1에 「거절하기」로 답했어요')));
  assert.equal(screen.button('알겠어요'), undefined);
  assert.ok(screen.canPress('약속 보기'));
});

test('b3 그 사이 받음: 받았어요 띠, 답 버튼 흐리게 + 이유, 비교 타일 없음', async () => {
  const screen = await open('paid');
  assert.ok(await screen.until(() => screen.has('2회차 10만원을 받았어요\n연체가 풀렸어요')));
  assert.equal((screen.button('알겠어요') as ButtonProps).faded, true);
  assert.equal((screen.button('거절하기') as ButtonProps).faded, true);
  assert.ok(screen.has('이미 받은 회차라 답하지 않아도 돼요'));
  assert.equal(screen.has('알림만 받은 거라 약속 조건과 연체는 그대로예요'), false);
});

test('받은 알림이 없으면 빈 모습, a3 불러오지 못함', async () => {
  const empty = await open('empty');
  assert.ok(await empty.until(() => bubbleTitle(empty) === '받은 날짜 알림이\n없어요'));
  assert.equal(empty.button('알겠어요'), undefined);
  await closeScreens();
  overdueMock.resetOverdueMock();
  const failed = await open('loadFail');
  assert.ok(await failed.until(() => sheetTitle(failed) === '약속을 불러오지 못했어요'));
});

test('a2 「다시 보내기」는 그 사이 새 알림이 와도 처음 고른 알림에 답함', async () => {
  const screen = await open('answerFail');
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await screen.press('알겠어요');
  // 답이 끊기는 동안 하린님이 고쳐서 다시 알림
  const list = overdueMock.overdueStoryList(1049, { changePending: false, changeQuotaUsedUp: false, repayConfirming: false });
  const fresh = overdueMock.mockCreateOverdueNote(1049, 'BORROWER', list, { payDate: '2027-03-08', message: '3/8(월)에 2회차를 갚을게요.' });
  assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'));
  await screen.wait(400);
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  await screen.wait(700);
  const notes = overdueMock.mockOverdueNotes(1061);
  assert.equal(notes.find((one) => one.noteId === 8101)?.answer, 'ACK');
  assert.equal(notes.find((one) => one.noteId === fresh.noteId)?.answer, null, '새 알림에는 답하지 않음');
});

test('약속 카드 작은 알약은 「상환 중」 한 칸(D-day 없음)', async () => {
  const screen = await open('paid');
  assert.ok(await screen.until(() => screen.has('상환 중')));
  assert.equal(screen.has('D-'), false);
});
