// F9d 끝난 약속 보기를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(13번)
// 목업 끝난 약속은 closedStory.ts 다섯 건(1301, 1303~1306). 오늘은 2027-03-31(CLOSED_TODAY).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ContractApi from '../../../api/contract.ts';
import type * as ClosedStory from '../../../api/mock/fixtures/closedStory.ts';
import type { ContractCard } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real, setCanGoBack, setFocused } from '../../connect/shared/testing/renderScreen.ts';
import { payYunaOff, resetYunaRepay } from './testing/doneScreen.ts';

const closedStory = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const { setClosedScenario } = closedStory;
const { contractKeys } = real<typeof ContractApi>('api/contract');
const originalCards = closedStory.closedStoryCards;
const originalPage = closedStory.closedStoryPage;
/** 목록 목업(API-CTR-01 CLOSED)을 바꿔 끼운다(테스트가 끝나면 되돌림) */
const patchCards = (make: (original: typeof originalCards) => typeof originalCards) => {
  (closedStory as { closedStoryCards: typeof originalCards }).closedStoryCards = make(originalCards);
};
const failWith = () => {
  throw Object.assign(new Error('fail'), { code: 'NETWORK_ERROR', status: 0 });
};

const ROUTE = { path: 'features/done/shared/F9dClosedList', name: 'F9dClosedList' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Header = { index?: number; total?: number; title: string };
type PressableProps = { accessibilityLabel?: string; onPress: () => void };
const headers = (screen: Screen) => screen.parts('StepCard').map((part) => part.header as Header);
const pressables = (screen: Screen) => screen.parts('Pressable') as PressableProps[];
const rows = (screen: Screen) => pressables(screen).filter((part) => part.accessibilityLabel?.includes(' 끝남'));
const tap = (screen: Screen, label: string) =>
  screen.run(() => {
    const found = pressables(screen).find((part) => part.accessibilityLabel === label);
    assert.ok(found, label);
    found.onPress();
  });
const tapStarts = (screen: Screen, start: string) => screen.run(() => pressables(screen).find((part) => part.accessibilityLabel?.startsWith(start))!.onPress());
const searchInput = (screen: Screen) => screen.parts('TextInput').find((part) => part.accessibilityLabel === '상대 아이디로 찾기') as { value: string; onChangeText: (value: string) => void } | undefined;
const typeSearch = (screen: Screen, text: string) => screen.run(() => searchInput(screen)!.onChangeText(text));
const typeDate = (screen: Screen, label: string, text: string) =>
  screen.run(() => (screen.parts('TextInput').find((part) => part.accessibilityLabel === label) as { onChangeText: (value: string) => void }).onChangeText(text));
const applyButton = (screen: Screen) => screen.button('이 기간으로 보기') as { faded?: boolean; onPress: () => void } | undefined;

/** 목업 답(mockCall)을 늦췄으면 되돌린다 */
let restoreMock: () => void = () => undefined;

test.afterEach(async () => {
  await closeScreens();
  restoreMock();
  restoreMock = () => undefined;
  setClosedScenario('normal');
  resetYunaRepay();
  (closedStory as { closedStoryCards: typeof originalCards }).closedStoryCards = originalCards;
  (closedStory as { closedStoryPage: typeof originalPage }).closedStoryPage = originalPage;
});

const loadingMark = (screen: Screen) => screen.parts('View').some((part) => part.accessibilityLabel === '끝난 약속을 불러오는 중');
const retryTile = (screen: Screen) => screen.has('끝난 약속을 불러오지 못했어요');

test('s1 목록: 말풍선 건수, 해마다 묶은 줄 최신부터, 줄을 누르면 끝난 약속 상세', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  const bubble = screen.parts('BubbleHeader')[0] as { lead: { text: string }; title: string; otter: string };
  assert.equal(bubble.lead.text, '도윤님, 끝난 약속 5건');
  assert.equal(bubble.title, '약속한 두 사람만\n볼 수 있어요');
  assert.equal(bubble.otter, 'glassesRead');
  assert.deepEqual(headers(screen), [{ index: 1, total: 2, title: '끝난 약속 목록' }]);
  assert.ok(screen.has('2027년') && screen.has('2026년'));
  assert.ok(screen.has('누르면 그 약속의 기록을 볼 수 있어요'));
  assert.ok(rows(screen)[0].accessibilityLabel?.startsWith('이하린, harin_lee, 완납, 2027.03.31 끝남'));
  await screen.run(() => rows(screen)[1].onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '1303' } } });
});

