// F6a, F6g 앱으로 갚기 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(10번)
// 목업 약속 1046(F6a, 오늘 3/5, 2-2회차 3만원), 1048(F6g b1 상환일 전), 1042(박도윤 쪽), 42(확인 중 스위치). 맞는 PIN 은 fixtures/pin.ts 의 MOCK_PIN(시험 값).
// 보내기와 결과 확인 순서는 domain/repayFlow.test.ts, 목업 갚기 처리는 fixtures/repayStory.test.ts 가 따로 본다.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type * as DevState from '../../../../store/devState.ts';
import { closeScreens, openScreen as openRealClock, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const repayMock = real<{
  resetRepayMock: () => void;
  setMockRepayScenario: (value: unknown) => void;
  mockTransfer: (flags: DevState.DevFlags, transferId: number) => { status: string };
}>('api/mock/fixtures/repayStory');
const { resetPinMock, MOCK_PIN } = real<{ resetPinMock: () => void; MOCK_PIN: string }>('api/mock/fixtures/pin');
const { clearRepayAttempts } = real<{ clearRepayAttempts: () => void }>('store/repayAttempts');
const { getSummary } = real<{ getSummary: () => Promise<{ contracts: { contractId: number; remaining: number }[] }> }>('api/repay');

const ROUTE = { path: 'features/repay/borrower/F6aRepay/F6aRepay', name: 'F6aRepay' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openRealClock>>;
type SheetProps = {
  title: string;
  body: unknown;
  tag?: string | null;
  otter?: string;
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
};
type PinPadProps = { input: { press: (digit: string) => void }; lockedText?: string };
type StepCardProps = { header?: { title: string; index?: number; total?: number } };

const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
const plate = (screen: Screen, title: string) => screen.parts('StepCard').some((part) => (part as StepCardProps).header?.title === title);
const pinPad = (screen: Screen) => screen.parts('PinPad')[0] as PinPadProps | undefined;

const pageTitle = (screen: Screen) => (screen.parts('Page')[0] as { title?: string } | undefined)?.title;
/** 화면이 <Stack.Screen options> 로 준 iOS 밀어서 뒤로 값들(s3 은 F1i 가 따로 준다) */
const swipeBack = (screen: Screen) => screen.parts('StackScreen').map((part) => (part as { options?: { gestureEnabled?: boolean } }).options?.gestureEnabled);

/** s2 에서 「3만원 보내기」를 누르고 PIN 을 누른다 */
async function sendWithPin(screen: Screen, pin = MOCK_PIN, send = '3만원 보내기') {
  assert.ok(await screen.until(() => screen.canPress(send)), 's2 보낼 돈 확인');
  assert.equal(pageTitle(screen), '갚을 약속 상세', 's2 앱바 제목(피그마 2308:42, 2308:1272)');
  assert.deepEqual(swipeBack(screen), [true], 's2 는 iOS 밀어서 뒤로가 켜져 있다(약속 상세로)');
  await screen.press(send);
  assert.ok(await screen.until(() => pinPad(screen) !== undefined), 's3 PIN');
  assert.ok(plate(screen, 'PIN 입력'), '갚기 모양 판 「PIN 입력」');
  for (const digit of pin) await screen.run(() => pinPad(screen)?.input.press(digit));
}

// ─── 가짜 시계: 목업 지연, 조회 간격, 은행 답 시간은 제품 값 그대로 두고 시계만 돌려 실제로 기다리지 않는다 ───

/** 한 번에 돌리는 시간. 사이사이 약속(promise)이 끝나게 두어 이어서 거는 타이머가 제때 걸린다 */
const TICK_MS = 10;
const settled = () => new Promise<void>((resolve) => setImmediate(resolve));

async function pass(ms: number): Promise<void> {
  await settled();
  for (let left = ms; left > 0; left -= TICK_MS) {
    mock.timers.tick(Math.min(TICK_MS, left));
    await settled();
  }
}

/** 화면 밖에서 부른 목업 답이 올 때까지 시계를 돌린다 */
async function answered<T>(call: Promise<T>): Promise<T> {
  let done = false;
  const mark = () => {
    done = true;
  };
  call.then(mark, mark);
  for (let passed = 0; passed < 5_000 && !done; passed += TICK_MS) await pass(TICK_MS);
  assert.ok(done, '목업 답이 오지 않는다');
  return call;
}

/** openScreen 과 같고, wait 와 until 이 가짜 시계를 돌린다 */
async function openScreen(...args: Parameters<typeof openRealClock>): Promise<Screen> {
  const screen = await openRealClock(...args);
  const wait = async (ms: number) => {
    const waited = screen.wait(ms);
    await pass(ms);
    await waited;
  };
  const until = async (done: () => boolean, ms = 5_000) => {
    for (let passed = 0; passed < ms && !done(); passed += 50) await wait(50);
    return done();
  };
  return { ...screen, wait, until };
}

test.beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });
});

