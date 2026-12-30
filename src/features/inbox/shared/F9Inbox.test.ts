// F9a, F9b 알림함과 홈 종을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(16번)
// 글과 갈 곳 규칙은 domain/inbox.test.ts, inboxOpen.test.ts 가 따로 본다. 목업 오늘은 2027-03-01(이하린 스위치면 3월 2일).

import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import type * as BundleMock from '../../../api/mock/fixtures/bundleReceived.ts';
import type * as StoryMock from '../../../api/mock/fixtures/changeStory.ts';
import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as InboxMock from '../../../api/mock/fixtures/inbox.ts';
import type { mockCall as MockCall } from '../../../api/mock/index.ts';
import type * as NoticeApi from '../../../api/notice.ts';
import type * as User from '../../../api/user.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as Contract from '../../../api/contract.ts';
import type { InboxPage, InstallmentList, Notice } from '../../../types/index.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setCanGoBack, setFocused, setSegments } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const session = real<typeof Session>('lib/session');
type Mocks = { -readonly [K in keyof typeof InboxMock]: (typeof InboxMock)[K] };
const mocks = real<Mocks>('api/mock/fixtures/inbox');
const original = { ...mocks };

const api = real<{ mockCall: typeof MockCall }>('api/mock');
/** 지금 몇 번째 시험인지. afterEach 가 올린다 */
let round = 0;
const plainMockCall = api.mockCall;
/**
 * 목업은 보낼 때가 아니라 답할 때(300ms 뒤) mocks 를 부른다. 화면을 닫아도 보낸 요청은 남아서, 앞 시험이 끝난 뒤의 답이
 * 다음 시험의 목업을 부르거나 읽음 기록을 바꾼다. 그래서 앞 시험의 요청은 목업을 부르지 않고 답도 하지 않게 한다
 */
const mockCall: typeof MockCall = async (resolve, options) => {
  const sentIn = round;
  const isOver = () => sentIn !== round;
  try {
    const value = await plainMockCall((flags) => (isOver() ? (undefined as ReturnType<typeof resolve>) : resolve(flags)), options);
    if (!isOver()) return value;
  } catch (error) {
    if (!isOver()) throw error;
  }
  return new Promise<never>(() => {});
};
api.mockCall = mockCall;
const user = real<{ mockMe: (...args: unknown[]) => unknown }>('api/mock/fixtures/user');
const { mockMe } = user;
const { getMe, userKeys } = real<typeof User>('api/user');
const { noticeKeys } = real<typeof NoticeApi>('api/notice');
const { contractKeys, getContract, getInstallments } = real<typeof Contract>('api/contract');
// 기본 목업에 없는 약속 번호를 읽을 때(API-CTR-02) 맨 먼저 부르는 것
const contracts = real<{ overdueStoryContract: (...args: unknown[]) => unknown }>('api/mock/fixtures/overdue');
const { overdueStoryContract } = contracts;
// 회차 읽기(API-TR-03) 목업이 부르는 것
const turns = real<{ withMockRepays: (...args: unknown[]) => unknown }>('api/mock/fixtures/repayStory');
const { withMockRepays } = turns;
const connect = real<typeof ConnectMock>('api/mock/fixtures/connect');
const helperMock = real<{ setMockHelperEntry: (contractId: number, source: unknown) => void; resetHelperMock: () => void }>('api/mock/fixtures/helper');

/** 이 요청은 서버가 바로 처리하고(run) 답만 늦는다. answer 를 부르면 가장 먼저 보낸 것의 답이 온다 */
function lateAnswer(name: 'mockReadNotice' | 'mockReadAll' | 'mockUnreadCount' | 'mockMe', run = { ...original, mockMe }[name] as (...args: unknown[]) => unknown) {
  const held: (() => void)[] = [];
  let hit = false;
  Object.assign(name === 'mockMe' ? user : mocks, {
    [name]: (...args: unknown[]) => {
      hit = true;
      return run(...args);
    },
  });
  const call = api.mockCall; // 두 요청을 함께 늦출 수 있게 앞의 것 위에 얹는다
  api.mockCall = async (resolve) => {
    let late = false;
    const value = await call((flags) => {
      hit = false;
      const made = resolve(flags);
      late = hit;
      return made;
    });
    if (late) await new Promise<void>((done) => held.push(done));
    return value;
  };
  return { waiting: () => held.length, answer: () => held.shift()?.() };
}

const SCREEN = { path: 'features/inbox/shared/F9Inbox', name: 'F9Inbox' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Press = { accessibilityLabel?: string; onPress: () => void; disabled?: boolean; 'aria-selected'?: boolean; 'aria-checked'?: boolean };

const presses = (screen: Screen) => screen.parts('Pressable') as Press[];
const find = (screen: Screen, text: string) => presses(screen).find((part) => part.accessibilityLabel?.includes(text));
const tap = (screen: Screen, text: string, times = 1) =>
  screen.run(() => {
    const part = find(screen, text);
    assert.ok(part && !part.disabled, `누를 곳 「${text}」`);
    for (let i = 0; i < times; i += 1) part.onPress();
  });
const rows = (screen: Screen) => presses(screen).flatMap((part) => (part.accessibilityLabel && /, (오늘|\d+월|\d+년) /.test(part.accessibilityLabel) ? [part.accessibilityLabel] : []));
const unreadRows = (screen: Screen) => rows(screen).filter((label) => label.startsWith('안 읽음')).length;
const pose = (screen: Screen) => screen.parts('Otter').map((part) => part.pose);
const toastNow = () => useToastStore.getState().current;
const wentTo = (screen: Screen) => screen.until(() => screen.navigations.length > 0).then(() => screen.navigations.map(({ how, to }) => ({ how, to })));

async function openInbox(client = newClient()) {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, client);
  assert.ok(await screen.until(() => find(screen, '모두 읽음') !== undefined), '처음 읽기');
  return screen;
}
const openHarin = () => {
  useDevState.setState({ inboxBorrower: true });
  return openInbox();
};
/** 목업 알림 하나만 둔다 */
function onlyNotice(more: Partial<Notice>): void {
  const notice: Notice = { notificationId: 1, tab: 'LEND', category: 'REPAYMENT', type: 'DUE_ALERT', title: '시험 알림', body: '설명', contractId: 1042, link: null, read: true, createdAt: '2027-02-28T00:00:00Z', ...more };
  mocks.mockInbox = () => ({ groups: [{ date: '2027-02-28', items: [notice] }], nextCursor: null });
  mocks.mockUnreadCount = () => original.mockUnreadCount({ inboxEmpty: true });
}

afterEach(async () => {
  await closeScreens();
  round += 1;
  Object.assign(mocks, original);
  user.mockMe = mockMe;
  api.mockCall = mockCall;
  contracts.overdueStoryContract = overdueStoryContract;
  turns.withMockRepays = withMockRepays;
  mocks.resetInboxMock();
  helperMock.resetHelperMock();
  mock.restoreAll();
  mock.timers.reset();
  useDevState.getState().reset();
  useToastStore.setState({ current: null });
});

test('박도윤: 받을 약속, 갚을 약속, 내 계정 알림이 한 목록에 새것부터. 칸 전환과 「1 / 2」는 없다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(!screen.has('도윤님') && find(screen, '모두 읽음') === undefined, '읽는 동안은 빈 틀, 「모두 읽음」 없음');
  assert.ok(await screen.until(() => rows(screen).length === 10));
  assert.deepEqual(screen.parts('StepCard')[0].header, { title: '내 알림' });
  assert.ok(presses(screen).every((part) => part['aria-selected'] === undefined), '탭이 없다');
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 2개')));
  assert.deepEqual(rows(screen).slice(0, 3), [
    '안 읽음, 내 계정, 오늘 09시 12분, 5회 오류로 PIN이 잠겼어요, 누르면 PIN을 다시 정할 수 있어요',
    '안 읽음, 받을 약속, 상환, 2월 28일 20시 5분, 하린님이 2-1회차 7만원을 보냈어요, 영수증이 나왔어요',
    '받을 약속, 상환, 2월 18일 09시, 받을 돈의 상환일이 지났어요, 앱에서 약속을 확인해 주세요.',
  ]);
  assert.deepEqual(
    rows(screen).slice(3).map((label) => label.split(', ')[0]),
    ['내 계정', '받을 약속', '받을 약속', '갚을 약속', '갚을 약속', '갚을 약속', '받을 약속'],
  );
  assert.ok(screen.has('오늘 3월 1일(월)') && screen.has('지난 알림'));
  assert.equal(find(screen, '전체')?.['aria-checked'], true);
  assert.deepEqual(pose(screen), ['glassesRead']);
});

test('이하린(F9a s1): 오늘과 지난 알림. 도우미 알림도 갚을 약속', async () => {
  const screen = await openHarin();
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 2개')));
  assert.ok(screen.has('오늘 3월 2일(화)') && screen.has('지난 알림'));
  assert.equal(rows(screen).length, 8);
  assert.ok(rows(screen).some((label) => label.startsWith('갚을 약속, 도우미, 2월 21일 09시')));
  assert.deepEqual(pose(screen), ['glassesRead']);
});

test('카드마다 알약 글이 있다(색만으로 나누지 않는다). 안 읽은 알림에만 점', async () => {
  const screen = await openInbox();
  const texts = screen.parts('Text').map((part) => part.children);
  assert.deepEqual(['받을 약속', '갚을 약속', '내 계정'].map((name) => texts.filter((text) => text === name).length), [5, 3, 2]);
  assert.deepEqual(['상환', '도우미', '할 일'].map((name) => texts.filter((text) => text === name).length), [6, 0, 3], '칩 하나씩과 카드 다섯, 없음, 둘');
});

