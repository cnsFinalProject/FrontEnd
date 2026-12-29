// F8d 사정 알림 받기 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(12번)
// 목업 약속 1061(박도윤 쪽, 같은 약속의 빌려준 사람 화면, 하린님의 처음 알림 3/5(금)). 상황은 fixtures/overdue.ts 를 바로 바꾼다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real, setFocused } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const session = real<typeof Session>('lib/session');
const overdueMock = real<{
  resetOverdueMock: () => void;
  setMockOverdueScenario: (value: string | null) => void;
  failNextOverdueList: () => void;
  mockOverdueNotes: (contractId: number) => { noteId: number; answer: string | null }[];
  mockAnswerOverdueNote: (noteId: number, answer: string) => unknown;
  mockListOverdueNotes: (contractId: number) => unknown;
  mockCreateOverdueNote: (contractId: number, myRole: string, list: unknown, body: { payDate: string; message: string }) => { noteId: number };
  overdueStoryList: (contractId: number, flags: Record<string, boolean>) => unknown;
}>('api/mock/fixtures/overdue');

/** 답하기 요청(API-TR-09)이 불린 횟수를 센다. 실제 함수(목업)를 그대로 부르고 세기만 한다 */
const repayApi = real<{
  answerOverdueNote: (noteId: number, answer: string) => Promise<unknown>;
  listOverdueNotes: (contractId: number) => Promise<unknown>;
  overdueKeys: { notes: (contractId: number) => readonly unknown[] };
}>('api/repay');
const { contractKeys } = real<{ contractKeys: { installments: (contractId: number) => readonly unknown[] } }>('api/contract');
const realAnswer = repayApi.answerOverdueNote;
const posts: { noteId: number; answer: string }[] = [];
repayApi.answerOverdueNote = (noteId, answer) => {
  posts.push({ noteId, answer });
  return realAnswer(noteId, answer);
};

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
  posts.length = 0;
});

async function open(scenario: string | null = null, client = newClient()) {
  overdueMock.setMockOverdueScenario(scenario);
  const screen = await openScreen(ROUTE, { contractId: 1061 }, client);
  return screen;
}

test('s1 하린님이 알렸어요: 보낸 말, 원래 → 알린 것(금액 그대로), 날짜만 남긴 거라는 안내', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => plate(screen, '하린님이 알렸어요')), 's1');
  assert.equal(bubbleTitle(screen), '3/5(금)에\n갚을 수 있대요');
  assert.ok(screen.has('하린님이 갚을 날을 알렸어요'));
  assert.ok(screen.has('3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.'));
  assert.ok(screen.has('2/28(일)'));
  assert.ok(screen.has(' 그대로'));
  assert.ok(screen.has('날짜만 남긴 거라 약속 조건과 연체는 그대로예요'));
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
  assert.deepEqual(posts, [{ noteId: 8101, answer: 'ACK' }], '답하기 요청은 한 번만');
  assert.ok(screen.has('하린님이 날짜를 고쳐도 옛 기록은 남아요'));
  assert.equal(overdueMock.mockOverdueNotes(1061)[0].answer, 'ACK');
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1061' } } });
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

/** 다음 답하기 요청을 서버가 INVALID_STATE 로 거절한다. before 는 거절하기 바로 전 서버에서 일어난 일 */
async function refused(run: () => Promise<void>, before: () => void = () => undefined) {
  const answer = overdueMock.mockAnswerOverdueNote;
  overdueMock.mockAnswerOverdueNote = () => {
    before();
    throw { code: 'INVALID_STATE', message: '지금은 답할 수 없는 알림이에요.', status: 409 };
  };
  try {
    await run();
  } finally {
    overdueMock.mockAnswerOverdueNote = answer;
  }
}
const REFUSED_TITLE = '지금은 답할 수 없어요';

test('INVALID_STATE 인데 내역에 답이 없으면 공통 알림창(서버 글). 「확인」이면 s1 그대로, 저절로 다시 보내지 않음', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await refused(async () => {
    await screen.press('알겠어요');
    assert.ok(await screen.until(() => sheetTitle(screen) === REFUSED_TITLE), '공통 알림창');
  });
  const sheet = screen.sheet() as SheetProps & { body: string };
  assert.equal(sheet.body, '지금은 답할 수 없는 알림이에요.');
  await screen.run(() => sheet.primary.onPress());
  assert.equal(sheetTitle(screen), undefined);
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  assert.equal(posts.length, 1);
});