test.afterEach(async () => {
  await closeScreens();
  mock.timers.reset();
  useDevState.getState().reset();
  repayMock.resetRepayMock();
  resetPinMock();
  clearRepayAttempts();
  query.onlineManager.setOnline(true);
});

test('정상: s2 → PIN → 보내는 중 → s4 다 갚았어요, 송금은 하나만, 「영수증 보기」는 그 회차 영수증 주소', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => pinPad(screen)?.lockedText === '보내는 동안 숫자판은 잠겨요'), '보내는 동안 숫자판이 잠긴다');
  assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000), 's4');
  assert.equal(pageTitle(screen), '갚을 약속 상세', 's4 앱바 제목(피그마 「갚을 약속 상세」)');
  assert.deepEqual(swipeBack(screen), [true], '나눈 약속의 s4 는 iOS 밀어서 뒤로가 그대로 켜져 있다(약속 상세로)');
  assert.ok(screen.has('T-20270305-0371'), '거래번호는 서버 송금 값');
  assert.ok(screen.has('2027.03.05 18:40'), '보낸 시각');
  assert.ok(await screen.until(() => plate(screen, '남은 돈')), '갚은 뒤 새로 읽은 회차로 남은 돈');
  assert.ok(screen.has('다음은 3회차'));
  // 송금은 7301 하나만 생겼다
  assert.equal(repayMock.mockTransfer(useDevState.getState(), 7301).status, 'COMPLETED');
  assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7302));
  await screen.press('영수증 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/receipt/[no]', params: { id: '1046', no: '2-2' } } });
});

test('「3만원 보내기」를 두 번 눌러도 PIN 화면 하나, PIN 을 더 눌러도 한 번만 보낸다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  assert.ok(await screen.until(() => screen.canPress('3만원 보내기')));
  const send = screen.button('3만원 보내기') as { onPress: () => void };
  await screen.run(() => {
    send.onPress();
    send.onPress();
  });
  assert.ok(await screen.until(() => pinPad(screen) !== undefined));
  for (const digit of `${MOCK_PIN}${MOCK_PIN}`) await screen.run(() => pinPad(screen)?.input.press(digit));
  assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000));
  assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7302), '두 번째 송금은 없다');
});

test('a1 PIN 틀림(갚기 모양): 머리 글 없이 걱정 수달, 글 대신 틀린 횟수 막대와 빨간 「틀린 횟수 1/5」(2308:872~878)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  const wrong = MOCK_PIN.replace(/^./, (digit) => String((Number(digit) + 1) % 10));
  await sendWithPin(screen, wrong);
  assert.ok(await screen.until(() => sheetTitle(screen) === 'PIN이 맞지 않아요'), 'a1');
  const sheet = screen.sheet() as SheetProps;
  assert.equal(sheet.tag, null, '머리 글 「예외」 없음');
  assert.equal(sheet.otter, 'peekSweat');
  assert.equal(typeof sheet.body, 'object', '본문은 막대와 빨간 횟수를 그리는 내용(parts/WrongTries)');
  assert.equal((sheet.body as { props: { used: number } }).props.used, 1, '틀린 횟수는 서버가 준 남은 횟수로 셈(5 - 4)');
  await screen.run(() => sheet.primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === undefined), '「다시 누르기」로 닫힘');
});

test('a3 잔액 부족: PIN 뒤 알림창, 「확인」 → s2(다시 읽은 뒤 버튼이 풀린다)', async () => {
  repayMock.setMockRepayScenario('a3');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '주계좌에 돈이 부족해요'));
  assert.equal((screen.sheet() as SheetProps).otter, 'peekSweat', '걱정 수달이 고개를 내민다(2308:1060)');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => screen.canPress('3만원 보내기')), 's2 로 돌아와 새 PIN 으로 다시 할 수 있다');
  assert.equal(sheetTitle(screen), undefined);
});