test('상태 칩: 완납만, 취소와 협상 종료만', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await tap(screen, '완납');
  assert.ok(await screen.until(() => rows(screen).length === 3));
  await tap(screen, '취소와 협상 종료');
  assert.ok(await screen.until(() => rows(screen).length === 2));
  // 말풍선 건수는 거르기 전 전체
  assert.equal((screen.parts('BubbleHeader')[0] as { lead: { text: string } }).lead.text, '도윤님, 끝난 약속 5건');
});

test('아이디로 찾기, b2 없으면 「다시 찾기」가 칸을 비우고 전체로', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await typeSearch(screen, 'harin_lee');
  await tap(screen, '찾기');
  assert.ok(await screen.until(() => rows(screen).length === 2));
  await typeSearch(screen, 'jiwoo_han');
  await tap(screen, '찾기');
  assert.ok(await screen.until(() => screen.has('이 아이디와 끝난 약속이 없어요')));
  assert.ok(screen.has('아이디를 다시 확인해 주세요'));
  await tap(screen, '다시 찾기');
  assert.ok(await screen.until(() => rows(screen).length === 5));
  assert.equal(searchInput(screen)?.value, '');
});

test('s2 기간 고르기: 칩 「3개월」은 2027.01.01 ~ 오늘, 「이 기간으로 보기」로 거른다(b1)', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  assert.equal(applyButton(screen), undefined);
  await tapStarts(screen, '기간 전체');
  assert.deepEqual(headers(screen)[1], { index: 2, total: 2, title: '기간 고르기' });
  assert.ok(screen.has('끝난 날 기준으로 걸러요'));
  await tap(screen, '3개월');
  const from = screen.parts('TextInput').find((part) => part.accessibilityLabel === '시작 날짜') as { value: string };
  assert.equal(from.value, '2027.01.01');
  await screen.run(() => applyButton(screen)!.onPress());
  assert.ok(await screen.until(() => rows(screen).length === 1));
  assert.equal(headers(screen).length, 1);
  assert.ok(pressables(screen).some((part) => part.accessibilityLabel === '기간 2027.01.01 ~ 2027.03.31, 기간 고르기'));
});

test('b4 시작이 끝보다 늦으면 빨간 글, 버튼 흐림, 「날짜를 고치면 볼 수 있어요」', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await tapStarts(screen, '기간 전체');
  await typeDate(screen, '시작 날짜', '20270315');
  await typeDate(screen, '끝 날짜', '20270201');
  assert.ok(screen.has('시작 날짜가 끝 날짜보다 늦어요'));
  assert.ok(screen.has('날짜를 고치면 볼 수 있어요'));
  assert.equal(applyButton(screen)?.faded, true);
  // 흐린 버튼을 눌러도 거르지 않는다
  await screen.run(() => applyButton(screen)!.onPress());
  assert.ok(applyButton(screen));
  await typeDate(screen, '끝 날짜', '20270331');
  assert.equal(screen.has('시작 날짜가 끝 날짜보다 늦어요'), false);
  assert.equal(applyButton(screen)?.faded, false);
});

test('b6 그 기간에 없으면 「기간 다시 고르기」가 판 2를 연다', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await tapStarts(screen, '기간 전체');
  await typeDate(screen, '시작 날짜', '20270201');
  await typeDate(screen, '끝 날짜', '20270228');
  await screen.run(() => applyButton(screen)!.onPress());
  assert.ok(await screen.until(() => screen.has('이 기간에 끝난 약속이 없어요')));
  assert.ok(screen.has('기간을 넓혀 보세요'));
  await tap(screen, '기간 다시 고르기');
  assert.equal(headers(screen)[1]?.title, '기간 고르기');
  assert.equal((screen.parts('TextInput').find((part) => part.accessibilityLabel === '시작 날짜') as { value: string }).value, '2027.02.01');
});

test('b3 끝난 약속이 하나도 없으면 찾기, 기간, 칩을 숨기고 n / N 없음', async () => {
  setClosedScenario('empty');
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => screen.has('아직 끝난 약속이 없어요')));
  assert.ok(screen.has('약속이 끝나면 여기에 모여요'));
  // 번호 원 「1」만 있고 「1 / 2」는 없다(2366:362)
  assert.deepEqual(headers(screen), [{ index: 1, title: '끝난 약속 목록' }]);
  assert.equal(searchInput(screen), undefined);
  assert.equal((screen.parts('BubbleHeader')[0] as { lead: { text: string }; otter: string }).lead.text, '도윤님, 끝난 약속 0건');
  assert.equal(screen.has('누르면 그 약속의 기록을 볼 수 있어요'), false);
});