test('칩은 받을 약속과 갚을 약속 모두에 적용하고, 비면 「전체 보기」로 돌아온다', async () => {
  const asked = mock.fn((ask: Parameters<typeof original.mockInbox>[0], flags?: Parameters<typeof original.mockInbox>[1]) => (ask.category === 'CHANGE' ? { groups: [], nextCursor: null } : original.mockInbox(ask, flags)));
  mocks.mockInbox = asked;
  const screen = await openInbox();
  assert.equal(asked.mock.callCount(), 1, '목록은 한 번만 부른다');
  await tap(screen, '변경');
  assert.ok(screen.parts('ActivityIndicator').length > 0 && rows(screen).length === 0, '칩을 처음 읽는 동안');
  assert.ok(await screen.until(() => screen.has('변경 알림이 없어요')));
  await tap(screen, '전체 보기');
  assert.equal(rows(screen).length, 10);
  await tap(screen, '할 일');
  assert.ok(await screen.until(() => rows(screen).length === 2));
  assert.deepEqual(rows(screen).map((label) => label.split(', ')[0]), ['갚을 약속', '받을 약속']);
});

test('빨리 여러 칩을 눌러도 마지막 칩의 알림만 보인다', async () => {
  const screen = await openHarin();
  await tap(screen, '할 일');
  await tap(screen, '변경');
  await tap(screen, '상환');
  assert.ok(await screen.until(() => rows(screen).length === 4));
  await screen.wait(400);
  assert.ok(rows(screen).every((label) => /갚을 약속, (상환|도우미)/.test(label)));
});

test('칩을 못 읽으면 목록 자리에서 다시 불러온다. 전체는 그대로', async () => {
  const screen = await openHarin();
  useDevState.setState({ inboxReadFail: true });
  await tap(screen, '할 일');
  assert.ok(await screen.until(() => screen.has('알림을 불러오지 못했어요')));
  assert.ok(!screen.sheets().some((sheet) => sheet.visible));
  useDevState.setState({ inboxReadFail: false });
  await tap(screen, '다시 불러오기');
  assert.ok(await screen.until(() => rows(screen).length === 2));
  await tap(screen, '전체');
  assert.equal(rows(screen).length, 8);
});

test('모두 읽음: 성공한 뒤에만 점을 지우고 토스트. 두 번 눌러도 한 번만 보낸다', async () => {
  const sent = mock.fn(original.mockReadAll);
  mocks.mockReadAll = sent;
  const screen = await openHarin();
  assert.equal(unreadRows(screen), 2);
  await tap(screen, '모두 읽음', 2);
  assert.ok(await screen.until(() => find(screen, '모두 읽음')?.disabled === true));
  assert.equal(unreadRows(screen), 2, '답이 오기 전');
  assert.ok(await screen.until(() => unreadRows(screen) === 0));
  assert.equal(toastNow()?.message, '알림을 모두 읽었어요');
  assert.ok(screen.has('하린님, 새 알림이 없어요') && screen.has('알림을 모두\n읽었어요'), '수도 같이 바뀐다');
  assert.deepEqual(pose(screen), ['peek']);
  await screen.wait(700);
  assert.equal(unreadRows(screen), 0);
  assert.equal(find(screen, '모두 읽음')?.disabled, true);
  assert.deepEqual(sent.mock.calls.map((call) => call.arguments[0]), [{ category: 'ALL' }]);
});

test('모두 읽음은 고른 칩만 보낸다', async () => {
  const sent = mock.fn(original.mockReadAll);
  mocks.mockReadAll = sent;
  const screen = await openHarin();
  await tap(screen, '할 일');
  assert.ok(await screen.until(() => rows(screen).length === 2));
  assert.equal(find(screen, '모두 읽음')?.disabled, true, '할 일은 모두 읽음');
  await tap(screen, '상환');
  assert.ok(await screen.until(() => rows(screen).length === 4));
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => toastNow()?.message === '상환 알림을 읽었어요'));
  assert.deepEqual(sent.mock.calls.map((call) => call.arguments[0]), [{ category: 'REPAYMENT' }]);
});

test('모두 읽음: 전체면 내 계정 알림도 읽음이 되고, 칩만 읽으면 내 계정 알림은 남는다', async () => {
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 2개')));
  lateAnswer('mockUnreadCount'); // 수를 다시 읽는 답이 아직 안 와서 앱이 줄인 수가 보인다
  await tap(screen, '상환');
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 1개')));
  await tap(screen, '전체');
  assert.ok(await screen.until(() => unreadRows(screen) === 1));
  assert.ok(find(screen, 'PIN이 잠겼어요')?.accessibilityLabel?.startsWith('안 읽음'));
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => unreadRows(screen) === 0 && screen.has('도윤님, 새 알림이 없어요')));
});

test('모두 읽음을 못 하면 점은 그대로이고 다시 누를 수 있다', async () => {
  useDevState.setState({ inboxReadAllFail: true });
  const screen = await openHarin();
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => toastNow()?.message === '읽음으로 바꾸지 못했어요'));
  assert.equal(toastNow()?.sub, '잠시 뒤 다시 눌러 주세요');
  assert.equal(unreadRows(screen), 2);
  assert.ok(await screen.until(() => find(screen, '모두 읽음')?.disabled === false));
  useDevState.setState({ inboxReadAllFail: false });
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => unreadRows(screen) === 0));
});

test('모두 읽음보다 먼저 보낸 읽기가 늦게 와도 점을 되살리지 않는다. 처음 읽는 칩도', async () => {
  const screen = await openHarin();
  await tap(screen, '모두 읽음');
  await screen.wait(200);
  // 읽음 전에 만든 답이 칩의 첫 읽기로 늦게 온다. 그 뒤에 보낸 읽기는 새 답
  const stale = original.mockInbox({ category: 'REPAYMENT' }, { inboxBorrower: true });
  let late = true;
  mocks.mockInbox = (ask, flags) => {
    if (ask.category !== 'REPAYMENT' || !late) return original.mockInbox(ask, flags);
    late = false;
    return stale;
  };
  await tap(screen, '상환');
  assert.ok(await screen.until(() => toastNow()?.message === '알림을 모두 읽었어요'));
  assert.ok(await screen.until(() => rows(screen).length === 4));
  await screen.wait(500);
  assert.equal(late, false, '옛 답이 왔다');
  assert.equal(unreadRows(screen), 0);
});

test('읽음 답보다 새로 읽기가 먼저 끝나면 안 읽은 수를 두 번 빼지 않는다', async () => {
  const late = lateAnswer('mockReadNotice');
  const screen = await openHarin();
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => late.waiting() === 1));
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 1개') && unreadRows(screen) === 1), '새로 읽은 수');
  useDevState.setState({ inboxReadFail: true }); // 뒤의 다시 읽기가 바로잡아 주지 못한다
  await screen.run(() => late.answer());
  await screen.wait(1_200);
  assert.ok(screen.has('하린님, 새 알림이 있어요'), '이미 뺀 수인지 몰라 수 없이 말한다');
  assert.equal(unreadRows(screen), 1);
});

test('읽음이 처리되기 전에 읽은 옛 안 읽은 수를 확정된 수로 남기지 않는다', async () => {
  const flags = { inboxBorrower: true };
  const late = lateAnswer('mockReadNotice', () => undefined); // 서버가 아직 처리하지 않음
  const screen = await openHarin();
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => late.waiting() === 1));
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  await screen.wait(700);
  assert.ok(screen.has('하린님, 새 알림 2개'), '처리 전의 수');
  original.mockReadNotice(9306, flags);
  useDevState.setState({ inboxReadFail: true });
  await screen.run(() => late.answer());
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림이 있어요')));
  await screen.wait(400);
  assert.equal(unreadRows(screen), 1);
  assert.ok(!screen.has('새 알림 2개'));
  useDevState.setState({ inboxReadFail: false });
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 1개')), '다시 읽으면 수가 돌아온다');
});

test('모두 읽음 답을 기다리는 사이 이어 읽은 옛 페이지도 읽음이 된다', async () => {
  const flags = { inboxBorrower: true };
  mocks.mockInbox = (ask, now) => original.mockInbox({ ...ask, size: 1 }, now);
  const late = lateAnswer('mockReadAll', () => ({ updated: 2 })); // 서버가 아직 처리하지 않음
  const screen = await openHarin();
  assert.equal(rows(screen).length, 1);
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => late.waiting() === 1));
  await reachEnd(screen);
  assert.ok(await screen.until(() => rows(screen).length === 2));
  assert.equal(unreadRows(screen), 2, '처리 전에 읽은 다음 페이지');
  original.mockReadAll({ category: 'ALL' }, flags);
  useDevState.setState({ inboxReadFail: true });
  await screen.run(() => late.answer());
  assert.ok(await screen.until(() => toastNow()?.message === '알림을 모두 읽었어요'));
  await screen.wait(400);
  assert.equal(unreadRows(screen), 0);
  assert.ok(screen.has('하린님, 반가워요') && !screen.has('모두\n읽었어요'), '수도 다음 페이지도 몰라 모두 읽었다고 하지 않는다');
});

test('두 알림의 읽음 답이 이어서 오면 수를 다시 읽는 답이 늦어도 둘 다 뺀다', async () => {
  const late = lateAnswer('mockReadNotice');
  const screen = await openHarin();
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 2개')));
  lateAnswer('mockUnreadCount');
  for (const [title, sent] of [['3일 남았어요', 1], ['2-1회차 7만원을 다 갚았어요', 2]] as const) {
    await tap(screen, title);
    assert.ok(await screen.until(() => late.waiting() === sent));
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
  }
  await screen.wait(400);
  await screen.run(() => late.answer());
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 1개')));
  await screen.wait(400);
  await screen.run(() => late.answer());
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림이 없어요')));
  assert.equal(unreadRows(screen), 0);
});