test('알림창을 닫고 회차를 다시 읽지 못하면 옛 s2 를 두지 않고 「불러오지 못했어요」, 다시 불러오면 s2', async () => {
  repayMock.setMockRepayScenario('a3');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '주계좌에 돈이 부족해요'));
  useDevState.setState({ networkError: true });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요'));
  assert.equal(screen.button('3만원 보내기'), undefined, '옛 회차로 보내는 버튼이 없다');
  useDevState.setState({ networkError: false });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => screen.canPress('3만원 보내기')));
});

test('a5 앞의 갚기 처리 중: 「확인」 → s1 약속 상세', async () => {
  repayMock.setMockRepayScenario('a5');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '앞의 갚기를 처리하고 있어요'));
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1046' } } });
});

test('a6 돈이 돌아옴: 「나중에 갚기」 → s1, 「다시 갚기」 → s2', async () => {
  repayMock.setMockRepayScenario('a6');
  const later = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(later);
  assert.ok(await later.until(() => sheetTitle(later) === '3만원을 돌려드렸어요', 8_000));
  await later.run(() => (later.sheet() as SheetProps).secondary?.onPress());
  assert.deepEqual(later.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1046' } } });
  await closeScreens();

  repayMock.resetRepayMock();
  resetPinMock();
  repayMock.setMockRepayScenario('a6');
  const again = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(again);
  assert.ok(await again.until(() => sheetTitle(again) === '3만원을 돌려드렸어요', 8_000));
  await again.run(() => (again.sheet() as SheetProps).primary.onPress());
  assert.ok(await again.until(() => again.canPress('3만원 보내기')));
});

test('공통 알림창: 피그마에 없는 막힘은 「지금은 갚을 수 없어요」와 서버 문장', async () => {
  repayMock.setMockRepayScenario('common');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '지금은 갚을 수 없어요'));
  assert.match(String((screen.sheet() as SheetProps).body), /오늘 보낼 수 있는 돈/);
});

test('이미 갚은 회차도 공통 알림창, 「확인」은 회차를 새로 읽어 다음 단계를 고른다', async () => {
  repayMock.setMockRepayScenario('paid');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '지금은 갚을 수 없어요'));
  assert.match(String((screen.sheet() as SheetProps).body), /이미 갚은 회차/);
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  // 목업은 회차를 그대로 두어 s2 로 돌아온다. 실제 서버에서 갚은 회차면 갚을 회차가 없어 약속 상세로 간다(「갚을 수 있는 회차가 없으면」 시험)
  assert.ok(await screen.until(() => screen.canPress('3만원 보내기')));
});

test('5초가 지나도 결과가 없으면 a7 화면(다시 보내기 버튼 없음), 「약속 상세로」는 회차를 새로 읽게 하고 간다', async () => {
  repayMock.setMockRepayScenario('held');
  const client = newClient();
  const screen = await openScreen(ROUTE, { contractId: 1046 }, client);
  await sendWithPin(screen);
  assert.ok(await screen.until(() => plate(screen, '진행 상황'), 8_000), 'a7');
  assert.equal(pageTitle(screen), '갚기', 'a7 화면만 앱바 제목 「갚기」(2308:1734)');
  assert.ok(screen.has('은행이 확인하고 있어요'));
  assert.ok(screen.has('보냈어요') && screen.has('결과는 알림으로 알려 드릴게요'), '송금 기록을 확인한 뒤의 글');
  assert.ok(screen.button('약속 상세로'));
  assert.equal(screen.button('3만원 보내기'), undefined);
  const installments = () => client.getQueryState<{ pendingRepayment: unknown }>(['contracts', 'installments', 1046]);
  assert.ok(await screen.until(() => installments()?.fetchStatus === 'idle'));
  const before = installments()?.dataUpdatedAt ?? 0;
  await screen.press('약속 상세로');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1046' } } });
  assert.ok(await screen.until(() => (installments()?.dataUpdatedAt ?? 0) > before), '약속 상세가 「확인 중」을 보이게 회차를 새로 읽는다');
  assert.ok(installments()?.data?.pendingRepayment, '새로 읽은 회차에 결과를 모르는 갚기가 있다');
});