test('a1 불러오지 못함: 「끝난 약속을 불러오지 못했어요」, 다시 불러오면 목록', async () => {
  setClosedScenario('loadFail');
  const screen = await openScreen(ROUTE, {}, newClient());
  type SheetProps = { title: string; primary: { label: string; onPress: () => void }; secondary?: { label: string } };
  assert.ok(await screen.until(() => (screen.sheet() as SheetProps | undefined)?.title === '끝난 약속을\n불러오지 못했어요'));
  // 아래 빈 틀에도 판 머리 「1 끝난 약속 목록 1 / 2」
  assert.deepEqual(headers(screen), [{ index: 1, total: 2, title: '끝난 약속 목록' }]);
  assert.equal((screen.sheet() as SheetProps).secondary?.label, '홈으로');
  setClosedScenario('normal');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => rows(screen).length === 5));
});

test('앱바 뒤로: 돌아갈 화면이 없으면 내 정보로', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), { how: 'back' });
  setCanGoBack(false);
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: '/(tabs)/me' });
});

test('거른 목록을 읽지 못하면 찾기, 기간, 칩은 그대로 두고 목록 자리에 「다시 불러오기」(화면 전체 a1 아님)', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  patchCards((original) => (query) => (query?.peerLoginId ? failWith() : original(query)));
  await typeSearch(screen, 'harin_lee');
  await tap(screen, '찾기');
  assert.ok(await screen.until(() => retryTile(screen)));
  assert.equal(screen.sheet(), undefined);
  assert.ok(searchInput(screen));
  assert.ok(pressables(screen).some((part) => part.accessibilityLabel === '완납'));
  assert.ok(pressables(screen).some((part) => part.accessibilityLabel?.startsWith('기간 ')));
  assert.equal(rows(screen).length, 0);
  patchCards((original) => original);
  await tap(screen, '다시 불러오기');
  assert.ok(await screen.until(() => rows(screen).length === 2 && !retryTile(screen)));
});

test('이미 보이는 목록의 다시 읽기가 실패해도 목록을 그대로 둔다', async () => {
  const client = newClient();
  const screen = await openScreen(ROUTE, {}, client);
  assert.ok(await screen.until(() => rows(screen).length === 5));
  patchCards(() => () => failWith());
  await screen.run(() => client.refetchQueries());
  await screen.wait(500);
  assert.equal(rows(screen).length, 5);
  assert.equal(retryTile(screen), false);
  assert.equal(screen.sheet(), undefined);
});

test('조건을 바꾸면 새 결과가 올 때까지 앞 목록을 흐리게 두고 도는 표시', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  assert.equal(loadingMark(screen), false);
  await tap(screen, '완납');
  assert.ok(await screen.until(() => loadingMark(screen)));
  assert.equal(rows(screen).length, 5);
  assert.ok(await screen.until(() => rows(screen).length === 3 && !loadingMark(screen)));
});

test('줄: 긴 이름은 한 줄 「…」, 긴 금액은 자르지 않고(FitText) 서버 금액이 없으면 타일이 없다', async () => {
  patchCards((original) => (query) => {
    const cards = original(query);
    return cards.map((card, index) =>
      index === 0 ? { ...card, peerName: '아주아주긴이름을가진사람', paidTotal: 1_234_567 } : index === 2 ? { ...card, amount: null } : card,
    );
  });
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  const name = screen.parts('Text').find((part) => part.children === '아주아주긴이름을가진사람') as { numberOfLines?: number } | undefined;
  assert.equal(name?.numberOfLines, 1);
  const amount = screen.parts('Text').find((part) => part.children === '1,234,567원') as { numberOfLines?: number; adjustsFontSizeToFit?: boolean } | undefined;
  assert.ok(amount);
  assert.equal(amount.numberOfLines, undefined);
  assert.equal(amount.adjustsFontSizeToFit, undefined);
  // 금액이 없는 줄(김서준 협상 종료)은 「안 맺음」 타일이 없다
  assert.equal(screen.has('안 맺음'), false);
  assert.equal(rows(screen)[2].accessibilityLabel?.includes('안 맺음'), false);
});

// ─── PR #83 리뷰: 방금 끝난 약속이 목록에 나오게 ─────────────

