// 약속 상세(F5a, F5c)의 연체 타일을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(12번 고침)
// 1049(이하린 쪽)와 1061(박도윤 쪽)은 같은 약속이라 날짜 알림을 함께 쓴다(fixtures/overdue.ts). 처음부터 알림 하나(3/5(금), 답 없음)가 있다.
// 글 자체는 domain/overdue.test.ts 가 본다. 여기서는 화면이 그리는지, 언제 읽는지, 어디로 가는지를 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, openScreen, query, real, setFocused } from '../../connect/shared/testing/renderScreen.ts';

type Notes = { noteId: number; payDate: string; answer: string | null }[];
const overdueMock = real<{
  resetOverdueMock: () => void;
  setMockOverdueScenario: (value: string | null) => void;
  mockOverdueNotes: (contractId: number) => Notes;
  mockListOverdueNotes: (contractId: number) => unknown;
  mockAnswerOverdueNote: (noteId: number, answer: string) => unknown;
}>('api/mock/fixtures/overdue');

/** 내역 읽기(API-TR-10)가 불린 약속 번호. 실제 목업을 그대로 부르고 세기만 한다 */
const reads: number[] = [];
const { mockListOverdueNotes } = overdueMock;
const countReads = (run: (contractId: number) => unknown) => {
  overdueMock.mockListOverdueNotes = (contractId) => {
    reads.push(contractId);
    return run(contractId);
  };
};

const DETAIL = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const OVERDUE = { path: 'features/overdue/OverdueScreen', name: 'OverdueScreen' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Badge = { label: string; accessibilityLabel?: string; onPress: () => void };
type Labeled = { accessibilityLabel?: string; onPress: () => void };

/** 상태 타일의 배지. 읽기 도구가 읽는 글로 찾는다(차용증 줄에도 「보기 ›」가 있음) */
const badge = (screen: Screen, name: string) => (screen.parts('Badge') as Badge[]).find((part) => (part.accessibilityLabel ?? part.label) === name);
const plate = (screen: Screen, title: string) => screen.parts('StepCard').some((part) => (part.header as { title?: string } | undefined)?.title === title);
/** 상태 타일의 글(읽기 도구가 읽는 한 줄) */
const tile = (screen: Screen) => screen.parts('View').flatMap((part) => (part.accessible && typeof part.accessibilityLabel === 'string' ? [part.accessibilityLabel] : [])).find((label) => /알렸어요|알린 날|^연체, /.test(label));

const BORROWER = '어떻게 할까요? ›';
const LENDER = '하린님이 알린 날 보기';

test.beforeEach(() => countReads(mockListOverdueNotes));
test.afterEach(async () => {
  await closeScreens();
  overdueMock.resetOverdueMock();
  reads.length = 0;
});

test('F5a 받은 알림: 갚을 날 타일 → 「보기 ›」 → F8d. 재촉 버튼은 없다', async () => {
  const screen = await openScreen(DETAIL, { contractId: 1061 }, newClient());
  assert.ok(await screen.until(() => tile(screen) !== undefined));
  assert.equal(tile(screen), '하린님이 알렸어요, 3/5(금)에 갚겠다고 했어요');
  assert.deepEqual(screen.parts('Button').map((part) => part.label), ['일정 바꾸자고 하기']);
  assert.equal(badge(screen, LENDER)?.label, '보기 ›', '보이는 글은 그대로');
  await screen.run(() => {
    badge(screen, LENDER)?.onPress();
    badge(screen, LENDER)?.onPress();
  });
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/overdue', params: { id: '1061' } } }]);
});

test('F5a 알림이 없으면 타일도 없다', async () => {
  overdueMock.setMockOverdueScenario('empty');
  const screen = await openScreen(DETAIL, { contractId: 1061 }, newClient());
  assert.ok(await screen.until(() => reads.length === 1));
  await screen.wait(400);
  assert.ok(screen.button('일정 바꾸자고 하기'));
  assert.equal(tile(screen), undefined);
});

test('F5c 연체인데 알린 날이 없으면 「같이 방법을 찾아봐요」 → 「어떻게 할까요? ›」 → F8b', async () => {
  const screen = await openScreen(DETAIL, { contractId: 1052 }, newClient());
  assert.ok(await screen.until(() => badge(screen, BORROWER) !== undefined), '날짜 알림을 읽는 동안에도 보인다');
  assert.equal(tile(screen), '연체, 같이 방법을 찾아봐요');
  assert.ok(await screen.until(() => reads.length === 1));
  await screen.wait(50);
  assert.equal(tile(screen), '연체, 같이 방법을 찾아봐요');
  await screen.run(() => badge(screen, BORROWER)?.onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/overdue', params: { id: '1052' } } }]);
});

test('날짜 알림을 못 읽어도 약속 상세는 그대로이고, 빌린 사람은 F8b 로 갈 수 있다', async () => {
  countReads(() => {
    throw { code: 'UPSTREAM_UNAVAILABLE', message: '', status: 503 };
  });
  const lender = await openScreen(DETAIL, { contractId: 1061 }, newClient());
  assert.ok(await lender.until(() => reads.length === 1));
  await lender.wait(400);
  assert.ok(lender.button('일정 바꾸자고 하기'));
  assert.equal(lender.sheet(), undefined);
  assert.equal(tile(lender), undefined);
  await closeScreens();
  const borrower = await openScreen(DETAIL, { contractId: 1049 }, newClient());
  assert.ok(await borrower.until(() => reads.length === 2));
  await borrower.wait(400);
  assert.equal(borrower.sheet(), undefined);
  assert.equal(tile(borrower), '연체, 같이 방법을 찾아봐요');
  assert.ok(badge(borrower, BORROWER));
});

test('연체가 아닌 약속은 날짜 알림을 읽지 않는다(화면이 다시 보여도)', async () => {
  for (const contractId of [42, 1042]) {
    const screen = await openScreen(DETAIL, { contractId }, newClient());
    assert.ok(await screen.until(() => plate(screen, '약속 상세')));
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await screen.wait(400);
    assert.equal(tile(screen), undefined);
    await closeScreens();
  }
  assert.deepEqual(reads, []);
});

test('상대의 답은 신호가 없어도 화면이 다시 보일 때 바로 새로 읽는다', async () => {
  const screen = await openScreen(DETAIL, { contractId: 1049 }, newClient());
  assert.ok(await screen.until(() => tile(screen)?.startsWith('내가 알린 날') === true));
  assert.equal(tile(screen), '내가 알린 날, 3/5(금)에 갚겠다고 알렸어요, 도윤님은 아직 답하지 않았어요');
  assert.deepEqual(reads, [1049], '처음에는 한 번만 읽는다');
  await screen.run(() => setFocused(false));
  overdueMock.mockAnswerOverdueNote(8101, 'DECLINE');
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => tile(screen)?.endsWith('도윤님이 3/5는 어렵다고 했어요') === true));
  assert.deepEqual(reads, [1049, 1049]);
});