test('응답을 잃어도 다시 보내지 않고 조회로 이어 가 s4', async () => {
  repayMock.setMockRepayScenario('lost');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000));
  assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7302), '송금은 하나');
});

for (const [contractId, name] of [[1046, 'F6a'], [1047, 'F6g'], [1050, 'F6b']] as const) {
  test(`${name}: 첫 답이 503 이어도 서버가 처리했으면 알림창 없이 조회로 이어 가 s4(#112)`, async () => {
    repayMock.setMockRepayScenario('lost-503');
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    const send = contractId === 1046 ? '3만원 보내기' : contractId === 1047 ? '10만원 보내기' : '5만원 보내기';
    await sendWithPin(screen, MOCK_PIN, send);
    assert.ok(await screen.until(() => sheetTitle(screen) !== undefined || plate(screen, '다 갚았어요'), 8_000));
    assert.equal(sheetTitle(screen), undefined, '「빠져나간 돈은 없어요」를 띄우지 않는다');
    assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7302), '송금은 하나');
  });
}

test('503 이 되풀이되면 a9 대신 a7, 떠났다 다시 들어와도 s2 가 아니라 a7(#112)', async () => {
  repayMock.setMockRepayScenario('a9');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) !== undefined || plate(screen, '진행 상황'), 8_000));
  assert.equal(sheetTitle(screen), undefined);
  assert.ok(screen.has('보냈는지 확인하고 있어요') && screen.has('갚기 결과를 아직 확인하지 못했어요'));
  assert.ok(!screen.has('보냈어요') && !screen.has('결과는 알림으로 알려 드릴게요'), '송금 기록이 없으면 보냈다고, 알림을 준다고 하지 않는다');
  await screen.press('약속 상세로');
  await closeScreens();
  const back = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  assert.ok(await back.until(() => plate(back, '진행 상황') || back.canPress('3만원 보내기')));
  assert.equal(back.button('3만원 보내기'), undefined, '새 PIN, 새 번호로 보낼 수 없다');
});

test('503 이 되풀이되고 1분이 지나도 흔적이 없으면 공통 알림창, 「확인」 뒤에야 s2(#112)', async () => {
  repayMock.setMockRepayScenario('a9');
  const screen = await openScreen(ROUTE, { contractId: 1046 }, newClient());
  await sendWithPin(screen);
  await screen.wait(58_000);
  assert.equal(sheetTitle(screen), undefined, '1분이 되기 전에는 a7 그대로');
  assert.ok(plate(screen, '진행 상황'));
  assert.ok(await screen.until(() => sheetTitle(screen) === '지금은 갚을 수 없어요', 15_000));
  assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7301), '나간 송금이 없다');
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => screen.canPress('3만원 보내기')));
});

test('들어올 때 결과 모르는 갚기가 있으면 s2 대신 a7 부터, 확인이 끝나면 s1', async () => {
  useDevState.setState({ repayConfirming: true });
  const screen = await openScreen(ROUTE, { contractId: 42 }, newClient());
  assert.ok(await screen.until(() => plate(screen, '진행 상황')), 'a7');
  assert.equal(screen.button('3만원 보내기'), undefined);
  useDevState.setState({ repayConfirming: false });
  assert.ok(await screen.until(() => screen.navigations.some((move) => move.how === 'dismissTo'), 6_000), '결과가 나오면 약속 상세로');
});

test('갚을 수 있는 회차가 없으면(상환일 전) 약속 상세로', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1048 }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations[0], { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '1048' } } });
});

test('빌려준 사람이 갚기 주소를 열면 약속 상세로', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1042 }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations[0], { how: 'replace', to: { pathname: '/contract/[id]', params: { id: '1042' } } });
});

test('목업 홈 요약도 이번 세션의 갚기 결과를 얹는다(42 로 갚으면 박도윤 쪽 1042 의 남은 돈이 준다, PR #69 코드래빗)', async () => {
  useDevState.setState({ repayDueToday: true });
  const remainingOf = async () => (await answered(getSummary())).contracts.find((item) => item.contractId === 1042)?.remaining;
  const before = await remainingOf();
  assert.equal(typeof before, 'number');
  const screen = await openScreen(ROUTE, { contractId: 42 }, newClient());
  await sendWithPin(screen);
  assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000), 's4');
  assert.equal(await remainingOf(), (before as number) - 30_000);
});