/** 목록 목업을 읽은 횟수를 센다(내용은 그대로) */
const countReads = () => {
  let reads = 0;
  patchCards((original) => (...args) => {
    reads += 1;
    return original(...args);
  });
  return () => reads;
};
const lead = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { lead: { text: string } }).lead.text;

test('스택에 남아 있던 목록: 다른 화면에서 완납한 뒤 다시 보이면 방금 끝난 약속이 나온다. 새 목록이 오기 전에는 보던 목록 그대로', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await screen.run(() => setFocused(false));
  payYunaOff();
  await screen.wait(600);
  assert.equal(rows(screen).length, 5, '안 보일 때는 읽지 않는다');
  await screen.run(() => setFocused(true));
  assert.equal(rows(screen).length, 5, '읽는 동안 보던 목록');
  assert.equal(loadingMark(screen), false);
  assert.ok(await screen.until(() => rows(screen).length === 6));
  assert.equal(lead(screen), '도윤님, 끝난 약속 6건');
});

test('목록을 닫았다 30초 안에 다시 열어도 방금 끝난 약속이 나온다', async () => {
  const client = newClient();
  const first = await openScreen(ROUTE, {}, client);
  assert.ok(await first.until(() => rows(first).length === 5));
  await first.close();
  payYunaOff();
  const again = await openScreen(ROUTE, {}, client);
  assert.equal(rows(again).length, 5, '캐시의 목록을 먼저 그린다');
  assert.ok(await again.until(() => rows(again).length === 6));
});

test('첫 약속을 막 완납했으면 「아직 끝난 약속이 없어요」에서 목록으로 바뀐다', async () => {
  patchCards(() => () => []);
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => screen.has('아직 끝난 약속이 없어요')));
  await screen.run(() => setFocused(false));
  patchCards((original) => original);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => rows(screen).length === 5));
  assert.equal(screen.has('아직 끝난 약속이 없어요'), false);
});

test('처음 열 때 같은 요청을 두 번 보내지 않고, 다시 보일 때 한 번만 읽는다', async () => {
  const reads = countReads();
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await screen.wait(600);
  assert.equal(reads(), 1);
  await screen.run(() => setFocused(false));
  await screen.wait(600);
  assert.equal(reads(), 1);
  await screen.run(() => setFocused(true));
  await screen.wait(600);
  assert.equal(reads(), 2);
});

test('다시 보여 새로 읽어도 고른 상태와 아이디는 그대로고 「찾기」에 도는 표시가 없다. 읽지 못하면 보던 목록을 둔다', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 5));
  await typeSearch(screen, 'harin_lee');
  await tap(screen, '찾기');
  assert.ok(await screen.until(() => rows(screen).length === 2 && !loadingMark(screen)));
  await tap(screen, '완납');
  await screen.wait(600);
  const before = rows(screen).map((row) => row.accessibilityLabel);
  const chosen = () => (pressables(screen).find((part) => part.accessibilityLabel === '완납') as { accessibilityState?: { selected?: boolean } }).accessibilityState?.selected;
  const searching = () => (pressables(screen).find((part) => part.accessibilityLabel === '찾기') as { accessibilityState?: { busy?: boolean } }).accessibilityState?.busy;
  await screen.run(() => setFocused(false));
  patchCards(() => () => failWith());
  await screen.run(() => setFocused(true));
  assert.equal(searching(), false);
  await screen.wait(600);
  assert.deepEqual(rows(screen).map((row) => row.accessibilityLabel), before);
  assert.equal(chosen(), true);
  assert.equal(searchInput(screen)?.value, 'harin_lee');
  assert.equal(retryTile(screen), false);
  assert.equal(screen.sheet(), undefined);
});

test('내 정보 F10a 「끝난 약속 보기 n건」: 탭에 남아 있다 다시 보이면 새 건수, 처음 열 때는 한 번만 읽는다', async () => {
  const reads = countReads();
  const screen = await openScreen({ path: 'features/me/F10aMe', name: 'F10aMe' }, {}, newClient());
  const count = () => (screen.parts('Text').find((part) => /^\d+건$/.test(String(part.children))) as { children: string } | undefined)?.children;
  assert.ok(await screen.until(() => count() === '5건'));
  await screen.wait(600);
  assert.equal(reads(), 1);
  await screen.run(() => setFocused(false));
  payYunaOff();
  await screen.run(() => setFocused(true));
  assert.equal(count(), '5건', '읽는 동안 앞 건수');
  assert.ok(await screen.until(() => count() === '6건'));
});