for (const fails of [false, true]) {
  test(`틀릴 수 있는 수를 다시 읽는 사이 다음 읽음이 멈춰도 수를 버리지 않고 이어서 다시 읽는다. ${fails ? '그것도 실패하면 버린다' : '읽히면 맞는 수'}`, async () => {
    const flags = { inboxBorrower: true };
    const late = lateAnswer('mockReadNotice', () => undefined); // 서버가 아직 처리하지 않음
    const screen = await openHarin();
    await tap(screen, '3일 남았어요');
    assert.ok(await screen.until(() => late.waiting() === 1));
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await screen.wait(700); // 첫 읽음이 빠지지 않은 수 2를 새로 읽었다
    await tap(screen, '2-1회차 7만원을 다 갚았어요');
    assert.ok(await screen.until(() => late.waiting() === 2));
    for (const id of [9306, 9305]) original.mockReadNotice(id, flags);
    const count = lateAnswer('mockUnreadCount');
    await screen.run(() => late.answer());
    assert.ok(await screen.until(() => count.waiting() === 1), '첫 읽음이 수를 다시 읽는 중');
    useDevState.setState({ inboxReadFail: fails });
    await screen.run(() => late.answer());
    if (!fails) {
      assert.ok(await screen.until(() => count.waiting() === 2), '둘째 읽음이 다시 읽는 중');
      assert.ok(screen.has('하린님, 새 알림 1개'), '멈춘 것은 실패가 아니라 수가 그대로 있다');
      await screen.run(() => count.answer());
      await screen.run(() => count.answer());
    }
    assert.ok(await screen.until(() => screen.has('하린님, 새 알림이 없어요')));
    await screen.wait(400);
    assert.ok(screen.has('하린님, 새 알림이 없어요'));
    assert.equal(unreadRows(screen), 0);
  });
}

/** 모두 읽음이고, 다음 페이지가 있거나(more) 없다 */
function allReadPages(more: boolean): void {
  mocks.mockInbox = (ask, flags) => {
    const page = original.mockInbox(ask, { ...flags, inboxBorrower: true });
    return { groups: page.groups.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, read: true })) })), nextCursor: more ? '9301' : null };
  };
}
const refreshNow = async (screen: Screen) => {
  const control = () => (screen.parts('ScrollView')[0].refreshControl as { props: { refreshing: boolean; onRefresh: () => void } }).props;
  await screen.run(() => void control().onRefresh());
  assert.ok(await screen.until(() => !control().refreshing));
};
const failCount = () => {
  mocks.mockUnreadCount = () => original.mockUnreadCount({ inboxReadFail: true });
};

test('목록은 새로 읽었는데 안 읽은 수만 못 읽으면 앞에 읽은 수를 쓰지 않는다. 다시 읽히면 수가 돌아온다', async () => {
  const screen = await openHarin();
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 2개')));
  failCount();
  await refreshNow(screen);
  assert.ok(screen.has('하린님, 새 알림이 있어요') && !screen.has('새 알림 2개'), '목록에 안 읽은 알림이 있음');
  allReadPages(false);
  await refreshNow(screen);
  assert.ok(screen.has('하린님, 새 알림이 없어요'), '다음 페이지가 없어 목록이 전부');
  assert.equal(find(screen, '모두 읽음')?.disabled, true);
  mocks.mockUnreadCount = original.mockUnreadCount;
  mocks.mockInbox = original.mockInbox;
  await refreshNow(screen);
  assert.ok(screen.has('하린님, 새 알림 2개'));
});

test('안 읽은 수를 못 읽었고 다음 페이지가 더 있으면 모두 읽었다고 하지 않고 「모두 읽음」을 누를 수 있다', async () => {
  allReadPages(true);
  mocks.mockUnreadCount = () => original.mockUnreadCount({ inboxEmpty: true });
  const screen = await openHarin();
  assert.ok(screen.has('알림을 모두\n읽었어요'), '수를 읽었으면 0개인 것을 안다');
  assert.equal(find(screen, '모두 읽음')?.disabled, true);
  failCount();
  await refreshNow(screen);
  assert.ok(screen.has('하린님, 반가워요') && screen.has('알림은 여기에\n모여요') && !screen.has('모두\n읽었어요'));
  assert.equal(find(screen, '모두 읽음')?.disabled, false);
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => toastNow()?.message === '알림을 모두 읽었어요'));
});

test('목록과 안 읽은 수를 둘 다 못 읽으면 보던 목록으로만 말한다', async () => {
  const screen = await openHarin();
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 2개')));
  useDevState.setState({ inboxReadFail: true });
  await refreshNow(screen);
  assert.ok(screen.has('하린님, 새 알림이 있어요') && !screen.has('새 알림 2개'));
  assert.equal(unreadRows(screen), 2);
  assert.equal(find(screen, '모두 읽음')?.disabled, false);
});

test('못 읽은 안 읽은 수는 알림 하나를 읽은 뒤에도 잠깐이라도 되살아나지 않는다', async () => {
  const screen = await openHarin();
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 2개')));
  failCount();
  await refreshNow(screen);
  const count = lateAnswer('mockUnreadCount', () => original.mockUnreadCount({ inboxBorrower: true }));
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => count.waiting() === 1 && unreadRows(screen) === 1), '수를 다시 읽는 중');
  assert.ok(screen.has('하린님, 새 알림이 있어요') && !screen.has('새 알림 1개'));
  await screen.run(() => count.answer());
  assert.ok(await screen.until(() => screen.has('하린님, 새 알림 1개')));
});

test('모두 읽음 답을 기다리는 사이 새로 읽은 알림은 안 읽음 그대로', async () => {
  const late = lateAnswer('mockReadAll');
  const screen = await openHarin();
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => late.waiting() === 1));
  const fresh: Notice = { notificationId: 9307, tab: 'BORROW', category: 'REPAYMENT', type: 'DUE_ALERT', title: '새로 온 알림', body: '', contractId: 42, link: null, read: false, createdAt: '2027-03-02T01:00:00Z' };
  mocks.mockInbox = (ask, flags) => {
    const page = original.mockInbox(ask, flags);
    return { ...page, groups: [{ date: '2027-03-02', items: [fresh] }, ...page.groups] };
  };
  mocks.mockUnreadCount = (flags) => {
    const count = original.mockUnreadCount(flags);
    return { total: count.total + 1, byTab: { ...count.byTab, BORROW: { ...count.byTab.BORROW, total: count.byTab.BORROW.total + 1, repayment: count.byTab.BORROW.repayment + 1 } } };
  };
  await screen.run(() => void (screen.parts('ScrollView')[0].refreshControl as { props: { onRefresh: () => void } }).props.onRefresh());
  assert.ok(await screen.until(() => unreadRows(screen) === 1 && screen.has('하린님, 새 알림 1개')));
  useDevState.setState({ inboxReadFail: true });
  await screen.run(() => late.answer());
  await screen.wait(900);
  assert.equal(unreadRows(screen), 1);
  assert.ok(find(screen, '새로 온 알림')?.accessibilityLabel?.startsWith('안 읽음') && screen.has('하린님, 새 알림이 있어요'));
  assert.equal(find(screen, '모두 읽음')?.disabled, false);
});

test('모두 읽음 답이 오기 전에 계정이 바뀌면 버린다', async () => {
  const screen = await openHarin();
  await tap(screen, '모두 읽음');
  await screen.run(() => void session.clearTokens());
  await screen.wait(600);
  assert.equal(toastNow(), null);
  assert.equal(unreadRows(screen), 2);
});

test('알림을 누르면 약속을 새로 읽어 열고, 연 뒤에 읽음을 보낸다. 다른 줄을 같이 눌러도 하나만', async () => {
  const read = mock.fn(original.mockReadNotice);
  mocks.mockReadNotice = read;
  const screen = await openInbox();
  await screen.run(() => {
    find(screen, '2-1회차 7만원')?.onPress();
    find(screen, '받을 돈의 상환일')?.onPress();
  });
  assert.deepEqual(screen.parts('ActivityIndicator').map((part) => part.accessibilityLabel), ['여는 중']);
  assert.deepEqual(await wentTo(screen), [{ how: 'push', to: { pathname: '/contract/[id]/received', params: { id: '1042' } } }]);
  assert.equal(read.mock.callCount(), 0, '열기 전에는 보내지 않는다');
  assert.ok(await screen.until(() => unreadRows(screen) === 1), 'PIN 알림은 그대로');
  assert.deepEqual(read.mock.calls.map((call) => call.arguments[0]), [9105]);
});

test('읽음을 못 보내도 열린다. 이미 읽은 알림은 보내지 않는다', async () => {
  const read = mock.fn(() => {
    throw Object.assign(new Error('503'), { code: 'UPSTREAM_UNAVAILABLE', status: 503 });
  });
  mocks.mockReadNotice = read;
  const screen = await openInbox();
  await tap(screen, '2-1회차 7만원');
  assert.equal((await wentTo(screen)).length, 1);
  assert.equal(unreadRows(screen), 2);
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  await tap(screen, '1회차 10만원');
  assert.ok(await screen.until(() => screen.navigations.length === 2));
  assert.deepEqual(screen.navigations[1].to, { pathname: '/contract/[id]', params: { id: '1042' } }, '그 뒤에 받은 회차가 있어 약속 상세');
  assert.equal(read.mock.callCount(), 1);
});