// ─── 실제 로그아웃과 다시 로그인(PR #69 코드래빗 auth.ts) ───

type Mutation<V> = { mutateAsync: (variables: V) => Promise<unknown> };
type AuthHooks = { login: Mutation<unknown>; logout: Mutation<undefined> };

test('첫 갚기 요청이 늦는 동안 실제로 로그아웃하고 같은 계정으로 다시 로그인해도 새 요청 없이 조회로 이어 보고, 다른 계정에는 그 시도가 보이지 않는다', async () => {
  const auth = real<Record<string, unknown> & { useLogin: () => AuthHooks['login']; useLogout: () => AuthHooks['logout'] }>('api/auth');
  const { MOCK_LOGIN, resetAuthMock } = real<{ MOCK_LOGIN: unknown; resetAuthMock: () => void }>('api/mock/fixtures/auth');
  const session = real<{
    configureSessionStorage: (storage: unknown) => void;
    createMemoryStorage: () => unknown;
    hasSession: () => Promise<boolean>;
    clearTokens: () => Promise<void>;
  }>('lib/session');
  const { getMe, userKeys } = real<{ getMe: () => Promise<{ userId: number }>; userKeys: { me: readonly unknown[] } }>('api/user');
  const { getInstallments } = real<{ getInstallments: (id: number) => Promise<{ installments: { installmentId: number; label: string; amount: number }[] }> }>(
    'api/contract',
  );
  const repayApi = real<{
    repayInstallment: (installmentId: number, body: { approvalToken: string; amount: number }, key: string) => Promise<{ transferId: number }>;
    getTransfer: (transferId: number) => Promise<unknown>;
  }>('api/repay');
  const { followRepay } = real<{ followRepay: (deps: unknown, start: unknown) => Promise<{ kind: string }> }>('domain/repayFlow');
  const { beginRepayAttempt, openRepayAttempt } = real<{
    beginRepayAttempt: (userId: number, contractId: number, installmentId: number, makeKey: () => string) => unknown;
    openRepayAttempt: (userId: number, contractId: number) => unknown;
  }>('store/repayAttempts');
  const { newRequestKey } = real<{ newRequestKey: () => string }>('lib/requestKey');
  const { approvePin } = real<{ approvePin: (body: { pin: string; purpose: 'REPAY'; targetId: number }) => Promise<{ approvalToken: string }> }>('api/pin');

  session.configureSessionStorage(session.createMemoryStorage());
  const client = newClient();
  // 실제 로그인, 로그아웃 훅을 그리는 부품(앱 화면처럼 같은 쿼리 캐시를 쓴다)
  let hooks: AuthHooks | undefined;
  auth.RepayAuthProbe = function RepayAuthProbe() {
    hooks = { login: auth.useLogin(), logout: auth.useLogout() };
    return null;
  };
  const authScreen = await openScreen({ path: 'api/auth', name: 'RepayAuthProbe' }, {}, client);
  const call = async (run: (now: AuthHooks) => Promise<unknown>) => {
    let done: Promise<unknown> = Promise.resolve();
    await authScreen.run(() => {
      done = run(hooks as AuthHooks);
    });
    await answered(done);
  };
  try {
    await call((now) => now.login.mutateAsync(MOCK_LOGIN));
    const me = await answered(getMe());

    // 1046 의 2-2회차 갚기를 PIN 뒤 보냈는데 첫 요청(TR-04)의 답이 늦다(문이 열릴 때까지 서버에 닿지 않음)
    const goal = (await answered(getInstallments(1046))).installments.find((one) => one.label === '2-2');
    assert.ok(goal);
    const approval = await answered(approvePin({ pin: MOCK_PIN, purpose: 'REPAY', targetId: goal.installmentId }));
    const attempt = beginRepayAttempt(me.userId, 1046, goal.installmentId, newRequestKey);
    assert.ok(attempt);
    let posts = 0;
    let openGate: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      openGate = resolve;
    });
    let leftAlive = true;
    const left = followRepay(
      {
        send: async (key: string) => {
          posts += 1;
          await gate;
          return repayApi.repayInstallment(goal.installmentId, { approvalToken: approval.approvalToken, amount: goal.amount }, key);
        },
        transfer: repayApi.getTransfer,
        installments: () => getInstallments(1046),
        sleep: (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
        now: Date.now,
        alive: () => leftAlive,
      },
      { kind: 'send', attempt },
    );
    // a7 → 약속 상세 → 내 정보에서 로그아웃(실제 useLogout: 토큰과 캐시를 지운다)
    leftAlive = false;
    await call((now) => now.logout.mutateAsync(undefined));
    assert.equal(await session.hasSession(), false, '로그아웃했다');
    assert.equal(client.getQueryData(userKeys.me), undefined, '불러온 값도 지웠다');
    assert.ok(openRepayAttempt(me.userId, 1046), '로그아웃해도 시도 기억은 남는다');

    // 다른 계정으로 로그인: 실제 useLogin 이 캐시를 지운 뒤, 내 정보가 다른 계정 번호를 준다
    await call((now) => now.login.mutateAsync(MOCK_LOGIN));
    client.setQueryData(userKeys.me, { ...me, userId: me.userId + 1_000 });
    const other = await openScreen(ROUTE, { contractId: 1046 }, client);
    assert.ok(await other.until(() => other.canPress('3만원 보내기')), '다른 계정에는 그 시도가 보이지 않아 s2');
    assert.equal(openRepayAttempt(me.userId + 1_000, 1046), null);
    await other.close();

    // 로그아웃하고 같은 계정으로 다시 로그인해 갚기에 들어옴
    await call((now) => now.logout.mutateAsync(undefined));
    await call((now) => now.login.mutateAsync(MOCK_LOGIN));
    const screen = await openScreen(ROUTE, { contractId: 1046 }, client);
    assert.ok(await screen.until(() => plate(screen, '진행 상황')), 's2 대신 a7 에서 조회로만 따라간다');
    assert.equal(screen.button('3만원 보내기'), undefined);
    assert.equal(pinPad(screen), undefined, 'PIN 을 다시 묻지 않는다(새 요청을 보낼 수 없다)');
    // 늦던 첫 요청이 이제 서버에 닿는다: 같은 화면이 그 결과를 조회로 받아 s4
    openGate();
    assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000), 's4');
    assert.equal(posts, 1, '보낸 요청은 첫 하나뿐');
    assert.equal(repayMock.mockTransfer(useDevState.getState(), 7301).status, 'COMPLETED');
    assert.throws(() => repayMock.mockTransfer(useDevState.getState(), 7302), '송금도 하나');
    assert.deepEqual(await left, { kind: 'stopped' });
  } finally {
    delete auth.RepayAuthProbe;
    await session.clearTokens();
    resetAuthMock();
  }
});