test('첫 목록을 받기 전에 앱바 뒤로를 눌러도 앞 화면으로, 돌아갈 화면이 없으면 내 정보로(홈 아님)', async () => {
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.equal(rows(screen).length, 0);
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
  setCanGoBack(false);
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: '/(tabs)/me' });
});

// ─── PR #83 코드래빗: 돌아오기 전에 시작한 옛 요청의 답으로 목록을 확정하지 않는다 ─────────────

const ME = { path: 'features/me/F10aMe', name: 'F10aMe' };
const closedCount = (screen: Screen) => (screen.parts('Text').find((part) => /^\d+건$/.test(String(part.children))) as { children: string } | undefined)?.children;

/** 첫 목록 답을 늦춘다. 서버가 완납 전에 만든 답이 이만큼 뒤에 오는 모습(값은 그때 것 그대로). 목록을 답한 수를 준다 */
const slowFirstList = (ms: number) => {
  let lists = 0;
  const mock = real<{ mockCall: (make: (flags: unknown) => unknown) => Promise<unknown> }>('api/mock');
  const original = mock.mockCall;
  mock.mockCall = async (make) => {
    const answer = await original(make);
    if (typeof answer !== 'object' || answer === null || !('totalCount' in answer)) return answer;
    lists += 1;
    if (lists === 1) await new Promise((resolve) => setTimeout(resolve, ms));
    return answer;
  };
  restoreMock = () => (mock.mockCall = original);
  return () => lists;
};

for (const [name, route, value, before, after] of [
  ['F9d 목록', ROUTE, (screen: Screen) => String(rows(screen).length), '0', '6'],
  ['F10a 건수', ME, (screen: Screen) => closedCount(screen), undefined, '6건'],
] as const) {
  test(`${name}: 첫 요청이 도는 중에 나갔다가 완납 뒤 돌아오면, 늦게 온 옛 답이 아니라 새로 읽은 값을 그린다`, async () => {
    const calls = slowFirstList(1_500);
    const screen = await openScreen(route, {}, newClient());
    await screen.wait(500);
    await screen.run(() => setFocused(false));
    payYunaOff();
    await screen.run(() => setFocused(true));
    assert.equal(value(screen), before);
    assert.equal(screen.sheet(), undefined, '취소한 읽기를 실패로 알리지 않는다');
    assert.ok(await screen.until(() => value(screen) === after));
    // 옛 답이 뒤늦게 와도 덮지 않는다
    await screen.wait(2_000);
    assert.equal(value(screen), after);
    assert.equal(calls(), 2);
  });
}

test('보던 목록을 새로 읽는 중에 나갔다가 완납 뒤 돌아와도 새 목록이고, 그동안 보던 목록은 그대로다', async () => {
  const client = newClient();
  const first = await openScreen(ROUTE, {}, client);
  assert.ok(await first.until(() => rows(first).length === 5));
  await first.close();
  slowFirstList(1_500);
  const screen = await openScreen(ROUTE, {}, client);
  await screen.wait(500);
  await screen.run(() => setFocused(false));
  payYunaOff();
  await screen.run(() => setFocused(true));
  assert.equal(rows(screen).length, 5);
  assert.ok(await screen.until(() => rows(screen).length === 6));
  await screen.wait(2_000);
  assert.equal(rows(screen).length, 6);
});

test('F10a 가 완납 전에 시작한 요청이 도는 중에 F9d 를 열어도 옛 목록으로 확정하지 않는다', async () => {
  slowFirstList(1_500);
  const client = newClient();
  const me = await openScreen(ME, {}, client);
  await me.wait(500);
  payYunaOff();
  // 내 정보가 뒤에 깔린 채 F9d 를 연다(같은 저장소, 앞 화면은 닫지 않음)
  const list = await openScreen(ROUTE, {}, client);
  assert.ok(await list.until(() => rows(list).length === 6));
  await list.wait(2_000);
  assert.equal(rows(list).length, 6);
});

// ─── 다음 쪽 이어 읽기(31번) ─────────────