test('목업 알림마다 가는 곳', async () => {
  const visit = async (screen: Screen, text: string) => {
    const before = screen.navigations.length;
    await tap(screen, text);
    assert.ok(await screen.until(() => screen.navigations.length > before || screen.sheet() !== undefined), text);
    const to = screen.navigations[before]?.to as { pathname: string; params: Record<string, string> } | undefined;
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    return to ? `${to.pathname} ${Object.values(to.params).join(' ')}` : 'sheet';
  };
  const harin = await openHarin();
  assert.deepEqual(
    [
      await visit(harin, '3일 남았어요'),
      await visit(harin, '2-1회차 7만원을 다 갚았어요'),
      await visit(harin, '모자라요'),
      await visit(harin, '수락했어요'),
      await visit(harin, '서명했어요'),
      await visit(harin, '초대를 보냈어요'),
      await visit(harin, '다른 휴대폰'),
    ],
    ['/contract/[id] 42', '/contract/[id]/receipt/[no] 42 2-1 inbox', '/(tabs)/helper inbox', '/contract/[id] 42', '/contract/[id] 42', '/contract/[id] 42', 'sheet'],
  );
  await closeScreens();
  useDevState.setState({ inboxBorrower: false });
  const doyun = await openInbox();
  assert.deepEqual([await visit(doyun, '받을 돈의 상환일'), await visit(doyun, '나눠 갚고'), await visit(doyun, '하린님과 약속을 맺었어요')], ['/contract/[id] 1043', '/contract/[id] 1042', '/contract/[id] 1042']);
  assert.deepEqual(
    [await visit(doyun, '5만원을 다 갚았어요'), await visit(doyun, '3일 남았어요'), await visit(doyun, '유나님과')],
    ['/contract/[id]/done 1303 paid', 'sheet', 'sheet'], // 마지막 회차는 FULLY_PAID 라 영수증이 아니라 끝난 약속(한 번에 갚은 약속이라 F9e)
  );
});

test('끝난 약속의 지난 알림(b4): 알림창에서 끝난 약속으로, 닫으면 목록 그대로', async () => {
  const screen = await openInbox();
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.equal(screen.sheet()?.title, '이 약속은 끝났어요');
  assert.equal(screen.sheet()?.body, '다 갚아서 끝난 약속이에요.\n기록은 끝난 약속에서 볼 수 있어요.');
  assert.equal(screen.sheet()?.tag, null);
  await screen.run(() => (screen.sheet()?.secondary as { onPress: () => void }).onPress());
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.navigations.length, 0);
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  await screen.run(() => {
    const primary = screen.sheet()?.primary as { onPress: () => void };
    primary.onPress();
    primary.onPress();
  });
  assert.equal(screen.sheet(), undefined);
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '1303' } } }]);
});

test('약속을 못 읽으면 약속 상세로, 연결에서 끊긴 약속과 갈 곳 없는 알림은 열지 않는다', async () => {
  onlyNotice({ contractId: 999_999 });
  const lost = await openInbox();
  await tap(lost, '시험 알림');
  assert.deepEqual(await wentTo(lost), [{ how: 'push', to: { pathname: '/contract/[id]', params: { id: '999999' } } }]);
  await closeScreens();
  onlyNotice({ contractId: 1307, type: 'CONNECT_INVITED' });
  const cut = await openInbox();
  await tap(cut, '시험 알림');
  assert.ok(await cut.until(() => toastNow()?.message === '이어지지 않은 연결이에요'));
  await closeScreens();
  onlyNotice({ contractId: null, read: false });
  const none = await openInbox();
  await tap(none, '시험 알림', 2);
  await none.wait(400);
  assert.equal(none.navigations.length + cut.navigations.length, 0);
  assert.ok(find(none, '시험 알림') && none.parts('ActivityIndicator').length === 0, '다시 누를 수 있다');
});

/** 다음 약속, 송금 읽기가 이 오류로 끝난다 */
function failWith(code: string, status: number): void {
  const fail = () => {
    throw { code, message: '', status };
  };
  contracts.overdueStoryContract = fail;
  mocks.mockPastTransfer = fail;
}

test('연결이나 서버 오류로 못 읽으면 안 읽음으로 남아 다시 누를 수 있고, 볼 수 없는 약속(403, 404)은 읽음', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  for (const [code, status, sent] of [['UPSTREAM_UNAVAILABLE', 503, 0], ['TIMEOUT', 0, 0], ['NETWORK_ERROR', 0, 0], ['NOT_PARTY', 403, 1], ['CONTRACT_NOT_FOUND', 404, 2], ['HTTP_404', 404, 3]] as const) {
    onlyNotice({ contractId: 999_999, read: false });
    failWith(code, status);
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    assert.deepEqual((await wentTo(screen)).map(({ to }) => to), [{ pathname: '/contract/[id]', params: { id: '999999' } }], code);
    await screen.wait(400);
    assert.equal(read.mock.callCount(), sent, code);
    if (sent === 0) {
      await screen.run(() => setFocused(false));
      await screen.run(() => setFocused(true));
      await tap(screen, '안 읽음');
      assert.ok(await screen.until(() => screen.navigations.length === 2), '다시 누름');
    }
    await closeScreens();
  }
});

test('받은 초대 알림: 받기 전이라 약속을 볼 수 없어도(NOT_PARTY) 초대 열기와 읽음, 통신이 끊겼으면 초대 열기와 안 읽음. 받은 뒤면 협상', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  const id = connect.MOCK_INVITE_CONTRACT_ID;
  const openTo = { pathname: '/connect/open/[contractId]', params: { contractId: String(id) } };
  const press = async () => {
    onlyNotice({ contractId: id, type: 'CONNECT_INVITED', read: false });
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    const to = (await wentTo(screen)).map((one) => one.to);
    await screen.wait(400);
    await closeScreens();
    return to;
  };
  connect.resetConnectMock();
  assert.deepEqual(await press(), [openTo]);
  assert.equal(read.mock.callCount(), 1);
  connect.acceptInvite(id, useDevState.getState());
  assert.deepEqual(await press(), [{ pathname: '/contract/[id]/negotiate', params: { id: String(id) } }]);
  assert.equal(read.mock.callCount(), 2);
  failWith('NETWORK_ERROR', 0);
  assert.deepEqual(await press(), [openTo]);
  assert.equal(read.mock.callCount(), 2, '못 읽었으면 안 읽음 그대로');
  connect.resetConnectMock();
});

test('갚는 중 약속에서 상대가 서명했다는 알림: 내 차례면 연 주소가 바로 서명을 그린다(7a, 7p, 7b, 7e, 7h, 7m). 상대 서명 전이면 약속 상세', async () => {
  const story = real<typeof StoryMock>('api/mock/fixtures/changeStory');
  const bundle = real<typeof BundleMock>('api/mock/fixtures/bundleReceived');
  const [mine, theirs, joint] = [story.CHANGE_SEND_CONTRACT_ID, story.CHANGE_ANSWER_CONTRACT_ID, bundle.RECEIVED_CONTRACT_ID];
  const press = async (contractId: number) => {
    onlyNotice({ contractId, type: 'PEER_SIGNED' });
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    const [{ to }] = await wentTo(screen);
    await closeScreens();
    return to as { pathname: string; params: { id: string; requestId?: string } };
  };
  for (const [scenario, contractId, path] of [['7a-sign', mine, 'change'], ['7p-sign', theirs, 'change'], ['7b-sign', theirs, 'review'], ['7e-sign', theirs, 'review'], ['7h-sign', mine, 'review'], ['7m-sign', joint, 'review']] as const) {
    if (scenario === '7m-sign') bundle.setReceivedScenario(scenario);
    else story.setChangeScenario(scenario);
    const { pathname, params } = await press(contractId);
    const sent = path === 'change';
    assert.equal(pathname, sent ? '/contract/[id]/change' : '/contract/[id]/change/review', scenario);
    assert.equal(params.requestId === undefined, sent, scenario);
    const route = sent ? { path: 'features/change/borrower/SendChangeRoute', name: 'SendChangeRoute' } : { path: 'features/change/shared/ReceivedChangeRoute', name: 'ReceivedChangeRoute' };
    const opened = await openScreen(route, { contractId: Number(params.id), requestId: params.requestId && Number(params.requestId), type: 'SPLIT' }, newClient());
    assert.ok(await opened.until(() => opened.canPress('원문 보고 서명하기')), scenario);
    assert.equal(opened.navigations.length, 0, scenario);
    await closeScreens();
  }
  story.setChangeScenario('7a-accepted');
  assert.deepEqual(await press(mine), { pathname: '/contract/[id]', params: { id: String(mine) } });
  story.setChangeScenario('7a');
  story.setChangeScenario('7b');
  bundle.setReceivedScenario('7m');
});

test('약속 번호 없이 송금만 아는 알림: 못 읽으면 안 읽음, 없는 송금이면 열 수 없다고 알리고 읽음. 갈 곳이 원래 없는 알림도 읽음', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  const link = { screen: 'TRANSFER_RESULT', params: { transferId: 999_999 } };
  for (const [code, status, told, sent] of [['UPSTREAM_UNAVAILABLE', 503, '알림을 열지 못했어요', 0], ['TRANSFER_NOT_FOUND', 404, '이 알림은 열 수 없어요', 1]] as const) {
    onlyNotice({ contractId: null, read: false, link });
    failWith(code, status);
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    assert.ok(await screen.until(() => toastNow()?.message === told), code);
    await screen.wait(400);
    assert.equal(read.mock.callCount(), sent, code);
    await closeScreens();
  }
  onlyNotice({ contractId: null, read: false });
  const none = await openInbox();
  await tap(none, '시험 알림');
  assert.ok(await none.until(() => read.mock.callCount() === 2));
});