test('INVALID_STATE 인데 내역도 못 읽으면 「답을 보내지 못했어요」(a2)가 아니라 공통 알림창', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await refused(
    async () => {
      await screen.press('알겠어요');
      assert.ok(await screen.until(() => sheetTitle(screen) !== undefined));
      assert.equal(sheetTitle(screen), REFUSED_TITLE);
    },
    () => overdueMock.failNextOverdueList(),
  );
});

for (const [saved, shown] of [
  ['ACK', (screen: Screen) => plate(screen, '알겠다고 했어요')],
  ['DECLINE', (screen: Screen) => screen.has('3/1에 「거절하기」로 답했어요')],
] as const) {
  test(`INVALID_STATE 이고 다른 기기에서 이미 ${saved} 로 답했으면 알림창 없이 ${saved === 'ACK' ? '완료(s2)' : 'b2'}`, async () => {
    const screen = await open();
    assert.ok(await screen.until(() => screen.canPress('알겠어요')));
    overdueMock.mockAnswerOverdueNote(8101, saved);
    // 목업 서버가 이미 답한 알림을 INVALID_STATE 로 거절한다
    await screen.press('알겠어요');
    assert.ok(await screen.until(() => shown(screen)));
    assert.equal(sheetTitle(screen), undefined);
    assert.equal(posts.length, 1);
  });
}

// 확인한 답이 고른 답과 다르면 화면은 내역으로 b2 를 그린다. 그 뒤 새로 읽기가 실패해도 확인한 답이 남아야 한다(PR #161 코드래빗)
for (const [name, failure] of [
  ['INVALID_STATE', { code: 'INVALID_STATE', message: '이미 답한 알림이에요.', status: 409 }],
  ['결과 모름', { code: 'NETWORK_ERROR', message: '', status: 0 }],
  ['결과 모름 뒤 「다시 보내기」', null],
] as const) {
  test(`${name}: 내역에서 다른 답을 확인한 뒤 마지막 새로 읽기가 실패해도 b2 이고 답 버튼이 없다`, async () => {
    const { mockAnswerOverdueNote: answer, mockListOverdueNotes: list } = overdueMock;
    const screen = await open(failure ? null : 'answerFail');
    assert.ok(await screen.until(() => screen.canPress('알겠어요')));
    let reads = 0;
    /** 다른 기기에서 거절로 답했고, 그 뒤 내역은 처음 한 번(답 확인)만 읽힌다 */
    const answeredElsewhere = () => {
      answer(8101, 'DECLINE');
      overdueMock.mockListOverdueNotes = (contractId) => {
        reads += 1;
        if (reads > 1) throw { code: 'NETWORK_ERROR', message: '', status: 0 };
        return list(contractId);
      };
    };
    try {
      if (failure) {
        overdueMock.mockAnswerOverdueNote = () => {
          answeredElsewhere();
          throw failure;
        };
        await screen.press('알겠어요');
      } else {
        await screen.press('알겠어요');
        assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
        await screen.wait(700);
        answeredElsewhere();
        await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
      }
      assert.ok(await screen.until(() => reads === 2), '답 확인 뒤 새로 읽기');
      await screen.wait(400);
      assert.ok(screen.has('3/1에 「거절하기」로 답했어요'), 'b2');
      assert.equal(screen.button('알겠어요'), undefined);
      assert.equal(sheetTitle(screen), undefined);
      assert.equal(posts.length, 1);
    } finally {
      overdueMock.mockAnswerOverdueNote = answer;
      overdueMock.mockListOverdueNotes = list;
    }
  });
}

/** 답을 받은 뒤의 내역 읽기는 모두 실패한다. 실패한 읽기를 센다 */
function failRereads(): { count: () => number; restore: () => void } {
  const list = overdueMock.mockListOverdueNotes;
  let count = 0;
  overdueMock.mockListOverdueNotes = () => {
    count += 1;
    throw { code: 'NETWORK_ERROR', message: '', status: 0 };
  };
  return { count: () => count, restore: () => void (overdueMock.mockListOverdueNotes = list) };
}