test('첫 알림 읽기가 끝나기 전에 떠났다가 상대가 답한 뒤 돌아오면, 그 읽기를 기다리지 않고 새로 읽는다(PR #124 리뷰)', async () => {
  const queryKey = ['contracts', 'overdueNotes', 1049];
  for (const leave of ['다른 화면에 가려짐', '화면을 닫음'] as const) {
    reads.length = 0;
    // 처음 보낸 읽기는 답하기 전 내역을 받아 놓고 늦게 돌려준다(느린 인터넷)
    let sendOld = () => undefined as void;
    const slow = new Promise<void>((resolve) => (sendOld = resolve));
    let sent = 0;
    const client = newClient();
    client.setQueryDefaults(queryKey, {
      persister: async (read, context) => {
        sent += 1;
        const first = sent === 1;
        const answer = await read(context);
        if (first) await slow;
        return answer;
      },
    });
    let screen = await openScreen(DETAIL, { contractId: 1049 }, client);
    assert.ok(await screen.until(() => reads.length === 1), leave);
    if (leave === '화면을 닫음') await screen.close();
    else await screen.run(() => setFocused(false));
    overdueMock.mockAnswerOverdueNote(8101, 'DECLINE');
    assert.equal(client.getQueryData(queryKey), undefined, '아직 읽은 값이 없다');
    if (leave === '화면을 닫음') screen = await openScreen(DETAIL, { contractId: 1049 }, client);
    else await screen.run(() => setFocused(true));
    const answered = '내가 알린 날, 3/5(금)에 갚겠다고 알렸어요, 도윤님이 3/5는 어렵다고 했어요';
    assert.ok(await screen.until(() => tile(screen) === answered), `${leave}: 새 답이 보인다`);
    // 버린 읽기의 옛 답이 뒤늦게 와도 덮지 않는다
    await screen.run(sendOld);
    await screen.wait(400);
    assert.equal(tile(screen), answered, leave);
    assert.deepEqual(reads, [1049, 1049], `${leave}: 돌아와서 한 번만 새로 읽는다`);
    await closeScreens();
    overdueMock.resetOverdueMock();
  }
});