test('없는 송금이어도 약속을 읽었으면 따로 알리지 않고 지금 약속 상태의 화면을 연 뒤 읽음', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  const link = { screen: 'TRANSFER_RESULT', params: { transferId: 999_999 } };
  for (const [contractId, type, href, sent] of [[1042, 'DISBURSED', { pathname: '/contract/[id]', params: { id: '1042' } }, 1], [3104, 'ENDED', { pathname: '/contract/[id]/negotiate', params: { id: '3104', from: 'inbox' } }, 2]] as const) {
    onlyNotice({ contractId, type, read: false, link });
    mocks.mockPastTransfer = () => {
      throw { code: 'TRANSFER_NOT_FOUND', message: '', status: 404 };
    };
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    assert.deepEqual((await wentTo(screen)).map(({ to }) => to), [href]);
    assert.ok(await screen.until(() => read.mock.callCount() === sent), type);
    assert.equal(toastNow(), null);
    await closeScreens();
  }
});

test('약속은 읽었어도 송금이나 꼭 볼 회차를 서버 오류로 못 읽으면 안 읽음. 다시 누르면 원래 안내와 읽음', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  const reopen = async (screen: Screen) => {
    assert.deepEqual((await wentTo(screen)).map(({ to }) => (to as { pathname: string }).pathname), ['/contract/[id]']);
    await screen.wait(400);
    assert.equal(read.mock.callCount(), 0);
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await tap(screen, '안 읽음');
  };
  onlyNotice({ tab: 'BORROW', type: 'REPAY_FAILED', contractId: 1044, read: false, link: { screen: 'TRANSFER_RESULT', params: { transferId: 7999 } } });
  failWith('UPSTREAM_UNAVAILABLE', 503);
  const failed = await openInbox();
  await tap(failed, '시험 알림');
  await wentTo(failed);
  const past = original.mockPastTransfer(7214);
  assert.ok(past);
  mocks.mockPastTransfer = () => ({ ...past, transferId: 7999, contractId: 1044, installmentId: 4401, status: 'FAILED', failureCode: 'BANK_MAINTENANCE' });
  await reopen(failed);
  assert.ok(await failed.until(() => failed.sheet()?.title === '은행 점검 중이에요'));
  assert.ok(await failed.until(() => read.mock.callCount() === 1));
  await closeScreens();
  read.mock.resetCalls();
  onlyNotice({ type: 'REPAID', contractId: 1042, read: false, createdAt: '2027-02-28T11:05:42Z' });
  turns.withMockRepays = () => {
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '', status: 503 };
  };
  const paid = await openInbox();
  await tap(paid, '시험 알림');
  await wentTo(paid);
  turns.withMockRepays = withMockRepays;
  await reopen(paid);
  assert.ok(await paid.until(() => paid.navigations.length === 2));
  assert.equal((paid.navigations[1].to as { pathname: string }).pathname, '/contract/[id]/received');
  assert.ok(await paid.until(() => read.mock.callCount() === 1));
});

test('볼 수 없는 약속이면 송금을 못 읽었어도 읽음', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  onlyNotice({ contractId: 999_999, read: false, link: { screen: 'TRANSFER_RESULT', params: { transferId: 7999 } } });
  mocks.mockPastTransfer = () => {
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '', status: 503 };
  };
  const screen = await openInbox();
  await tap(screen, '시험 알림');
  assert.ok(await screen.until(() => read.mock.callCount() === 1));
});

test('새 일정으로 바뀐 알림은 약속만이 아니라 회차, 문서 목록, 홈, 캘린더도 새로 읽게 하고 연다', async () => {
  onlyNotice({ category: 'CHANGE', type: 'CHANGE_APPLIED' });
  const client = newClient();
  const old = [
    ['contracts', 'installments', 1042],
    ['documents', 'contract', 1042],
    ['contracts', 'list', 'ACTIVE', {}],
    ['contracts', 'calendar', '2027-03'],
  ];
  for (const key of old) client.setQueryData(key, {});
  const screen = await openInbox(client);
  await tap(screen, '시험 알림');
  assert.deepEqual(await wentTo(screen), [{ how: 'push', to: { pathname: '/contract/[id]', params: { id: '1042' } } }]);
  for (const key of old) assert.equal(client.getQueryState(key)?.isInvalidated, true, key.join());
});

const openHelper = (params: { contractId?: string; from: string }) => {
  // 개발 모드가 아닌 시험에서는 도우미 목업에 이 약속(42)을 직접 알려 준다
  const { mockHelperSource } = real<{ mockHelperSource: (flags: object) => unknown }>('api/assistant');
  helperMock.setMockHelperEntry(42, mockHelperSource({}));
  return openScreen({ path: 'features/helper/borrower/F5dHelper/F5dHelper', name: 'F5dHelper' }, { tabSpace: 0, contractId: params.contractId && Number(params.contractId), from: params.from }, newClient());
};

test('도우미 알림은 약속 번호 없이도(서버 모양) 도우미를 열고, 「닫기」는 알림함으로 돌아온다', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  onlyNotice({ tab: 'BORROW', type: 'ASSISTANT_SHORTFALL', contractId: null, link: { screen: 'ASSISTANT', params: {} }, read: false });
  const inbox = await openInbox();
  await tap(inbox, '시험 알림');
  assert.deepEqual(await wentTo(inbox), [{ how: 'push', to: { pathname: '/(tabs)/helper', params: { from: 'inbox' } } }]);
  assert.ok(await inbox.until(() => read.mock.callCount() === 1));
  await closeScreens();
  const helper = await openHelper({ from: 'inbox' });
  assert.ok(await helper.until(() => find(helper, '닫기') !== undefined));
  await tap(helper, '닫기');
  assert.deepEqual(await wentTo(helper), [{ how: 'dismissTo', to: '/(tabs)/inbox' }]);
});

test('도우미 알림에 약속 번호가 있으면 그 약속이 미리 체크된 도우미를 연다', async () => {
  onlyNotice({ tab: 'BORROW', type: 'ASSISTANT_SHORTFALL', contractId: 42 });
  const inbox = await openInbox();
  await tap(inbox, '시험 알림');
  const { pathname, params } = (await wentTo(inbox))[0].to as { pathname: string; params: { contractId: string; from: string } };
  assert.equal(pathname, '/(tabs)/helper');
  await closeScreens();
  const helper = await openHelper(params);
  const checked = () => (helper.parts('Pressable') as { accessibilityState?: { checked?: boolean }; accessibilityLabel?: string }[]).filter((part) => part.accessibilityState?.checked).map((part) => part.accessibilityLabel);
  assert.ok(await helper.until(() => checked().length === 1));
  assert.match(checked()[0] ?? '', /박도윤/);
});

const PIN = '5회 오류로 PIN이 잠겼어요';
type Buttons = { title: string; body: string; primary: { label: string; onPress: () => void }; secondary: { label: string; onPress: () => void }; onClose: () => void };
const buttons = (screen: Screen) => screen.sheet() as unknown as Buttons;

test('PIN 잠김 알림: 새로 읽은 내 정보로 아직 잠겨 있으면 알림창. 열리면 읽음, 「PIN 다시 정하기」는 새 PIN 설정, 닫으면 그대로', async () => {
  const read = mock.fn(original.mockReadNotice);
  mocks.mockReadNotice = read;
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 2개')), '이때 읽은 내 정보는 안 잠김');
  useDevState.setState({ pinLocked: true });
  await tap(screen, PIN, 2);
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  const { title, body, primary, secondary } = buttons(screen);
  assert.deepEqual([title, body], ['PIN이 잠겨 있어요', 'PIN을 5번 틀려서 송금과 갚기만 잠겼어요.\n새 PIN을 정하면 다시 쓸 수 있어요.']);
  assert.deepEqual([primary.label, secondary.label, screen.sheet()?.tag], ['PIN 다시 정하기', '닫기', null]);
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 1개') && unreadRows(screen) === 1), '전체 수에서도 하나 빠진다');
  await screen.run(() => secondary.onPress());
  assert.deepEqual([screen.sheet(), screen.navigations.length], [undefined, 0]);
  await tap(screen, PIN);
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  await screen.run(() => {
    buttons(screen).primary.onPress();
    buttons(screen)?.primary.onPress();
  });
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(auth)/reset-pin' }]);
  assert.deepEqual(read.mock.calls.map((call) => call.arguments[0]), [9402]);
  assert.equal(toastNow(), null);
});

test('PIN 잠김 알림: 이미 풀렸으면 알려 주고 읽음, 못 읽었으면 안 읽음으로 남아 다시 누를 수 있다', async () => {
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 2개')));
  user.mockMe = () => {
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '', status: 503 };
  };
  await tap(screen, PIN);
  assert.ok(await screen.until(() => toastNow()?.message === '알림을 열지 못했어요'));
  await screen.wait(400);
  assert.deepEqual([unreadRows(screen), screen.sheet()], [2, undefined]);
  user.mockMe = mockMe;
  await tap(screen, PIN);
  assert.ok(await screen.until(() => toastNow()?.message === '지금은 PIN이 잠겨 있지 않아요'));
  assert.ok(await screen.until(() => unreadRows(screen) === 1));
  assert.equal(screen.sheet(), undefined);
});