// ─── F6b 한 번에 갚기(11번, 목업 약속 1050 박도윤이 정유나에게 12/17 한 번에 5만원) ─────

type BubbleProps = { lead?: { text: string }; title: string };
type LinkProps = { accessibilityRole?: string; onPress: () => void };
const bubble = (screen: Screen) => screen.parts('BubbleHeader')[0] as BubbleProps | undefined;
const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
const DONE_1050 = { how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '1050' } } };

/** F6b s2 에서 「5만원 보내기」를 누르고 PIN 을 누른다 */
async function sendOnceWithPin(screen: Screen, pin = MOCK_PIN) {
  assert.ok(await screen.until(() => screen.canPress('5만원 보내기')), 'F6b s2 보낼 돈 확인');
  await screen.press('5만원 보내기');
  assert.ok(await screen.until(() => pinPad(screen) !== undefined), 's3 PIN');
  for (const digit of pin) await screen.run(() => pinPad(screen)?.input.press(digit));
}

test('F6b 정상: s2 「한 번에 갚기」 → PIN → s4, 약속이 완납이 되면 「약속 끝」 판과 「유나님과의 약속이⏎끝났어요」, 「홈으로」와 뒤로는 홈', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => screen.canPress('5만원 보내기')));
  assert.deepEqual([bubble(screen)?.lead?.text, bubble(screen)?.title], ['한 번에 갚기', '유나님께 5만원\n보낼게요']);
  await sendOnceWithPin(screen);
  assert.ok(await screen.until(() => plate(screen, '다 갚았어요'), 8_000), 's4');
  assert.ok(screen.has('T-20261217-0214'), '거래번호');
  assert.ok(screen.has('2026.12.17 19:20'), '보낸 시각');
  assert.equal(plate(screen, '남은 돈'), false, '한 번에 갚는 약속은 「남은 돈」 판이 없다');
  assert.deepEqual(swipeBack(screen), [false], 'F6b s4 는 iOS 밀어서 뒤로를 끈다(밀면 홈 대신 약속 상세가 나와서, PR #71 코드래빗)');
  // 완납(COMPLETED)이 오면 「약속 끝」 판(목업은 회차 PAID 1.5초 뒤, 화면은 3초마다 다시 읽음)
  assert.ok(await screen.until(() => plate(screen, '약속 끝'), 10_000), 's4 약속 끝');
  assert.deepEqual([bubble(screen)?.lead?.text, bubble(screen)?.title], ['5만원 다 갚았어요!', '유나님과의 약속이\n끝났어요']);
  assert.ok(screen.has('완납 확인서는 끝난 약속에서 받을 수 있어요 ›'));
  assert.ok(await screen.until(() => screen.canPress('영수증 보기'), 8_000), '영수증이 생기면 「영수증 보기」');
  assert.equal(screen.button('약속 상세로'), undefined);
  assert.deepEqual(swipeBack(screen), [false], '「약속 끝」 판에서도 밀어서 뒤로는 꺼져 있다');
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), HOME, '앱바 뒤로는 홈');
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations.at(-1), HOME);
});