test('답 보내기는 됐는데 그 뒤 내역 읽기가 계속 실패해도, 나갔다가 다시 열면 b2 이고 답 버튼이 없다. 다른 알림은 그대로', async () => {
  const client = newClient();
  const screen = await open('resent', client);
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  const notes = () => (client.getQueryData(repayApi.overdueKeys.notes(1061)) as { items: { noteId: number; answer: string | null }[] }).items;
  const before = notes();
  const rereads = failRereads();
  try {
    await screen.press('알겠어요');
    assert.ok(await screen.until(() => plate(screen, '알겠다고 했어요')), 's2');
    assert.ok(await screen.until(() => rereads.count() === 1));
    await screen.wait(400);
    await screen.close();
    const again = await openScreen(ROUTE, { contractId: 1061 }, client);
    assert.ok(await again.until(() => rereads.count() === 2), '다시 열 때 읽기도 실패');
    await again.wait(400);
    assert.ok(again.has('3/1에 「알겠어요」로 답했어요'), 'b2');
    assert.equal(again.button('알겠어요'), undefined);
    assert.deepEqual(notes().map((note) => note.answer), [null, 'ACK']);
    assert.deepEqual(notes()[0], before[0], '지난 알림은 그대로');
    assert.equal(posts.length, 1);
  } finally {
    rereads.restore();
  }
});

test('답을 보내는 사이 로그인이 바뀌었으면 그 답을 캐시에 두지 않는다', async () => {
  const send = repayApi.answerOverdueNote;
  session.configureSessionStorage(session.createMemoryStorage());
  const client = newClient();
  const screen = await open(null, client);
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  const rereads = failRereads();
  let changed = false;
  repayApi.answerOverdueNote = async (noteId, answer) => {
    const note = await send(noteId, answer);
    const before = session.sessionGeneration();
    await session.clearTokens();
    changed = session.sessionGeneration() !== before;
    return note;
  };
  try {
    await screen.press('알겠어요');
    assert.ok(await screen.until(() => rereads.count() === 1));
    assert.equal(changed, true, '로그인이 바뀜');
    const cached = client.getQueryData(repayApi.overdueKeys.notes(1061)) as { items: { answer: string | null }[] };
    assert.deepEqual(cached.items.map((item) => item.answer), [null]);
  } finally {
    repayApi.answerOverdueNote = send;
    rereads.restore();
  }
});

test('답을 확인하는 사이 로그인이 바뀌었으면 읽은 내역을 캐시에 두지 않는다', async () => {
  const { mockAnswerOverdueNote: answer, mockListOverdueNotes: list } = overdueMock;
  const readList = repayApi.listOverdueNotes;
  session.configureSessionStorage(session.createMemoryStorage());
  const client = newClient();
  const screen = await open(null, client);
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  let changed = false;
  let rereads = 0;
  overdueMock.mockAnswerOverdueNote = () => {
    answer(8101, 'DECLINE');
    throw { code: 'INVALID_STATE', message: '이미 답한 알림이에요.', status: 409 };
  };
  // 답을 확인하는 읽기(화면이 직접 부르는 것)가 끝나기 전에 로그아웃한다. 그 뒤 새로 읽기는 실패한다
  repayApi.listOverdueNotes = async (contractId) => {
    const value = await readList(contractId);
    const before = session.sessionGeneration();
    await session.clearTokens();
    changed = session.sessionGeneration() !== before;
    overdueMock.mockListOverdueNotes = () => {
      rereads += 1;
      throw { code: 'NETWORK_ERROR', message: '', status: 0 };
    };
    return value;
  };
  try {
    await screen.press('알겠어요');
    assert.ok(await screen.until(() => rereads === 1));
    assert.equal(changed, true, '로그인이 바뀜');
    const cached = client.getQueryData(repayApi.overdueKeys.notes(1061)) as { items: { answer: string | null }[] };
    assert.deepEqual(cached.items.map((item) => item.answer), [null]);
  } finally {
    repayApi.listOverdueNotes = readList;
    overdueMock.mockAnswerOverdueNote = answer;
    overdueMock.mockListOverdueNotes = list;
  }
});

test('INVALID_STATE 이고 그 사이 회차를 받았으면 알림창 뒤가 b3(받았어요 띠, 답 버튼 흐리게)로 바뀐다', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('거절하기')));
  await screen.press('거절하기');
  await refused(
    async () => {
      await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
      assert.ok(await screen.until(() => sheetTitle(screen) === REFUSED_TITLE), '공통 알림창');
    },
    () => overdueMock.setMockOverdueScenario('paid'),
  );
  assert.ok(await screen.until(() => screen.has('이미 받은 회차라 답하지 않아도 돼요')), 'b3');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.equal(sheetTitle(screen), undefined);
  assert.equal((screen.button('알겠어요') as ButtonProps).faded, true);
});