for (const first of [true, false]) {
  test(`PIN 잠김 알림: 잠기기 전에 떠난 내 정보 읽기가 돌고 있어도 누른 뒤에 읽은 값으로 정한다. ${first ? '첫 읽기' : '다시 읽기'}`, async () => {
    const client = newClient();
    if (!first) {
      client.setQueryData(userKeys.me, await getMe());
      await client.invalidateQueries({ queryKey: userKeys.me });
    }
    const late = lateAnswer('mockMe'); // 서버가 답을 만든 때는 잠기기 전
    const screen = await openInbox(client);
    assert.ok(await screen.until(() => late.waiting() === 1));
    // 갚기 화면처럼 같은 읽기를 기다리던 곳
    const other = client.fetchQuery({ queryKey: userKeys.me, queryFn: getMe }).catch((error: unknown) => error);
    useDevState.setState({ pinLocked: true });
    await tap(screen, PIN);
    await screen.wait(400);
    while (late.waiting() > 0) await screen.run(() => late.answer());
    assert.ok(await screen.until(() => screen.sheet() !== undefined || toastNow() !== null));
    assert.deepEqual([screen.sheet()?.title, toastNow()?.message], ['PIN이 잠겨 있어요', undefined]);
    assert.equal((await other as { pinLocked?: boolean }).pinLocked, true, '기다리던 곳은 오류가 아니라 새 값을 받는다');
    assert.equal(client.getQueryState(userKeys.me)?.status, 'success');
    assert.ok(screen.has('도윤님'));
  });
}

test('누른 뒤에 떠난 약속과 회차로 갈 곳을 정한다. 이미 돌던 읽기의 옛 답은 버리고, 그것을 기다리던 곳은 오류 없이 새 답을 받는다', async () => {
  const [contract, list] = [await getContract(1042), await getInstallments(1042)];
  for (const [what, queryKey, old, wait, seen] of [
    ['약속', contractKeys.detail(1042), { ...contract, status: 'COMPLETED' }, 100, (data: unknown) => (data as typeof contract).status === contract.status],
    ['회차', contractKeys.installments(1042), { ...list, installments: [] }, 400, (data: unknown) => (data as typeof list).installments.length === list.installments.length],
  ] as const) {
    const client = newClient();
    onlyNotice({ type: 'REPAID', createdAt: '2027-02-28T11:05:42Z' });
    const screen = await openInbox(client);
    let answer: (value: unknown) => void = () => undefined;
    // 약속 상세처럼 같은 읽기를 기다리던 곳
    const other = client.fetchQuery<unknown>({ queryKey, queryFn: () => new Promise((resolve) => (answer = resolve)) }).catch((error: unknown) => error);
    await tap(screen, '시험 알림');
    await screen.wait(wait); // 회차는 약속(300ms) 다음에 읽는다
    await screen.run(() => answer(old));
    assert.deepEqual(await wentTo(screen), [{ how: 'push', to: { pathname: '/contract/[id]/received', params: { id: '1042' } } }], what);
    assert.ok(seen(await other), `${what}: 기다리던 곳도 새 답`);
    assert.ok(seen(client.getQueryData(queryKey)), `${what}: 옛 답이 캐시를 덮지 않는다`);
    await closeScreens();
  }
});

test('도우미의 물음 알림(ASSISTANT_QUESTION): 글 그대로 보이고, 누르면 다른 도우미 알림처럼 도우미', async () => {
  const screen = await openHarin();
  assert.ok(rows(screen).some((label) => /갚을 약속, 도우미, .*물어볼 게 생겼어요, 도우미에서 답해 주세요/.test(label)), rows(screen).join('\n'));
  await tap(screen, '물어볼 게 생겼어요');
  assert.deepEqual(await wentTo(screen), [{ how: 'push', to: { pathname: '/(tabs)/helper', params: { from: 'inbox' } } }]);
});

test('다른 휴대폰 로그인 알림: 알림창이 열리면 읽음, 「비밀번호 바꾸기」는 내 정보를 아래에 깔고 연다', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  onlyNotice({ tab: null, category: null, type: 'SESSION_REPLACED', contractId: null, link: { screen: '모르는 이름', params: {} }, read: false });
  const screen = await openInbox();
  await tap(screen, '시험 알림');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  const { title, body, primary, secondary, onClose } = buttons(screen);
  assert.deepEqual([title, body, primary.label, secondary.label], ['다른 휴대폰에서 로그인했어요', '내가 한 로그인이 아니면\n비밀번호를 바꿔 주세요.', '비밀번호 바꾸기', '닫기']);
  assert.ok(await screen.until(() => read.mock.callCount() === 1));
  await screen.run(() => onClose());
  assert.deepEqual([screen.sheet(), screen.navigations.length], [undefined, 0]);
  await tap(screen, '시험 알림');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  await screen.run(() => buttons(screen).primary.onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(tabs)/me/password', options: { withAnchor: true } }]);
});

test('읽음을 보내는 사이 다시 눌러도 한 번만 보낸다', async () => {
  const read = mock.fn((_id: number) => {});
  mocks.mockReadNotice = read;
  onlyNotice({ contractId: null, read: false });
  const screen = await openInbox();
  for (let i = 0; i < 2; i += 1) {
    await tap(screen, '시험 알림');
    await screen.wait(50);
  }
  assert.ok(await screen.until(() => read.mock.callCount() > 0));
  await screen.wait(400);
  assert.equal(read.mock.callCount(), 1);
});

test('들어온 돈: 더 나중에 받은 회차의 알림이 목록에 아직 없어도 옛 알림은 약속 상세', async () => {
  onlyNotice({ type: 'REPAID', contractId: 1042, createdAt: '2027-01-31T05:07:24Z' });
  const screen = await openInbox();
  await tap(screen, '시험 알림');
  assert.deepEqual((await wentTo(screen)).map(({ to }) => to), [{ pathname: '/contract/[id]', params: { id: '1042' } }]);
});

test('협상 종료 알림은 왜 끝났는지 보이는 협상 종료 화면', async () => {
  onlyNotice({ type: 'ENDED', category: 'TODO', contractId: 3104 });
  const screen = await openInbox();
  await tap(screen, '시험 알림');
  assert.deepEqual((await wentTo(screen)).map(({ to }) => to), [{ pathname: '/contract/[id]/negotiate', params: { id: '3104', from: 'inbox' } }]);
});

test('보내지 못한 갚기: 이유 알림창과 「약속 보기」', async () => {
  onlyNotice({ tab: 'BORROW', type: 'REPAY_FAILED', contractId: 1044, link: { screen: 'TRANSFER_RESULT', params: { transferId: 7999 } } });
  const past = original.mockPastTransfer(7214);
  assert.ok(past);
  mocks.mockPastTransfer = () => ({ ...past, transferId: 7999, contractId: 1044, installmentId: 4401, status: 'FAILED', failureCode: 'BANK_MAINTENANCE' });
  const screen = await openInbox();
  await tap(screen, '시험 알림');
  assert.ok(await screen.until(() => screen.sheet()?.title === '은행 점검 중이에요'));
  const primary = screen.sheet()?.primary as { label: string; onPress: () => void };
  assert.equal(primary.label, '약속 보기');
  await screen.run(() => primary.onPress());
  assert.deepEqual(screen.navigations.map(({ to }) => to), [{ pathname: '/contract/[id]', params: { id: '1044' } }]);
});

test('은행이 돌려보낸 갚기: 지금 갚을 수 있으면 「다시 갚기」는 갚기 화면, 「나중에 갚기」는 약속 상세, 덮개로 닫으면 알림함 그대로', async () => {
  onlyNotice({ tab: 'BORROW', type: 'REPAY_RETURNED', contractId: 1044, link: { screen: 'TRANSFER_RESULT', params: { transferId: 7999 } } });
  const past = original.mockPastTransfer(7214);
  assert.ok(past);
  mocks.mockPastTransfer = () => ({ ...past, transferId: 7999, contractId: 1044, installmentId: 4401, status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED' });
  let payable = true;
  turns.withMockRepays = (...args) => {
    const list = withMockRepays(...args) as InstallmentList;
    return { ...list, installments: list.installments.map((item) => (item.installmentId === 4401 ? { ...item, payable } : item)) };
  };
  type Sheet = { title: string; primary: { label: string; onPress: () => void }; secondary: { label: string; onPress: () => void }; onClose: () => void };
  const opened = async () => {
    const screen = await openInbox();
    await tap(screen, '시험 알림');
    assert.ok(await screen.until(() => screen.sheet() !== undefined));
    return { screen, shown: screen.sheet() as unknown as Sheet };
  };
  const labels = ({ primary, secondary }: Sheet) => [primary.label, secondary.label];
  const to = (screen: Screen) => screen.navigations.map(({ how, to: href }) => ({ how, to: href }));

  const repay = await opened();
  assert.deepEqual(labels(repay.shown), ['다시 갚기', '나중에 갚기']);
  await repay.screen.run(() => repay.shown.primary.onPress());
  assert.deepEqual(to(repay.screen), [{ how: 'push', to: { pathname: '/contract/[id]/repay', params: { id: '1044' } } }]);
  assert.equal(repay.screen.sheet(), undefined);
  await closeScreens();

  const later = await opened();
  await later.screen.run(() => later.shown.secondary.onPress());
  assert.deepEqual(to(later.screen), [{ how: 'push', to: { pathname: '/contract/[id]', params: { id: '1044' } } }]);
  await closeScreens();

  const closed = await opened();
  await closed.screen.run(() => closed.shown.onClose());
  assert.deepEqual([closed.screen.navigations.length, closed.screen.sheet()], [0, undefined]);
  await closeScreens();

  payable = false;
  const locked = await opened();
  assert.equal(locked.shown.title, repay.shown.title);
  assert.deepEqual(labels(locked.shown), ['약속 보기', '닫기'], '갚을 날 전이면 갚기로 보내지 않는다');
  await locked.screen.run(() => locked.shown.secondary.onPress());
  assert.deepEqual([locked.screen.navigations.length, locked.screen.sheet()], [0, undefined]);
});

test('여는 사이 화면을 떠났거나 계정이 바뀌면 열지 않는다', async () => {
  const read = mock.fn(original.mockReadNotice);
  mocks.mockReadNotice = read;
  const screen = await openInbox();
  await tap(screen, '2-1회차 7만원');
  await screen.run(() => setFocused(false));
  await screen.wait(800);
  assert.equal(screen.navigations.length, 0);
  await screen.run(() => setFocused(true));
  await tap(screen, '2-1회차 7만원');
  await screen.run(() => void session.clearTokens());
  await screen.wait(800);
  assert.equal(screen.navigations.length, 0);
  assert.equal(read.mock.callCount(), 0, '열리지 않았으면 읽음도 아니다');
});

test('a1: 처음 읽기 실패는 빈 틀과 알림창. 다시 불러오면 열리고, 「홈으로」는 홈', async () => {
  useDevState.setState({ inboxReadFail: true });
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await screen.until(() => screen.sheet()?.title === '알림을 불러오지 못했어요'));
  assert.ok(find(screen, '모두 읽음') === undefined);
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => (screen.sheet()?.primary as { busy: boolean }).busy === true));
  assert.ok(await screen.until(() => (screen.sheet()?.primary as { busy: boolean }).busy === false), '또 실패');
  await screen.run(() => (screen.sheet()?.secondary as { onPress: () => void }).onPress());
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: '/(tabs)/home' }]);
  useDevState.setState({ inboxReadFail: false });
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => rows(screen).length === 10));
  assert.equal(screen.sheet(), undefined);
});