/** 끝난 약속 여러 건(번호 2001부터 최신 순). 앞 10건은 2027년, 나머지는 2026년. 짝수 번호는 취소 */
const manyCards = (count: number): ContractCard[] => {
  const [card] = originalCards();
  return Array.from({ length: count }, (_, index) => ({
    ...card,
    contractId: 2001 + index,
    status: index % 2 ? 'CANCELLED' : 'COMPLETED',
    closedAt: new Date(Date.parse(index < 10 ? '2027-03-31T03:00:00Z' : '2026-12-20T03:00:00Z') - index * 86_400_000).toISOString(),
  }));
};
/** 목업 서버에 끝난 약속을 두고, 한 쪽을 물을 때마다 그 cursor 를 적는다(첫 쪽은 '첫 쪽'). fail 이 참이면 그 물음은 실패 */
const serve = (server: { cards: ContractCard[]; fail?: (cursor: string | undefined) => boolean }) => {
  const asked: string[] = [];
  patchCards(() => (ask) => server.cards.filter((card) => !ask?.closedType || (ask.closedType === 'PAID_OFF') === (card.status === 'COMPLETED')));
  (closedStory as { closedStoryPage: typeof originalPage }).closedStoryPage = (cards, ask) => {
    asked.push(ask?.cursor ?? '첫 쪽');
    if (server.fail?.(ask?.cursor)) failWith();
    return originalPage(cards, ask);
  };
  return asked;
};
type Scrolls = { onLayout: (event: unknown) => void; onContentSizeChange: (width: number, height: number) => void; onScroll: (event: unknown) => void };
const scrollTo = (screen: Screen, y: number, content = 2_000) =>
  screen.run(() => {
    const list = screen.parts('Page')[0] as Scrolls;
    list.onLayout({ nativeEvent: { layout: { height: 700 } } });
    list.onContentSizeChange(390, content);
    list.onScroll({ nativeEvent: { contentOffset: { y } } });
  });
const reachEnd = (screen: Screen) => scrollTo(screen, 1_300);
const retryMore = (screen: Screen) => pressables(screen).find((part) => part.accessibilityLabel === '다음 약속 다시 불러오기');
const readingMore = (screen: Screen) => screen.parts('ActivityIndicator').some((part) => part.accessibilityLabel === '다음 약속을 불러오는 중');
/** 그려진 해 묶음과 그 안의 줄 수 */
const years = (screen: Screen) => screen.parts('Text').map((part) => String(part.children)).filter((text) => /^\d{4}년$/.test(text));

test('25건: 첫 쪽 20건만 그리다 끝까지 내리면 25줄, 해 묶음은 둘 그대로, 말풍선은 늘 전체 건수', async () => {
  const asked = serve({ cards: manyCards(25) });
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await scrollTo(screen, 0);
  await screen.wait(600);
  assert.deepEqual(asked, ['첫 쪽'], '내리기 전에는 잇지 않는다');
  assert.equal(lead(screen), '도윤님, 끝난 약속 25건');
  await reachEnd(screen);
  assert.ok(await screen.until(() => readingMore(screen)));
  assert.equal(rows(screen).length, 20, '읽는 동안 보던 줄 그대로');
  assert.ok(await screen.until(() => rows(screen).length === 25));
  await screen.wait(600);
  assert.deepEqual(asked, ['첫 쪽', '2020'], '다음 쪽은 한 번만, 마지막 쪽 뒤로는 없음');
  assert.deepEqual(years(screen).sort(), ['2026년', '2027년']);
  assert.equal(readingMore(screen), false);
  assert.equal(lead(screen), '도윤님, 끝난 약속 25건');
  await screen.run(() => rows(screen)[24].onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '2025' } } });
});

test('20건 이하는 끝까지 내려도 더 읽지 않는다', async () => {
  const asked = serve({ cards: manyCards(20) });
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  await screen.wait(600);
  assert.deepEqual(asked, ['첫 쪽']);
  assert.equal(readingMore(screen), false);
  assert.equal(retryMore(screen), undefined);
});

test('다음 쪽만 읽지 못하면 목록은 그대로 두고 끝의 버튼으로만 다시 읽는다. 두 번 눌러도 한 번', async () => {
  const server = { cards: manyCards(25), fail: (cursor: string | undefined): boolean => cursor !== undefined };
  const asked = serve(server);
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  assert.ok(await screen.until(() => retryMore(screen) !== undefined));
  await screen.wait(600);
  assert.deepEqual(asked, ['첫 쪽', '2020'], '저절로 다시 보내지 않는다');
  assert.equal(rows(screen).length, 20);
  assert.equal(retryTile(screen), false);
  assert.equal(screen.sheet(), undefined);
  server.fail = () => false;
  const press = retryMore(screen)!.onPress;
  await screen.run(() => {
    press();
    press();
  });
  assert.ok(await screen.until(() => readingMore(screen)));
  assert.equal(retryMore(screen), undefined);
  assert.ok(await screen.until(() => rows(screen).length === 25));
  assert.deepEqual(asked, ['첫 쪽', '2020', '2020']);
  assert.equal(retryMore(screen), undefined);
});

