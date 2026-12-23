// F5f 상환 캘린더를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(14번)
// 목업 오늘은 2027-03-01. 피그마 달(2026년 12월)은 세 달 앞, 약속 없는 달(2027년 5월)은 두 달 뒤. 글과 규칙은 domain/calendar.test.ts 가 따로 본다.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { useCallback, useReducer } from 'react';

import type * as DevState from '../../../store/devState.ts';
import { kstDateOf } from '../../../domain/dates.ts';
import type { MeCalendar } from '../../../types/index.ts';
import type * as RoleColors from '../../../ui/roleColors.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const contractApi = real<{ listContracts: unknown }>('api/contract');
const { listContracts } = contractApi;

// 화면이 다시 보이면 useFocusEffect 가 한 번 더 돈다. 도우미는 처음 한 번만 돌므로, 감싼 훅이 새 refetch 를 넘겨 다시 돌게 한다(F1mTerms.test.ts 와 같은 방법)
type Read = { refetch: () => Promise<unknown> };
const repayApi = real<{ useCalendar: (month: string) => Read; appToday: (now?: number) => string }>('api/repay');
const { appToday } = repayApi;
const original = repayApi.useCalendar;
let refocus: () => void = () => undefined;
repayApi.useCalendar = function useReturning(month) {
  const [turn, bump] = useReducer((count: number) => count + 1, 0);
  refocus = bump;
  const { refetch, ...rest } = original(month);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- turn 이 바뀌면 새 함수
  const again = useCallback(() => refetch(), [refetch, turn]);
  return { ...rest, refetch: again };
};

const SCREEN = { path: 'features/calendar/shared/F5fCalendar', name: 'F5fCalendar' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const keyOf = (month: string) => ['contracts', 'calendar', month];

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Press = { accessibilityLabel?: string; onPress: () => void; disabled?: boolean; 'aria-selected'?: boolean };

const presses = (screen: Screen) => screen.parts('Pressable') as Press[];
const find = (screen: Screen, label: string) => presses(screen).find((part) => part.accessibilityLabel?.startsWith(label));
const tap = (screen: Screen, label: string) =>
  screen.run(() => {
    const part = find(screen, label);
    assert.ok(part, `누를 곳 「${label}」`);
    part.onPress();
  });
const selected = (screen: Screen) => presses(screen).filter((part) => part['aria-selected']).map((part) => part.accessibilityLabel);
const loading = (screen: Screen) => screen.parts('ActivityIndicator').length > 0;
/** 지금 달을 다 읽을 때까지 */
const ready = (screen: Screen, text: string) => screen.until(() => screen.has(text) && !loading(screen));

async function openDecember(client = newClient()) {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, client);
  for (let i = 0; i < 3; i += 1) await tap(screen, '이전 달');
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'), '12월');
  return screen;
}

/**
 * 시계를 손에 쥔다. 1분 시계(setInterval)와 Date 만 가짜라 목업 응답(setTimeout)은 그대로 온다. 오늘은 실제 앱처럼 한국 날짜.
 * mock.timers.tick 은 화면을 켜 둔 채 시간이 흐름, setTime 은 앱이 뒤에 있어 1분 시계가 멈춘 채 시간만 흐름
 */
function startClock(at: string) {
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse(at) });
  repayApi.appToday = (now = Date.now()) => kstDateOf(now);
}
const MINUTE = 60_000;

test.afterEach(async () => {
  await closeScreens();
  mock.timers.reset();
  query.focusManager.setFocused(undefined);
  useDevState.getState().reset();
  contractApi.listContracts = listContracts;
  repayApi.appToday = appToday;
});

test('열면 이번 달. 읽는 동안에도 날짜는 보이고, 읽으면 오늘 뒤 첫 약속 날을 고른다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(screen.has('2027년 3월'));
  assert.ok(screen.has('약속 날을\n불러오는 중이에요'));
  assert.ok(loading(screen));
  assert.ok(find(screen, '3월 31일 수요일'));
  assert.deepEqual(selected(screen), []);
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  assert.deepEqual(selected(screen), ['3월 5일 금요일, 받는 약속 있음']);
  assert.ok(find(screen, '3월 1일 월요일, 오늘, 약속 없음'), '오늘은 「오늘」로 읽힌다');
  assert.ok(screen.has('3월 5일(금)'));
  assert.ok(find(screen, '이하린, 2-2회차 3만원 받을 날'));
});