test('당겨서 새로 읽기가 실패하면 목록은 그대로, 토스트 한 번', async () => {
  const screen = await openInbox();
  const shown = mock.method(useToastStore.getState(), 'show');
  useDevState.setState({ inboxReadFail: true });
  const control = () => (screen.parts('ScrollView')[0].refreshControl as { props: { refreshing: boolean; onRefresh: () => void } }).props;
  await screen.run(() => void control().onRefresh());
  assert.equal(control().refreshing, true);
  assert.ok(await screen.until(() => !control().refreshing));
  assert.equal(toastNow()?.message, '새로 불러오지 못했어요');
  assert.equal(rows(screen).length, 10);
  assert.ok(!screen.sheets().some((sheet) => sheet.visible));
  assert.equal(shown.mock.callCount(), 1);
});

test('저절로 읽다가 되풀이해 실패하면 한 번만 알리고, 다시 읽힌 뒤 또 실패하면 알린다. 직접 당기면 매번 알린다', async () => {
  let fail = false;
  // 끝까지 내려 두면 이어 읽기도 사이사이 실패한다. 그래도 한 번만 알린다
  mocks.mockInbox = (ask, flags) => original.mockInbox({ ...ask, size: 4 }, fail || ask.cursor ? { inboxReadFail: true } : flags);
  const client = newClient();
  const screen = await openInbox(client);
  await reachEnd(screen);
  assert.ok(await screen.until(() => find(screen, '다음 알림 다시 불러오기') !== undefined));
  const shown = mock.method(useToastStore.getState(), 'show');
  /** 실시간 소식이나 다시 이어짐처럼 저절로 읽기 */
  const readAgain = async () => {
    await screen.run(() => void client.invalidateQueries({ queryKey: noticeKeys.inbox }));
    await screen.wait(1_000);
  };
  const pullAgain = async () => {
    await pull(screen);
    await screen.wait(1_000);
  };
  fail = true;
  await readAgain();
  assert.equal(shown.mock.callCount(), 1, '처음 실패');
  await readAgain();
  await readAgain();
  assert.equal(shown.mock.callCount(), 1, '되풀이 실패는 조용히');
  assert.equal(rows(screen).length, 4);
  await pullAgain();
  assert.equal(shown.mock.callCount(), 2, '직접 당김');
  await pullAgain();
  assert.equal(shown.mock.callCount(), 3, '또 당김');
  await readAgain();
  assert.equal(shown.mock.callCount(), 3, '당긴 뒤에도 저절로 읽기는 조용히');
  fail = false;
  await readAgain();
  fail = true;
  await readAgain();
  assert.equal(shown.mock.callCount(), 4, '다시 읽힌 뒤의 실패');
});

test('돌아오면 칩은 그대로 두고 다시 읽는다. 알림창은 남지 않는다', async () => {
  const screen = await openInbox();
  await tap(screen, '상환');
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await tap(screen, '3일 남았어요');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  await screen.run(() => setFocused(false));
  const added: InboxPage = { groups: [{ date: '2027-03-01', items: [{ notificationId: 1, tab: 'BORROW', category: 'REPAYMENT', type: 'DUE_ALERT', title: '새로 온 알림', body: '', contractId: 1044, link: null, read: false, createdAt: '2027-03-01T00:00:00Z' }] }], nextCursor: null };
  mocks.mockInbox = () => added;
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => rows(screen).length === 1));
  assert.equal(screen.sheet(), undefined);
  assert.equal(find(screen, '상환')?.['aria-checked'], true);
  assert.ok(screen.has('오늘 3월 1일(월)'));
});

test('읽어 둔 목록이 있으면 먼저 보이고 새로 읽는다. 새로 읽지 못하면 그대로 두고 한 번 알린다', async () => {
  const client = newClient();
  await openInbox(client);
  await closeScreensKeeping(client);
  mocks.mockReadAll({ category: 'ALL' });
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, client);
  assert.deepEqual([rows(screen).length, unreadRows(screen)], [10, 2], '읽어 둔 목록');
  assert.ok(await screen.until(() => unreadRows(screen) === 0), '새로 읽은 목록');
  await closeScreensKeeping(client);
  useDevState.setState({ inboxReadFail: true });
  const offline = await openInbox(client);
  assert.ok(await offline.until(() => toastNow()?.message === '새로 불러오지 못했어요'));
  assert.equal(rows(offline).length, 10);
  assert.ok(!offline.sheets().some((sheet) => sheet.visible));
});

test('안 읽은 알림이 다음 페이지에만 있으면 서버 수로 말하고, 「모두 읽음」을 누를 수 있다', async () => {
  const past: Notice = { notificationId: 2, tab: 'LEND', category: 'REPAYMENT', type: 'DUE_ALERT', title: '읽은 알림', body: '', contractId: 1042, link: null, read: true, createdAt: '2027-02-28T00:00:00Z' };
  mocks.mockInbox = () => ({ groups: [{ date: '2027-02-28', items: [past] }], nextCursor: '2' });
  mocks.mockUnreadCount = () => ({ total: 1, byTab: { ...original.mockUnreadCount({ inboxEmpty: true }).byTab, LEND: { total: 1, todo: 0, repayment: 1, change: 0 } } });
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 1개') && screen.has('안 읽은 알림이\n있어요')));
  assert.equal(find(screen, '모두 읽음')?.disabled, false);
});

/** 화면만 닫고 캐시는 남긴다(나갔다 다시 들어옴) */
async function closeScreensKeeping(client: InstanceType<typeof query.QueryClient>): Promise<void> {
  const saved = client.getQueryCache().getAll().map((item) => [item.queryKey, item.state.data] as const);
  await closeScreens();
  for (const [key, data] of saved) if (data !== undefined) client.setQueryData(key, data);
}

const reachEnd = (screen: Screen) =>
  screen.run(() => {
    const list = screen.parts('ScrollView')[0] as { onLayout: (event: unknown) => void; onContentSizeChange: (width: number, height: number) => void; onScroll: (event: unknown) => void };
    list.onLayout({ nativeEvent: { layout: { height: 700 } } });
    list.onContentSizeChange(390, 1_500);
    list.onScroll({ nativeEvent: { contentOffset: { y: 700 } } });
  });

const pull = (screen: Screen) => screen.run(() => void (screen.parts('ScrollView')[0].refreshControl as { props: { onRefresh: () => void } }).props.onRefresh());

test('끝까지 내리면 다음 페이지를 잇고, 겹친 알림은 한 번만 보인다', async () => {
  const asked = mock.fn((ask: Parameters<typeof original.mockInbox>[0], flags?: Parameters<typeof original.mockInbox>[1]) => original.mockInbox({ ...ask, size: 4 }, flags));
  mocks.mockInbox = asked;
  const screen = await openInbox();
  assert.equal(rows(screen).length, 4);
  await screen.wait(400);
  assert.equal(asked.mock.callCount(), 1, '내리기 전에는 잇지 않는다');
  await reachEnd(screen);
  assert.ok(await screen.until(() => rows(screen).length === 10));
  assert.deepEqual(asked.mock.calls.map((call) => call.arguments[0].cursor), [undefined, '9401', '9202']);
  // 새 알림이 와서 페이지가 하나씩 밀린 서버
  mocks.mockInbox = (ask, flags) => original.mockInbox(ask.cursor ? { ...ask, cursor: '9104', size: 9 } : { ...ask, size: 4 }, flags);
  await pull(screen);
  await screen.wait(1_200);
  assert.equal(rows(screen).length, 10);
  assert.equal(new Set(rows(screen)).size, 10);
});