test('조건을 바꾸면 첫 쪽부터 읽고, 늦게 온 앞 조건의 다음 쪽은 섞이지 않는다', async () => {
  const asked = serve({ cards: manyCards(50) });
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  await scrollTo(screen, 0);
  assert.ok(await screen.until(() => readingMore(screen)));
  await tap(screen, '완납');
  // 흐리게 보이는 동안 끝까지 내려도 이어 읽지 않는다
  await reachEnd(screen);
  assert.ok(loadingMark(screen));
  assert.equal(readingMore(screen), false);
  await scrollTo(screen, 0);
  assert.ok(await screen.until(() => !loadingMark(screen)));
  await screen.wait(600);
  assert.deepEqual(asked, ['첫 쪽', '2020', '첫 쪽']);
  assert.equal(rows(screen).length, 20);
  assert.ok(rows(screen).every((row) => row.accessibilityLabel?.includes('완납')));
  await reachEnd(screen);
  assert.ok(await screen.until(() => rows(screen).length === 25));
  assert.ok(rows(screen).every((row) => row.accessibilityLabel?.includes('완납')));
  assert.equal(lead(screen), '도윤님, 끝난 약속 50건');
});

test('기간을 고르는 동안에는 이어 읽지 않고, 읽던 다음 쪽도 멈춘다. 고르고 나면 다시 잇는다', async () => {
  const asked = serve({ cards: manyCards(25) });
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  assert.ok(await screen.until(() => readingMore(screen)));
  await tapStarts(screen, '기간 전체');
  await reachEnd(screen);
  await screen.wait(700);
  assert.equal(rows(screen).length, 20, '판 위의 줄이 늘지 않는다');
  assert.equal(readingMore(screen), false);
  assert.deepEqual(asked, ['첫 쪽', '2020']);
  await screen.run(() => applyButton(screen)!.onPress());
  assert.ok(await screen.until(() => rows(screen).length === 25));
  assert.deepEqual(asked, ['첫 쪽', '2020', '2020']);
});

test('읽는 사이 약속이 끝나 쪽이 밀려 겹친 줄은 한 번만 그린다', async () => {
  serve({ cards: manyCards(25) });
  const paged = closedStory.closedStoryPage;
  // 둘째 쪽이 한 줄 앞에서 시작하는 서버
  (closedStory as { closedStoryPage: typeof originalPage }).closedStoryPage = (cards, ask) => paged(cards, ask?.cursor ? { ...ask, cursor: '2019' } : ask);
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  assert.ok(await screen.until(() => rows(screen).length > 20));
  assert.equal(rows(screen).length, 25);
  assert.equal(new Set(rows(screen).map((row) => row.accessibilityLabel)).size, 25);
});

test('다시 보여 새로 읽어도 보던 쪽 수 그대로고, 방금 끝난 약속이 더해진다', async () => {
  const server = { cards: manyCards(45) };
  const asked = serve(server);
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  await scrollTo(screen, 1_300, 4_000);
  assert.ok(await screen.until(() => rows(screen).length === 40));
  await screen.run(() => setFocused(false));
  server.cards = [{ ...server.cards[0], contractId: 1999, peerName: '새로끝남' }, ...server.cards];
  await screen.run(() => setFocused(true));
  assert.equal(rows(screen).length, 40, '읽는 동안 보던 줄');
  assert.ok(await screen.until(() => lead(screen) === '도윤님, 끝난 약속 46건'));
  assert.equal(rows(screen).length, 40);
  assert.ok(rows(screen).some((row) => row.accessibilityLabel?.startsWith('새로끝남')));
  assert.deepEqual(asked, ['첫 쪽', '2020', '첫 쪽', '2019']);
});

test('다음 쪽을 읽는 중에 나갔다 돌아오면 새로 읽기를 끊지 않고, 그 뒤에 이어 읽는다', async () => {
  const server = { cards: manyCards(25) };
  serve(server);
  const screen = await openScreen(ROUTE, {}, newClient());
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  assert.ok(await screen.until(() => readingMore(screen)));
  await screen.run(() => setFocused(false));
  server.cards = [{ ...server.cards[0], contractId: 1999, peerName: '새로끝남' }, ...server.cards];
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => rows(screen).length === 26));
  assert.ok(rows(screen).some((row) => row.accessibilityLabel?.startsWith('새로끝남')));
  assert.equal(new Set(rows(screen).map((row) => row.accessibilityLabel)).size, 26);
});