test('피그마 12월: s1 받을 날과 밀린 회차, s2 갚을 날(회차 이름 없음), e1 약속 없는 날', async () => {
  const screen = await openDecember();
  assert.deepEqual(selected(screen), ['12월 6일 일요일, 받는 약속 있음']);
  assert.ok(screen.has('12월 6일(일)'));
  assert.ok(screen.has('3회차 3만원 받을 날'));
  assert.ok(screen.has('11/18에 못 받은 2회차 3만원도'));
  assert.ok(screen.has('같이 받아요'));
  await tap(screen, '12월 17일');
  assert.ok(screen.has('12월 17일(목)'));
  assert.ok(find(screen, '정유나, 5만원 갚을 날'), '회차가 하나인 약속은 회차 이름을 뺀다');
  assert.ok(!screen.has('같이 받아요'));
  await tap(screen, '12월 10일');
  assert.ok(screen.has('12월 10일엔 약속이 없어요'));
  assert.ok(!screen.has('5만원 갚을 날'));
});

test('약속 없는 달(e2)은 고른 날이 없다. 달을 넘기면 누른 날은 비운다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  await tap(screen, '3월 9일');
  assert.ok(screen.has('3월 9일엔 약속이 없어요'));
  await tap(screen, '다음 달');
  await tap(screen, '다음 달');
  assert.ok(await ready(screen, '5월엔 약속 날이\n없어요'));
  assert.ok(screen.has('‹ 를 누르면\n지난달을 볼 수 있어요'));
  assert.deepEqual(selected(screen), []);
});

test('빨리 여러 번 넘기면 마지막 달만 보이고 앞 달 약속이 섞이지 않는다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  await tap(screen, '이전 달');
  // 2월을 읽는 동안: 3월 점과 약속이 남지 않는다
  assert.ok(screen.has('2027년 2월') && loading(screen));
  assert.ok(!screen.has('회차') && !presses(screen).some((part) => part.accessibilityLabel?.includes('약속 있음')));
  await screen.run(() => {
    for (let i = 0; i < 2; i += 1) find(screen, '이전 달')?.onPress();
  });
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  await screen.wait(500);
  assert.ok(screen.has('2026년 12월') && screen.has('12월 6일(일)'));
});

test('읽지 못하면 e3. 다시 불러오는 동안 버튼을 잠그고, 되면 달력으로', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  assert.ok(!screen.has('2027년 3월'));
  await tap(screen, '다시 불러오기');
  assert.ok(find(screen, '다시 불러오기')?.disabled, '다시 읽는 동안 잠금');
  assert.ok(await screen.until(() => find(screen, '다시 불러오기')?.disabled === false), '또 실패하면 다시 누를 수 있다');
  useDevState.setState({ networkError: false });
  await tap(screen, '다시 불러오기');
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
});

test('읽어 둔 달은 다시 읽기가 실패해도 그대로 보인다', async () => {
  const client = newClient();
  const screen = await openDecember(client);
  useDevState.setState({ networkError: true });
  await screen.run(() => refocus());
  assert.ok(await screen.until(() => client.getQueryState(keyOf('2026-12'))?.status === 'error'), '돌아오면 다시 읽는다');
  assert.ok(screen.has('3회차 3만원 받을 날') && !screen.has('달력을 불러오지 못했어요'));
});

test('탭으로 돌아오면 다시 읽어 바뀐 값을 보이고, 처음 열 때는 한 번만 읽는다', async () => {
  const client = newClient();
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, client);
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  assert.equal(client.getQueryState(keyOf('2027-03'))?.dataUpdateCount, 1);
  useDevState.setState({ emptyList: true });
  await screen.run(() => refocus());
  assert.ok(await ready(screen, '3월엔 약속 날이\n없어요'));
});