test('F6b s2 는 iOS 밀어서 뒤로가 그대로 켜져 있다(약속 상세로)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => screen.canPress('5만원 보내기')));
  assert.deepEqual(swipeBack(screen), [true]);
});

test('F6b s4 링크 「완납 확인서는 끝난 약속에서 받을 수 있어요 ›」는 홈을 거쳐 끝난 약속(F9e), 「영수증 보기」는 1회차 영수증 주소', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await sendOnceWithPin(screen);
  assert.ok(await screen.until(() => plate(screen, '약속 끝') && screen.canPress('영수증 보기'), 12_000));
  const link = screen.parts('Pressable').find((part) => (part as LinkProps).accessibilityRole === 'link') as LinkProps;
  await screen.run(() => link.onPress());
  assert.deepEqual(screen.navigations.slice(-2), [HOME, DONE_1050]);
  await closeScreens();
  const again = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await again.until(() => again.navigations.length > 0), '다 갚은 약속의 갚기 주소는 약속 상세로(상세가 끝난 약속으로 보낸다)');
});

test('F6b a10: 이미 다 갚은 약속이면 s2 위에 「이미 다 갚은 약속이에요」, 「끝난 약속 보기」 → F9e, 「홈으로」 → 홈', async () => {
  repayMock.setMockRepayScenario('a10');
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await sendOnceWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '이미 다 갚은 약속이에요'));
  const sheet = screen.sheet() as SheetProps;
  assert.equal(sheet.otter, 'peekSweat');
  assert.deepEqual([sheet.primary.label, sheet.secondary?.label], ['끝난 약속 보기', '홈으로']);
  assert.equal(pinPad(screen), undefined, '뒤 화면은 s2');
  assert.ok(screen.button('5만원 보내기'));
  await screen.run(() => sheet.primary.onPress());
  assert.deepEqual(screen.navigations.slice(-2), [HOME, DONE_1050]);
  await closeScreens();

  repayMock.resetRepayMock();
  repayMock.setMockRepayScenario('a10');
  const home = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await sendOnceWithPin(home);
  assert.ok(await home.until(() => sheetTitle(home) === '이미 다 갚은 약속이에요'));
  await home.run(() => (home.sheet() as SheetProps).secondary?.onPress());
  assert.deepEqual(home.navigations.at(-1), HOME);
});

test('F6b 이미 갚은 회차인데 약속이 아직 끝나지 않았으면 a10 이 아니라 공통 알림창(F6a 와 같다)', async () => {
  repayMock.setMockRepayScenario('paid');
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await sendOnceWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '지금은 갚을 수 없어요'));
});

test('F6b a6 돈이 돌아옴: 마지막 줄 「약속은 끝나지 않고 그대로예요.」', async () => {
  repayMock.setMockRepayScenario('a6');
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await sendOnceWithPin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '5만원을 돌려드렸어요', 8_000));
  assert.match(String((screen.sheet() as SheetProps).body), /약속은 끝나지 않고 그대로예요/);
});
