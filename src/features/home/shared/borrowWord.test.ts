// 홈 주 버튼의 돌아가는 단어(가족 → 친구 → 지인)를 실제 화면 F1e, F1f 로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진
// 시계(setInterval)만 가짜라 mock.timers.tick 으로 시간을 보낸다. 미는 움직임은 바로 끝난 것으로 친다.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type { HomeCardView } from '../../../domain/homeCards.ts';
import { closeScreens, motion, openScreen, query, setFocused, setReduceMotion, type FakeAnimatedValue } from '../../connect/shared/testing/renderScreen.ts';

const STEP = 2_500;
const PILL_STEP = 3_000;

const CARD: HomeCardView = {
  contractId: 1,
  role: 'lender',
  peerName: '이하린',
  pill: { tone: 'repaying', front: '상환 중', back: 'D-3' },
  amount: { kind: 'remaining', won: 90_000 },
  bars: 'unsigned',
  open: 'contract',
  label: '이하린, 상환 중',
};
const onRefresh = async () => true;
const EMPTY = { file: { path: 'features/home/shared/F1eHomeEmpty', name: 'F1eHomeEmpty' }, props: { onRefresh } };
const HOME = {
  file: { path: 'features/home/shared/F1fHome', name: 'F1fHome' },
  props: {
    views: [CARD],
    counts: { cards: 1, byRole: { lender: 1, borrower: 0 }, owing: { lender: 1, borrower: 0 } },
    summary: { toReceive: 90_000, toRepay: 0, contracts: [] },
    firstName: '도윤',
    includeCompleted: false,
    onIncludeCompleted: () => undefined,
    onRefresh,
  },
};

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Strip = { children: { props: { children: { props: { children: string } } } }[]; style: { transform: { translateY: { from: FakeAnimatedValue } }[] } };

const open = ({ file, props }: typeof EMPTY | typeof HOME, platform: 'ios' | 'web' = 'ios') => openScreen(file, props, new query.QueryClient(), platform);
const strip = (screen: Screen) => {
  const found = (screen.parts('AnimatedView') as Strip[]).find((part) => Array.isArray(part.children));
  assert.ok(found, '단어 줄');
  return found;
};
/** 상자 안에 보이는 단어: 세로로 늘어놓은 단어 가운데 지금 자리의 것 */
const word = (screen: Screen) => {
  const { children, style } = strip(screen);
  return children[style.transform[0].translateY.from.value]?.props.children.props.children;
};
const pass = (screen: Screen, ms = STEP) => screen.run(() => mock.timers.tick(ms));
type Press = { accessibilityLabel?: string; onPress: () => void; children: { props: Record<string, unknown> }[] };
const borrow = (screen: Screen) => (screen.parts('Pressable') as Press[]).filter((part) => part.accessibilityLabel?.includes('돈 빌리기'));

test.beforeEach(() => mock.timers.enable({ apis: ['setInterval'] }));
test.afterEach(async () => {
  await closeScreens();
  mock.timers.reset();
});

for (const [name, target] of [['F1e', EMPTY], ['F1f', HOME]] as const) {
  test(`${name}: 2.5초마다 가족 → 친구 → 지인, 끝나면 다시 가족`, async () => {
    const screen = await open(target);
    assert.equal(word(screen), '가족');
    await pass(screen, STEP - 1);
    assert.equal(word(screen), '가족', '2.5초 전에는 그대로');
    await pass(screen, 1);
    assert.equal(word(screen), '친구');
    const rest: (string | undefined)[] = [];
    for (let i = 0; i < 6; i += 1) {
      await pass(screen);
      rest.push(word(screen));
    }
    assert.deepEqual(rest, ['지인', '가족', '친구', '지인', '가족', '친구']);
  });

  test(`${name}: 단어가 바뀌어도 읽기 도구 이름은 그대로고, 글자는 숨긴다. 두 번 눌러도 한 번만 간다`, async () => {
    const screen = await open(target, 'web');
    for (let i = 0; i < 3; i += 1) {
      assert.deepEqual(borrow(screen).map((part) => part.accessibilityLabel), ['가족한테 돈 빌리기']);
      await pass(screen);
    }
    // 버튼 안: + 아이콘, 노란 상자, 「한테 돈 빌리기」
    assert.equal(borrow(screen)[0].children[1].props['aria-hidden'], true, '돌아가는 글자는 읽지 않는다');
    await screen.run(() => {
      borrow(screen)[0].onPress();
      borrow(screen)[0].onPress();
    });
    assert.deepEqual(screen.navigations, [{ how: 'push', to: '/connect' }]);
  });

  test(`${name}: 동작 줄이기면 가족에서 멈추고, 끄면 가족부터 다시 돈다`, async () => {
    setReduceMotion(true);
    const screen = await open(target);
    await pass(screen, STEP * 4);
    assert.equal(word(screen), '가족');
    await screen.run(() => setReduceMotion(false));
    await pass(screen);
    assert.equal(word(screen), '친구');
    await screen.run(() => setReduceMotion(true));
    assert.equal(word(screen), '가족', '보는 중에 켜도 바로 가족');
    await pass(screen, STEP * 4);
    assert.equal(word(screen), '가족');
    await screen.run(() => setReduceMotion(false));
    await pass(screen);
    assert.equal(word(screen), '친구', '돌던 중에 켰다 꺼도 가족 다음부터');
  });

  test(`${name}: 다른 화면에 가려지면 멈추고, 돌아오면 그 단어부터 잇는다`, async () => {
    const screen = await open(target);
    await pass(screen);
    assert.equal(word(screen), '친구');
    await screen.run(() => setFocused(false));
    await pass(screen, STEP * 5);
    assert.equal(word(screen), '친구');
    await screen.run(() => setFocused(true));
    assert.equal(word(screen), '친구');
    await pass(screen);
    assert.equal(word(screen), '지인');
  });

  test(`${name}: 닫으면 시계도 듣는 것도 남지 않는다`, async () => {
    const screen = await open(target);
    await pass(screen);
    assert.equal(motion.listeners.size, 1, '동작 줄이기는 한 화면에서 한 번만 듣는다');
    const { from } = strip(screen).style.transform[0].translateY;
    assert.equal(from.value, 1);
    await screen.close();
    // 한 바퀴(단어 셋)를 보내면 제자리로 돌아와 새는 시계를 못 잡는다. 한 단어만큼만 보낸다
    mock.timers.tick(STEP);
    assert.equal(from.value, 1, '닫은 뒤에는 시계가 돌지 않는다');
    assert.equal(motion.listeners.size, 0);
  });
}

test('F1f: 카드의 이름 알약은 그대로 3초마다 상태 알약과 번갈아 보이고, 동작 줄이기면 이름에 멈춘다', async () => {
  const screen = await open(HOME);
  const showStatus = () => {
    // 이름 알약, 상태 알약 순서로 그린다. 지금 차례(들어오는 쪽)만 투명도가 움직이는 값 그대로다
    const layers = screen.parts('AnimatedView').filter((part) => !Array.isArray(part.children)) as { style: [unknown, { opacity: object }] }[];
    assert.equal(layers.length, 2);
    return 'value' in layers[1].style[1].opacity;
  };
  assert.equal(showStatus(), false);
  await pass(screen, PILL_STEP);
  assert.equal(showStatus(), true);
  await pass(screen, PILL_STEP);
  assert.equal(showStatus(), false);
  await pass(screen, PILL_STEP);
  await screen.run(() => setReduceMotion(true));
  assert.equal(showStatus(), false);
  await pass(screen, PILL_STEP * 3);
  assert.equal(showStatus(), false);
});