test('갚기, 일정 바꾸기 뒤 부르는 약속 전체 무효화에 캘린더도 걸린다', async () => {
  const client = newClient();
  const screen = await openDecember(client);
  assert.equal(client.getQueryState(keyOf('2027-03'))?.isInvalidated, false);
  await screen.run(() => client.invalidateQueries({ queryKey: ['contracts'] }));
  assert.equal(client.getQueryState(keyOf('2027-03'))?.isInvalidated, true);
  // 보고 있는 달은 바로 다시 읽는다
  assert.ok(await screen.until(() => client.getQueryState(keyOf('2026-12'))?.dataUpdateCount === 2));
});

test('약속 목록을 못 읽어도 캘린더는 보이고 회차 이름을 그대로 쓴다', async () => {
  contractApi.listContracts = () => Promise.reject(new Error('목록 실패'));
  const screen = await openDecember();
  await tap(screen, '12월 17일');
  assert.ok(find(screen, '정유나, 1회차 5만원 갚을 날'));
});

test('같은 날 여러 약속은 타일을 쌓고, 누르면 그 약속 상세로 한 번만 간다', async () => {
  const client = newClient();
  const screen = await openDecember(client);
  const item = { installmentId: 1, label: '1', amount: 10_000, status: 'SCHEDULED' as const };
  const data: MeCalendar = {
    receiveTotal: 10_000,
    repayTotal: 10_000,
    days: [{ date: '2026-12-06', items: [{ ...item, contractId: 1043, direction: 'RECEIVE', peerName: '최민재' }, { ...item, contractId: 1044, direction: 'REPAY', peerName: '정유나' }] }],
  };
  await screen.run(() => client.setQueryData(keyOf('2026-12'), data));
  assert.ok(await screen.until(() => screen.has('12월엔 약속 날이\n1번 있어요')), '약속이 아니라 날짜 수');
  assert.ok(find(screen, '최민재, 1회차 1만원 받을 날'));
  await screen.run(() => {
    find(screen, '정유나')?.onPress();
    find(screen, '정유나')?.onPress();
  });
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]', params: { id: '1044' } } }]);
});

test('다른 달을 못 읽은 채(e3) 나갔다 오면 이번 달로 다시 연다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  useDevState.setState({ networkError: true });
  await tap(screen, '다음 달');
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  // 4월을 다시 읽는 중에 나갔다 와도 이번 달에 「처리 중」이 따라오지 않는다
  await tap(screen, '다시 불러오기');
  await screen.run(() => refocus());
  assert.ok(await screen.until(() => screen.has('2027년 3월')));
  assert.ok(!screen.has('달력을 불러오지 못했어요'), '읽어 둔 이번 달은 실패해도 그대로');
  assert.ok(screen.has('3월 5일(금)'));
});

test('이번 달을 못 읽은 채 나갔다 오면 이번 달을 다시 읽는다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  useDevState.setState({ networkError: false });
  await screen.run(() => refocus());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
});

test('날을 누른 채 자정에 달이 바뀌면 새 달의 처음 고를 날로 간다', async () => {
  repayApi.appToday = () => '2027-03-31';
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  await tap(screen, '3월 9일');
  repayApi.appToday = () => '2027-04-01';
  await screen.run(() => refocus());
  assert.ok(await screen.until(() => screen.has('4월엔 약속 날이') && !loading(screen)));
  assert.ok(!screen.has('3월 9일'));
  assert.deepEqual(selected(screen), ['4월 17일 토요일, 받는 약속 있음']);
});

test('모르는 값이 섞여 와도 화면이 뜬다: 모르는 방향만 있는 날은 점이 없다', async () => {
  const client = newClient();
  const screen = await openDecember(client);
  const item = { contractId: 1043, installmentId: 1, amount: 10_000 };
  const data = { days: [{ date: '2026-12-06', items: [{ ...item, direction: 'GIFT', label: '1' }] }, { date: '2026-12-17', items: [{ ...item, direction: 'RECEIVE', status: 'HELD' }] }] };
  await screen.run(() => client.setQueryData(keyOf('2026-12'), data));
  assert.ok(await screen.until(() => screen.has('12월엔 약속 날이\n1번 있어요')));
  assert.ok(find(screen, '12월 6일 일요일, 약속 없음'));
  assert.ok(find(screen, '상대, 1만원 받을 날'));
});