test('실시간 소식처럼 모든 목록을 무효화하면(contractKeys.lists) 이어 읽은 목록도 쪽 수 그대로 새로 읽는다', async () => {
  const server = { cards: manyCards(25) };
  serve(server);
  const client = newClient();
  const screen = await openScreen(ROUTE, {}, client);
  assert.ok(await screen.until(() => rows(screen).length === 20));
  await reachEnd(screen);
  assert.ok(await screen.until(() => rows(screen).length === 25));
  server.cards = manyCards(26);
  await screen.run(() => void client.invalidateQueries({ queryKey: contractKeys.lists }));
  assert.ok(await screen.until(() => rows(screen).length === 26));
});

test('내 정보에서 열면 그 첫 쪽을 바로 그리고 한 번만 새로 읽는다. 이어 읽고 돌아와도 건수가 그대로고, 다시 열어도 깨지지 않는다', async () => {
  const server = { cards: manyCards(25) };
  const asked = serve(server);
  const client = newClient();
  const me = await openScreen(ME, {}, client);
  assert.ok(await me.until(() => closedCount(me) === '25건'));
  await tap(me, '끝난 약속 보기, 25건');
  assert.deepEqual(me.navigations.at(-1), { how: 'push', to: '/(tabs)/me/closed' });
  // 내 정보가 뒤에 깔린 채 F9d 를 연다
  const list = await openScreen(ROUTE, {}, client);
  assert.equal(rows(list).length, 20, '빈 틀 없이 바로');
  await list.wait(700);
  assert.deepEqual(asked, ['첫 쪽', '첫 쪽']);
  await reachEnd(list);
  assert.ok(await list.until(() => rows(list).length === 25));
  await list.close();
  await me.close();
  const again = await openScreen(ME, {}, client);
  assert.equal(closedCount(again), '25건');
  await again.wait(700);
  assert.equal(closedCount(again), '25건');
  await again.close();
  const reopened = await openScreen(ROUTE, {}, client);
  assert.equal(rows(reopened).length, 25);
  await reopened.wait(900);
  assert.equal(rows(reopened).length, 25);
  assert.equal(reopened.sheet(), undefined);
});

test('끝난 약속 화면(F9c)의 「끝난 약속 보기」로 열어도 읽어 둔 첫 쪽을 바로 그리고 한 번만 새로 읽는다', async () => {
  const asked = serve({ cards: manyCards(25) });
  const client = newClient();
  const me = await openScreen(ME, {}, client);
  assert.ok(await me.until(() => closedCount(me) === '25건'));
  await me.close();
  const done = await openScreen({ path: 'features/done/shared/DoneRoute', name: 'DoneRoute' }, { contractId: 1301, view: 'paid' }, client);
  assert.ok(await done.until(() => Boolean(done.button('끝난 약속 보기'))));
  await done.press('끝난 약속 보기');
  assert.deepEqual(done.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/me/closed', options: { withAnchor: true } });
  await done.close();
  const list = await openScreen(ROUTE, {}, client);
  assert.equal(rows(list).length, 20, '빈 틀 없이 바로');
  await list.wait(700);
  assert.deepEqual(asked, ['첫 쪽', '첫 쪽']);
});

test('읽어 둔 첫 쪽은 조건 없는 목록에만 쓴다. 조건을 골랐다 전체로 돌아와도 새로 읽은 목록이 그대로고, 로그아웃하면 남지 않는다', async () => {
  const server = { cards: manyCards(25) };
  serve(server);
  const client = newClient();
  const me = await openScreen(ME, {}, client);
  assert.ok(await me.until(() => closedCount(me) === '25건'));
  await me.close();
  server.cards = manyCards(26);
  const list = await openScreen(ROUTE, {}, client);
  assert.ok(await list.until(() => lead(list) === '도윤님, 끝난 약속 26건'));
  await tap(list, '완납');
  assert.equal(client.getQueryData(contractKeys.closedPagesOf({ closedType: 'PAID_OFF' })), undefined);
  assert.ok(await list.until(() => rows(list).length === 13));
  await tap(list, '전체');
  assert.equal(rows(list).length, 20);
  assert.equal(lead(list), '도윤님, 끝난 약속 26건');
  await list.close();
  client.clear();
  const next = await openScreen(ROUTE, {}, client);
  assert.equal(rows(next).length, 0);
});