test('b3 그 사이 받음: 받았어요 띠, 답 버튼 흐리게 + 이유, 비교 타일 없음', async () => {
  const screen = await open('paid');
  assert.ok(await screen.until(() => screen.has('2회차 10만원을 받았어요\n연체가 풀렸어요')));
  assert.equal((screen.button('알겠어요') as ButtonProps).faded, true);
  assert.equal((screen.button('거절하기') as ButtonProps).faded, true);
  assert.ok(screen.has('이미 받은 회차라 답하지 않아도 돼요'));
  assert.equal(screen.has('날짜만 남긴 거라 약속 조건과 연체는 그대로예요'), false);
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
  // 다시 보내기는 내역을 먼저 읽고(답 없음) 보낸다
  assert.ok(await screen.until(() => overdueMock.mockOverdueNotes(1061).some((one) => one.answer !== null)));
  const notes = overdueMock.mockOverdueNotes(1061);
  assert.equal(notes.find((one) => one.noteId === 8101)?.answer, 'ACK');
  assert.equal(notes.find((one) => one.noteId === fresh.noteId)?.answer, null, '새 알림에는 답하지 않음');
});

test('약속 카드 작은 알약은 「상환 중」 한 칸(D-day 없음)', async () => {
  const screen = await open('paid');
  assert.ok(await screen.until(() => screen.has('상환 중')));
  assert.equal(screen.has('D-'), false);
});

/** 하린님이 날짜를 고쳐 다시 알림(3/8) */
function resend(): number {
  const list = overdueMock.overdueStoryList(1049, { changePending: false, changeQuotaUsedUp: false, repayConfirming: false });
  return overdueMock.mockCreateOverdueNote(1049, 'BORROWER', list, { payDate: '2027-03-08', message: '3/8(월)에 2회차를 갚을게요.' }).noteId;
}

test('답을 보내는 동안에는 앱바 뒤로를 눌러도 떠나지 않고, 끝난 뒤에는 돌아간다', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  // 답은 목업 지연(300ms) 뒤에 온다
  await screen.press('알겠어요');
  assert.equal((screen.button('알겠어요') as { busy?: boolean }).busy, true, '보내는 중');
  await screen.back();
  await screen.back();
  assert.deepEqual(screen.navigations, [], '이동 0번');
  assert.ok(await screen.until(() => plate(screen, '알겠다고 했어요')), 's2');
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
});

test('a2-lost 답은 저장됐는데 결과 모름 + 내역이 계속 안 읽힘: 「다시 보내기」는 내역부터 읽고, 읽기 전에는 다시 보내지 않는다', async () => {
  const screen = await open('answerLost');
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await screen.press('알겠어요');
  // 확인 읽기(answerLost 가 끊음)에 이어 a2 뒤 저절로 새로 읽기도 끊긴다
  overdueMock.failNextOverdueList();
  assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
  assert.equal(posts.length, 1);
  await screen.wait(700);
  assert.equal(sheetTitle(screen), '답을 보내지 못했어요', '내역을 못 읽었으므로 a2 그대로');
  // 다시 눌렀는데 내역을 또 못 읽음(먼저 읽기, 끝난 뒤 새로 읽기): 보내지 않고 a2 그대로
  overdueMock.failNextOverdueList();
  overdueMock.failNextOverdueList();
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  await screen.wait(700);
  assert.equal(sheetTitle(screen), '답을 보내지 못했어요');
  assert.equal(posts.length, 1, '내역을 못 읽으면 보내지 않음');
  // 내역을 읽으면 같은 답이 있어 완료
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '알겠다고 했어요')), 's2');
  assert.equal(posts.length, 1);
  assert.equal(sheetTitle(screen), undefined);
});

test('결과 모름 뒤 다시 보낼 때 다른 답이 이미 있으면 보내지 않고 「그 사이 답함」(b2)', async () => {
  const screen = await open('answerFail');
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await screen.press('알겠어요');
  assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
  overdueMock.mockAnswerOverdueNote(8101, 'DECLINE');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === undefined), '알림창이 닫힘');
  assert.ok(await screen.until(() => screen.has('3/1에 「거절하기」로 답했어요')), 'b2');
  assert.equal(plate(screen, '알겠다고 했어요'), false);
  assert.equal(posts.length, 1);
});