test('켜 둔 채 자정이 지나면 오늘과 처음 고른 날이 따라간다. 서버는 다시 부르지 않는다', async () => {
  startClock('2026-12-17T23:59:30+09:00');
  const client = newClient();
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, client);
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  assert.deepEqual(selected(screen), ['12월 17일 목요일, 오늘, 갚는 약속 있음']);
  await screen.run(() => mock.timers.tick(MINUTE));
  assert.ok(find(screen, '12월 18일 금요일, 오늘'));
  assert.ok(!find(screen, '12월 17일 목요일, 오늘'));
  assert.deepEqual(selected(screen), ['12월 24일 목요일, 받는 약속 있음']);
  await screen.run(() => mock.timers.tick(5 * MINUTE));
  await screen.wait(400);
  assert.equal(client.getQueryState(keyOf('2026-12'))?.dataUpdateCount, 1);
});

test('켜 둔 채 23일에서 24일이 되어도 직접 누른 날은 그대로다', async () => {
  startClock('2026-12-23T23:59:30+09:00');
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  assert.ok(find(screen, '12월 23일 수요일, 오늘'));
  await tap(screen, '12월 10일');
  await screen.run(() => mock.timers.tick(MINUTE));
  assert.ok(find(screen, '12월 24일 목요일, 오늘'));
  assert.deepEqual(selected(screen), ['12월 10일 목요일, 약속 없음']);
});

test('켜 둔 채 12월에서 1월이 되면 새 달로. 직접 넘긴 달은 그대로다', async () => {
  startClock('2026-12-31T23:59:30+09:00');
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  await screen.run(() => mock.timers.tick(MINUTE));
  assert.ok(screen.has('2027년 1월'));
  assert.ok(await ready(screen, '1월엔 약속 날이'));
  assert.ok(find(screen, '1월 1일 금요일, 오늘'));
  await closeScreens();

  mock.timers.setTime(Date.parse('2026-12-31T23:59:30+09:00'));
  const moved = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  await tap(moved, '이전 달');
  assert.ok(await ready(moved, '11월엔 약속 날이'));
  await moved.run(() => mock.timers.tick(MINUTE));
  assert.ok(moved.has('2026년 11월'));
});

test('앱을 내려놓았다가 날이 바뀐 뒤 열면 1분 시계를 기다리지 않고 바로 따라간다', async () => {
  startClock('2026-12-23T12:00:00+09:00');
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  await screen.run(() => query.focusManager.setFocused(false));
  mock.timers.setTime(Date.parse('2026-12-24T09:00:00+09:00'));
  assert.ok(find(screen, '12월 23일 수요일, 오늘'));
  await screen.run(() => query.focusManager.setFocused(true));
  assert.ok(find(screen, '12월 24일 목요일, 오늘'));
});

test('다른 달을 못 읽으면(e3) 「이번 달로 돌아가기」로 이번 달과 처음 고른 날이 다시 보인다', async () => {
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '3월엔 약속 날이\n4번 있어요'));
  await tap(screen, '3월 9일');
  useDevState.setState({ networkError: true });
  await tap(screen, '다음 달');
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  await screen.press('이번 달로 돌아가기');
  assert.ok(screen.has('2027년 3월') && !screen.has('달력을 불러오지 못했어요'));
  assert.deepEqual(selected(screen), ['3월 5일 금요일, 받는 약속 있음']);
});

test('이번 달을 못 읽으면(e3) 「이번 달로 돌아가기」가 없다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  assert.equal(screen.button('이번 달로 돌아가기'), undefined);
});

test('다른 화면에 있는 동안 날이 바뀌면 캘린더로 돌아올 때 바로 따라간다', async () => {
  startClock('2026-12-23T12:00:00+09:00');
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  mock.timers.setTime(Date.parse('2026-12-24T09:00:00+09:00'));
  assert.ok(find(screen, '12월 23일 수요일, 오늘'));
  await screen.run(() => refocus());
  assert.ok(find(screen, '12월 24일 목요일, 오늘'));
});