test('들어올 때 날짜 알림은 늘 한 번만 읽는다: 회차만 남아 있을 때, 방금 읽은 알림이 있을 때, 오래된 알림이 있을 때', async () => {
  const client = newClient();
  const first = await openScreen(DETAIL, { contractId: 1049 }, client);
  assert.ok(await first.until(() => tile(first)?.startsWith('내가 알린 날') === true));
  await first.close();
  const queryKey = ['contracts', 'overdueNotes', 1049];
  const notes = client.getQueryData(queryKey);
  assert.ok(notes, '쿼리 키가 바뀌면 이 시험도 고친다');
  for (const age of [null, 0, 60_000]) {
    client.removeQueries({ queryKey });
    if (age !== null) client.setQueryData(queryKey, notes, { updatedAt: Date.now() - age });
    reads.length = 0;
    const again = await openScreen(DETAIL, { contractId: 1049 }, client);
    assert.ok(await again.until(() => reads.length > 0));
    await again.wait(600);
    assert.deepEqual(reads, [1049], `알림 나이 ${age}`);
    await again.close();
  }
});

test('같은 약속 두 쪽: 1049 가 F8b 에서 알리면 1061 상세에 보이고, 1061 이 F8d 에서 답하면 1049 상세에 보인다', async () => {
  // 빌린 사람이 알린다
  const notify = await openScreen(OVERDUE, { contractId: 1049 }, newClient());
  assert.ok(await notify.until(() => notify.canPress('방법 고르기')));
  await notify.press('방법 고르기');
  await notify.run(() => (notify.parts('Pressable').find((part) => (part as Labeled).accessibilityLabel?.startsWith('날짜만 알리기')) as Labeled).onPress());
  await notify.run(() => (notify.parts('DateSheet')[0] as { onPick: (date: string) => void }).onPick('2027-03-08'));
  await notify.press('3/8에 갚겠다고 알리기');
  await notify.run(() => (notify.sheet() as { primary: { onPress: () => void } }).primary.onPress());
  assert.ok(await notify.until(() => plate(notify, '알린 내용')));
  await closeScreens();

  // 빌려준 사람의 약속 상세에 보이고, 답하면 그 상세에도 내 답이 보인다(같은 저장소로 다시 엶)
  const lenderClient = newClient();
  const before = await openScreen(DETAIL, { contractId: 1061 }, lenderClient);
  assert.ok(await before.until(() => tile(before) !== undefined));
  assert.equal(tile(before), '하린님이 알렸어요, 3/8(월)에 갚겠다고 했어요');
  await before.close();
  const answer = await openScreen(OVERDUE, { contractId: 1061 }, lenderClient);
  assert.ok(await answer.until(() => answer.canPress('알겠어요')));
  await answer.press('알겠어요');
  assert.ok(await answer.until(() => plate(answer, '알겠다고 했어요')));
  await answer.close();
  const after = await openScreen(DETAIL, { contractId: 1061 }, lenderClient);
  assert.ok(await after.until(() => tile(after)?.endsWith('알겠다고 답했어요') === true));
  assert.equal(tile(after), '하린님이 알렸어요, 3/8(월)에 갚겠다고 했어요, 알겠다고 답했어요');
  await closeScreens();

  // 빌린 사람의 약속 상세에 그 답이 보인다
  const seen = await openScreen(DETAIL, { contractId: 1049 }, newClient());
  assert.ok(await seen.until(() => tile(seen)?.startsWith('내가 알린 날') === true));
  assert.equal(tile(seen), '내가 알린 날, 3/8(월)에 갚겠다고 알렸어요, 도윤님이 알겠다고 했어요');
});