test('이어 읽기 실패: 목록은 그대로, 저절로 다시 보내지 않고 끝의 버튼으로만', async () => {
  let fail = true;
  const asked = mock.fn((ask: Parameters<typeof original.mockInbox>[0], flags?: Parameters<typeof original.mockInbox>[1]) => original.mockInbox({ ...ask, size: 4 }, ask.cursor && fail ? { inboxReadFail: true } : flags));
  mocks.mockInbox = asked;
  const screen = await openInbox();
  await reachEnd(screen);
  assert.ok(await screen.until(() => find(screen, '다음 알림 다시 불러오기') !== undefined));
  assert.equal(rows(screen).length, 4);
  assert.equal(toastNow(), null);
  await screen.wait(700);
  assert.equal(asked.mock.callCount(), 2);
  await tap(screen, '다음 알림 다시 불러오기');
  await screen.wait(700);
  assert.equal(asked.mock.callCount(), 3, '또 실패');
  fail = false;
  await tap(screen, '다음 알림 다시 불러오기');
  assert.ok(await screen.until(() => rows(screen).length === 10));
  assert.equal(find(screen, '다음 알림 다시 불러오기'), undefined);
});

test('이어 읽기가 실패한 뒤 당겨서 새로 읽으면 다시 이어 읽는다', async () => {
  let fail = true;
  mocks.mockInbox = (ask, flags) => original.mockInbox({ ...ask, size: 4 }, ask.cursor && fail ? { inboxReadFail: true } : flags);
  const screen = await openInbox();
  await reachEnd(screen);
  assert.ok(await screen.until(() => find(screen, '다음 알림 다시 불러오기') !== undefined));
  fail = false;
  await pull(screen);
  assert.ok(await screen.until(() => rows(screen).length === 10, 8_000));
});

test('이어 읽는 중에 모두 읽어도 다음 페이지가 안 읽음으로 남지 않는다', async () => {
  const flags = { inboxBorrower: true };
  mocks.mockInbox = (ask) => original.mockInbox({ ...ask, size: 1 }, flags);
  const screen = await openHarin();
  assert.equal(rows(screen).length, 1);
  await reachEnd(screen);
  await tap(screen, '모두 읽음');
  assert.ok(await screen.until(() => toastNow()?.message === '알림을 모두 읽었어요'));
  assert.ok(await screen.until(() => rows(screen).length > 2, 8_000), '이어 읽기는 다시 이어진다');
  assert.equal(unreadRows(screen), 0);
});

test('알림이 하나도 없으면(b3) 칩 없이, 「모두 읽음」 흐리게', async () => {
  useDevState.setState({ inboxEmpty: true });
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 반가워요')));
  assert.ok(screen.has('아직 알림이 없어요') && find(screen, '전체') === undefined);
  assert.equal(find(screen, '모두 읽음')?.disabled, true);
  assert.ok(!screen.has('불러오지 못했어요'));
  assert.deepEqual(pose(screen), ['peek'], '수달은 말풍선 옆 하나');
});

test('켜 둔 채 자정이 지나면 오늘 알림이 지난 알림으로', async () => {
  const notices = real<{ inboxToday: (now?: number) => string }>('api/notice');
  const { inboxToday } = notices;
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2027-03-02T14:59:30Z') });
  notices.inboxToday = (now = Date.now()) => new Date(now + 9 * 3_600_000).toISOString().slice(0, 10);
  try {
    const screen = await openHarin();
    assert.ok(screen.has('오늘 3월 2일(화)'));
    await screen.run(() => mock.timers.tick(60_000));
    assert.ok(!screen.has('오늘 '));
    assert.ok(rows(screen).some((label) => label.includes('3월 2일 09시')));
  } finally {
    notices.inboxToday = inboxToday;
  }
});

test('머리줄 뒤로는 온 곳으로, 돌아갈 곳이 없으면 홈으로', async () => {
  const screen = await openInbox();
  await screen.run(() => (screen.parts('RoundBackButton')[0] as { onPress: () => void }).onPress());
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
  setCanGoBack(false);
  await screen.run(() => (screen.parts('RoundBackButton')[0] as { onPress: () => void }).onPress());
  assert.deepEqual(screen.navigations[1], { how: 'replace', to: '/(tabs)/home' });
});

test('설명이 null 이고 모르는 분류인 알림도 그리고, 읽어도 안 읽은 수가 깨지지 않는다', async () => {
  onlyNotice({ body: null, category: 'BENEFIT' as 'TODO', read: false });
  mocks.mockReadNotice = () => undefined;
  mocks.mockUnreadCount = () => ({ total: 2, byTab: { LEND: { total: 2, todo: 0, repayment: 0, change: 0 }, BORROW: { total: 0, todo: 0, repayment: 0, change: 0 } } });
  const screen = await openInbox();
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 2개')));
  lateAnswer('mockUnreadCount'); // 수를 다시 읽는 답이 아직 안 와서 앱이 줄인 수가 보인다
  await tap(screen, '시험 알림');
  assert.ok(await screen.until(() => screen.has('도윤님, 새 알림 1개')));
});

test('주소: 약속 화면이나 새 PIN 설정을 위에 연 동안은 그대로 두고, 다른 탭으로 옮기면 내려 처음부터 연다', async () => {
  setSegments('(tabs)', 'inbox');
  const screen = await openScreen({ path: '../app/(tabs)/inbox', name: 'default' }, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 10));
  await tap(screen, '상환');
  for (const over of [['contract', '[id]'], ['(auth)', 'reset-pin']]) {
    await screen.run(() => setSegments(...over));
    await screen.run(() => setSegments('(tabs)', 'inbox'));
    assert.equal(find(screen, '상환')?.['aria-checked'], true, over.join('/'));
  }
  await screen.run(() => setSegments('(tabs)', 'helper'));
  assert.equal(presses(screen).length, 0);
  await screen.run(() => setSegments('(tabs)', 'inbox'));
  assert.ok(await screen.until(() => rows(screen).length === 10));
  assert.equal(find(screen, '전체')?.['aria-checked'], true);
});

// ─── 홈 종 ──────────────────────────────────────────────

const HOME = { path: 'features/home/shared/parts/HomeHeader', name: 'HomeHeader' };

/** 종의 빨간 숫자(글자 크기를 묶은 글) */
const badge = (screen: Screen) => screen.parts('Text').find((part) => part.maxFontSizeMultiplier === 1)?.children;

test('홈 종: 안 읽은 수를 읽어 주고 누르면 알림함. 돌아오면 다시 읽는다', async () => {
  const screen = await openScreen(HOME, {}, newClient());
  assert.equal(presses(screen)[0].accessibilityLabel, '알림함', '아직 모름');
  assert.equal(badge(screen), undefined);
  assert.ok(await screen.until(() => presses(screen)[0].accessibilityLabel === '알림함, 안 읽은 알림 2개'));
  assert.equal(badge(screen), '2');
  const circle = screen.parts('View').find((part) => (part.children as { props?: { children?: unknown } } | undefined)?.props?.children === '2');
  assert.equal(circle?.['aria-hidden'], true, '수는 버튼 이름만 읽는다');
  await tap(screen, '알림함', 2);
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(tabs)/inbox' }]);
  mocks.mockReadAll({ category: 'ALL' });
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => presses(screen)[0].accessibilityLabel === '알림함'));
  assert.equal(badge(screen), undefined, '0개');
});

test('홈 종: 2개에서 하나를 읽고 돌아오면 숫자도 1로 줄어든다', async () => {
  const flags = { inboxBorrower: true };
  useDevState.setState(flags);
  const screen = await openScreen(HOME, {}, newClient());
  assert.ok(await screen.until(() => badge(screen) === '2'));
  await screen.run(() => setFocused(false));
  mocks.mockReadNotice(9306, flags);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => badge(screen) === '1'));
  assert.equal(presses(screen)[0].accessibilityLabel, '알림함, 안 읽은 알림 1개');
});

test('홈 종: 홈을 당겨서 새로 읽으면 안 읽은 수도 다시 읽는다', async () => {
  // F1f 와 같은 종, 같은 당기기(useHomeRefresh)를 쓴다
  const screen = await openScreen({ path: 'features/home/shared/F1eHomeEmpty', name: 'F1eHomeEmpty' }, { onRefresh: async () => true }, newClient());
  assert.ok(await screen.until(() => find(screen, '안 읽은 알림 2개') !== undefined));
  mocks.mockReadAll({ category: 'ALL' });
  await screen.run(() => void (screen.parts('ScrollView')[0].refreshControl as { props: { onRefresh: () => void } }).props.onRefresh());
  assert.ok(await screen.until(() => find(screen, '알림함') !== undefined && find(screen, '안 읽은 알림') === undefined));
});

test('홈 종: 수를 못 읽어도 눌린다', async () => {
  useDevState.setState({ inboxReadFail: true });
  const screen = await openScreen(HOME, {}, newClient());
  await screen.wait(500);
  assert.equal(presses(screen)[0].accessibilityLabel, '알림함');
  assert.equal(badge(screen), undefined);
  await tap(screen, '알림함');
  assert.equal(screen.navigations.length, 1);
});

test('하단 탭: 알림함을 보고 있어도 네 칸만, 강조 없이. 칸을 누르면 그 탭', async () => {
  const names = { home: '홈', helper: '도우미', calendar: '캘린더', me: '내 정보', inbox: '알림함' };
  const routes = Object.keys(names).map((name) => ({ key: `${name}-1`, name }));
  const picked: string[] = [];
  const props = {
    state: { index: 4, routes },
    descriptors: Object.fromEntries(routes.map(({ key, name }) => [key, { options: { title: names[name as keyof typeof names] } }])),
    emitter: { emit: () => ({ defaultPrevented: false }) },
    navigateToTab: (key: string) => picked.push(key),
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  const screen = await openScreen({ path: 'ui/TabBar', name: 'TabBar' }, props, newClient());
  assert.deepEqual(presses(screen).map((part) => [part.accessibilityLabel, part['aria-selected']]), [['홈', false], ['도우미', false], ['캘린더', false], ['내 정보', false]]);
  await tap(screen, '홈');
  assert.deepEqual(picked, ['home-1']);
});