test('넘겨 본 1월을 못 읽은 채 자정이 지나 1월이 이번 달이 되면, 나갔다 올 때 1월을 다시 읽는다', async () => {
  startClock('2026-12-31T23:59:30+09:00');
  const screen = await openScreen(SCREEN, { tabSpace: 0 }, newClient());
  assert.ok(await ready(screen, '12월엔 약속 날이\n3번 있어요'));
  useDevState.setState({ networkError: true });
  await tap(screen, '다음 달');
  assert.ok(await screen.until(() => screen.has('달력을 불러오지 못했어요')));
  assert.ok(screen.button('이번 달로 돌아가기'));
  await screen.run(() => mock.timers.tick(MINUTE));
  assert.equal(screen.button('이번 달로 돌아가기'), undefined, '이제 이번 달이라 버튼이 없다');
  useDevState.setState({ networkError: false });
  await screen.run(() => refocus());
  assert.ok(await ready(screen, '1월엔 약속 날이'));
  assert.ok(screen.has('2027년 1월'));
});

const { roleColors } = real<typeof RoleColors>('ui/roleColors');
/** 배경색을 직접 준 부품의 색들. 모양 파일 값은 시험에서 비어 있어 방향 색만 남는다 */
const colorsOf = (style: unknown) =>
  (Array.isArray(style) ? style : []).map((one: { backgroundColor?: unknown } | false) => one && one.backgroundColor).filter((color) => typeof color === 'string');

test('받을 날은 파랑 점과 타일, 갚을 날은 살구, 둘 다인 날은 받을 것 먼저 점 두 개', async () => {
  const client = newClient();
  const screen = await openDecember(client);
  const receive = { contractId: 1043, installmentId: 1, label: '1', direction: 'RECEIVE' as const, amount: 10_000, status: 'SCHEDULED' as const, peerName: '최민재' };
  const repay = { ...receive, contractId: 1044, installmentId: 2, direction: 'REPAY' as const, peerName: '정유나' };
  const data: MeCalendar = {
    receiveTotal: 0,
    repayTotal: 0,
    days: [
      // 같은 방향이 두 건이어도 점은 하나
      { date: '2026-12-06', items: [receive, { ...receive, installmentId: 3 }] },
      { date: '2026-12-17', items: [repay] },
      // 갚을 것이 먼저 와도 점은 받을 것 먼저
      { date: '2026-12-24', items: [repay, receive] },
    ],
  };
  await screen.run(() => client.setQueryData(keyOf('2026-12'), data));
  assert.ok(await screen.until(() => find(screen, '12월 24일 목요일, 받는 약속, 갚는 약속 있음') !== undefined));
  assert.ok(find(screen, '12월 6일 일요일, 받는 약속 있음'));
  assert.ok(find(screen, '12월 17일 목요일, 갚는 약속 있음'));
  const { lender, borrower } = roleColors;
  const dots = screen.parts('View').flatMap((part) => colorsOf(part.style));
  assert.deepEqual([...dots].sort(), [lender.dot, borrower.dot, lender.dot, borrower.dot].sort(), '6일 하나, 17일 하나, 24일 둘');
  const pair = screen.parts('View').map((part) => (Array.isArray(part.children) ? part.children : []).flatMap((dot: { props?: { style?: unknown } } | null) => colorsOf(dot?.props?.style)));
  assert.deepEqual(pair.filter((list) => list.length === 2), [[lender.dot, borrower.dot]], '받을 것 먼저 나란히');

  await tap(screen, '12월 24일');
  const face = (name: string) => colorsOf((find(screen, name) as unknown as { style: (state: { pressed: boolean }) => unknown }).style({ pressed: false }));
  assert.deepEqual(face('최민재'), [lender.tile[1]]);
  assert.deepEqual(face('정유나'), [borrower.tile[1]]);
  const line = (text: string) => (screen.parts('Text').find((part) => part.children === text)?.style as { color?: unknown }[]).at(-1)?.color;
  assert.equal(line('1회차 1만원 받을 날'), lender.text);
  assert.equal(line('1만원 갚을 날'), borrower.text, '정유나는 회차가 하나라 이름을 뺀다');
});