for (const [label, saved, title] of [
  ['알겠어요', 'ACK', '알겠다고 했어요'],
  ['거절하기', 'DECLINE', '거절했어요'],
] as const) {
  test(`a2-lost 「${label}」: a2 가 뜬 뒤 새로 읽은 내역에 고른 답이 보이면 저절로 닫히고 완료`, async () => {
    const screen = await open('answerLost');
    assert.ok(await screen.until(() => screen.canPress(label)));
    await screen.press(label);
    if (saved === 'DECLINE') await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
    assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
    assert.ok(await screen.until(() => plate(screen, title)), '완료');
    assert.equal(sheetTitle(screen), undefined);
    assert.deepEqual(posts, [{ noteId: 8101, answer: saved }]);
  });
}

test('a2 가 떠 있는 동안 새로 읽은 내역에 다른 답이 보이면 창을 닫고 b2. 답이 없으면 a2 그대로', async () => {
  const client = newClient();
  const screen = await open('answerFail', client);
  assert.ok(await screen.until(() => screen.canPress('알겠어요')));
  await screen.press('알겠어요');
  assert.ok(await screen.until(() => sheetTitle(screen) === '답을 보내지 못했어요'), 'a2');
  await screen.wait(700);
  assert.equal(sheetTitle(screen), '답을 보내지 못했어요', '답이 아직 없으면 그대로');
  overdueMock.mockAnswerOverdueNote(8101, 'DECLINE');
  await screen.run(() => void client.invalidateQueries({ queryKey: repayApi.overdueKeys.notes(1061) }));
  assert.ok(await screen.until(() => sheetTitle(screen) === undefined), '창이 닫힘');
  assert.ok(screen.has('3/1에 「거절하기」로 답했어요'), 'b2');
  assert.equal(posts.length, 1);
});

/** 거절 확인창(a1)의 본문. 닫힌 뒤에도 읽는다 */
const declineSheetBody = (screen: Screen) => String((screen.sheets().find((part) => (part as SheetProps).title === '거절할까요?') as { body?: unknown } | undefined)?.body);

test('a1 이 떠 있는 동안 그 알림에 이미 답했거나 회차를 받으면 보내지 않고 창을 닫는다(본문 글은 남음)', async () => {
  const client = newClient();
  const answered = await open(null, client);
  assert.ok(await answered.until(() => answered.canPress('거절하기')));
  await answered.press('거절하기');
  assert.equal(sheetTitle(answered), '거절할까요?');
  overdueMock.mockAnswerOverdueNote(8101, 'ACK');
  await answered.run(() => void client.invalidateQueries({ queryKey: repayApi.overdueKeys.notes(1061) }));
  assert.ok(await answered.until(() => sheetTitle(answered) === undefined), '다른 기기에서 답함');
  assert.ok(answered.has('3/1에 「알겠어요」로 답했어요'), 'b2');
  assert.match(declineSheetBody(answered), /3\/5는 어려워요/);
  await closeScreens();
  overdueMock.resetOverdueMock();

  const next = newClient();
  const settled = await open(null, next);
  assert.ok(await settled.until(() => settled.canPress('거절하기')));
  await settled.press('거절하기');
  assert.equal(sheetTitle(settled), '거절할까요?');
  overdueMock.setMockOverdueScenario('paid');
  await settled.run(() => void next.invalidateQueries({ queryKey: contractKeys.installments(1061) }));
  assert.ok(await settled.until(() => sheetTitle(settled) === undefined), '그 사이 회차를 받음');
  assert.ok(settled.has('이미 받은 회차라 답하지 않아도 돼요'), 'b3');
  assert.deepEqual(posts, []);
});

test('a1 이 떠 있는 동안 새 알림이 오면 창이 닫히고 보내지 않음. 새 알림을 보고 다시 고르면 새 알림에 답함', async () => {
  const client = newClient();
  const screen = await open(null, client);
  assert.ok(await screen.until(() => screen.canPress('거절하기')));
  await screen.press('거절하기');
  assert.equal(sheetTitle(screen), '거절할까요?');
  const fresh = resend();
  await screen.run(() => void client.invalidateQueries({ queryKey: repayApi.overdueKeys.notes(1061) }));
  assert.ok(await screen.until(() => bubbleTitle(screen) === '3/8(월)에\n갚을 수 있대요'), '새 알림이 보임');
  assert.equal(sheetTitle(screen), undefined, '창이 닫힘');
  assert.match(declineSheetBody(screen), /3\/5는 어려워요/, '닫히는 동안 본문은 열 때 본 알림 그대로');
  assert.deepEqual(posts, []);
  await screen.press('거절하기');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => plate(screen, '거절했어요')), 's3');
  assert.deepEqual(posts, [{ noteId: fresh, answer: 'DECLINE' }]);
});

/** 회차(API-TR-03)와 날짜 알림(API-TR-10) 읽기를 센다. holdFirst 로 고른 쪽의 첫 읽기는 그때의 값을 받아 놓고 release 를 부를 때 돌려준다(느린 인터넷) */
function watchReads(client: ReturnType<typeof newClient>, holdFirst?: 'installments' | 'notes') {
  const sent = { installments: 0, notes: 0 };
  const got = { installments: 0, notes: 0 };
  let release = () => undefined as void;
  const slow = new Promise<void>((resolve) => (release = resolve));
  const keys = { installments: contractKeys.installments(1061), notes: repayApi.overdueKeys.notes(1061) };
  for (const name of ['installments', 'notes'] as const) {
    client.setQueryDefaults(keys[name], {
      persister: async (read, context) => {
        sent[name] += 1;
        const held = name === holdFirst && sent[name] === 1;
        const value = await read(context);
        got[name] += 1;
        if (held) await slow;
        return value;
      },
    });
  }
  return { sent, got, keys, release: () => release() };
}

for (const [name, label, change, changed] of [
  ['notes', '날짜 알림', () => void resend(), (screen: Screen) => bubbleTitle(screen) === '3/8(월)에\n갚을 수 있대요'],
  ['installments', '회차', () => overdueMock.setMockOverdueScenario('paid'), (screen: Screen) => screen.has('이미 받은 회차라 답하지 않아도 돼요')],
] as const) {
  for (const leave of ['다른 화면에 가려짐', '화면을 닫음'] as const) {
    test(`첫 ${label} 읽기가 끝나기 전에 떠났다가(${leave}) 그사이 값이 바뀐 뒤 돌아오면, 그 읽기를 기다리지 않고 새로 읽는다(PR #124 리뷰)`, async () => {
      const client = newClient();
      const reads = watchReads(client, name);
      let screen = await open(null, client);
      assert.ok(await screen.until(() => reads.got.installments === 1 && reads.got.notes === 1));
      if (leave === '화면을 닫음') await screen.close();
      else await screen.run(() => setFocused(false));
      change();
      assert.equal(client.getQueryData(reads.keys[name]), undefined, '아직 읽은 값이 없다');
      if (leave === '화면을 닫음') screen = await openScreen(ROUTE, { contractId: 1061 }, client);
      else await screen.run(() => setFocused(true));
      assert.ok(await screen.until(() => changed(screen)), '새 값이 보인다');
      // 버린 읽기의 옛 값이 뒤늦게 와도 덮지 않는다
      await screen.run(reads.release);
      await screen.wait(400);
      assert.ok(changed(screen), '옛 값으로 돌아가지 않는다');
      assert.equal(reads.sent[name], 2, '돌아와서 한 번만 새로 읽는다');
    });
  }
}

test('들어올 때 회차와 날짜 알림은 한 번씩만 읽는다: 읽은 값이 없을 때, 방금 읽은 값이 있을 때, 오래된 값이 있을 때', async () => {
  const client = newClient();
  const reads = watchReads(client);
  for (const age of [null, 0, 60_000]) {
    for (const queryKey of Object.values(reads.keys)) {
      if (age !== null) client.setQueryData(queryKey, client.getQueryData(queryKey), { updatedAt: Date.now() - age });
    }
    Object.assign(reads.sent, { installments: 0, notes: 0 });
    const screen = await openScreen(ROUTE, { contractId: 1061 }, client);
    assert.ok(await screen.until(() => screen.canPress('알겠어요')));
    await screen.wait(600);
    assert.deepEqual(reads.sent, { installments: 1, notes: 1 }, `값의 나이 ${age}`);
    await screen.close();
  }
});
