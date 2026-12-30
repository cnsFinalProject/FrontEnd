// F5c 갚을 약속 상세를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(11번)
// 한 번에 갚는 약속(F6b 피그마 12.20 2316:34 s1, 2316:1050 b1, 2316:1236 b2): 목업 1050(오늘 12/17), 1051(12/14), 1052(12/18).
// 「기억한 답 ›」(s3 로 들어가는 길, 12.27 정한 자리)은 약속 1050 에서 본다. 도우미 설정은 약속과 상관없는 내 설정이라 어느 약속이든 같다.
// 글 자체는 domain/contractDetail.test.ts 가 본다. 여기서는 화면이 그 글을 그리는지만 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setFocused } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { mockAssistantSettings, mockUpdateAssistantSettings, resetAssistantMock } = real<{ mockAssistantSettings: (forceOff: boolean) => object; mockUpdateAssistantSettings: (body: object) => unknown; resetAssistantMock: () => void }>('api/mock/fixtures/assistant');

const ROUTE = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type ButtonProps = { label: string; faded?: boolean; onPress: () => void };
type BubbleProps = { title: string };

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  resetAssistantMock();
});

test('F6b s1 갚는 날: 말풍선 「오늘은 5만원⏎한 번에 갚는 날이에요」, 「한 번에 갚는 약속이에요」, 원장 「한 번에 갚기」, 버튼 「5만원 갚기」 → 갚기 주소', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.parts('BubbleHeader')[0] as BubbleProps).title, '오늘은 5만원\n한 번에 갚는 날이에요');
  assert.ok(screen.has('한 번에 갚는 약속이에요'));
  assert.ok(screen.has('한 번에 갚기'));
  const repay = screen.button('5만원 갚기') as ButtonProps;
  assert.equal(repay.faded, false);
  await screen.run(() => repay.onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/repay', params: { id: '1050' } } });
});

test('F6b b1 상환일 전: 「5만원 갚기」 흐림과 이유 「12/17(목)부터 갚을 수 있어요」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1051 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, true);
  assert.ok(screen.has('12/17(목)부터 갚을 수 있어요'));
  assert.equal(screen.has('지금 갚으면 연체가 풀려요'), false);
});

test('F6b b2 연체 중: 「5만원 갚기」 켜짐과 버튼 위 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1052 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, false);
  assert.ok(screen.has('지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.'));
});

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Press = { accessibilityLabel?: string; onPress: () => void };
const link = (screen: Screen, label: string) => (screen.parts('Pressable') as Press[]).find((part) => part.accessibilityLabel === label);
const tap = async (screen: Screen, label: string) => {
  const part = link(screen, label);
  assert.ok(part, `누를 곳 「${label}」`);
  await screen.run(() => part.onPress());
};
const MEMORY = '기억한 답 보기';
const onMemory = (screen: Screen) => screen.has('도우미가 기억한 답');
const TURN_ON = '도우미 켜기';

/**
 * 도우미가 꺼져 있을 때 도우미 줄을 눌러 켜기 동의(s2)로 간다.
 * 설정이 화면에 닿기 전의 누름은 앱이 무시한다(읽기가 끝나도 화면은 조금 늦을 수 있다). 그래서 동의가 보일 때까지 다시 누른다
 */
async function openConsent(screen: Screen): Promise<void> {
  const helper = () => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === '상환 일정 도우미 열기');
  const asked = () => screen.button(TURN_ON) !== undefined;
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined && helper() !== undefined), '상세 구역');
  for (let tries = 0; tries < 100 && !asked(); tries += 1) {
    await screen.run(() => helper()?.onPress());
    await screen.until(asked, 50);
  }
  assert.ok(asked(), '켜기 동의(s2)가 보인다');
}

test('「기억한 답 ›」: 도우미가 켜져 있으면 도우미 줄 아래에 보이고 누르면 s3. 뒤로와 「약속 상세로」는 s1 로 돌아온다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  assert.ok(screen.has('기억한 답 ›'));
  await tap(screen, MEMORY);
  assert.ok(await screen.until(() => onMemory(screen)));
  await screen.back();
  assert.ok(!onMemory(screen) && link(screen, MEMORY), '뒤로');
  await tap(screen, MEMORY);
  await screen.press('약속 상세로');
  assert.ok(!onMemory(screen) && link(screen, MEMORY), '「약속 상세로」');
  assert.deepEqual(screen.navigations, [], '약속 상세를 떠나지 않는다');
});

test('기억한 답: 나 자신에 대한 답(이름 null)은 어느 빌린 약속에서나 보이고 이름 없이 읽으며 지울 수 있다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  await tap(screen, MEMORY);
  assert.ok(await screen.until(() => screen.has('매달 5일 월급')));
  assert.ok((screen.parts('View') as Partial<Press>[]).some((part) => part.accessibilityLabel === '매달 5일 월급, 돈이 들어오는 날'));
  const badge = (label: string) => (screen.parts('Badge') as Press[]).find((part) => part.accessibilityLabel === label);
  assert.ok(badge('매달 5일 월급 고치기'));
  await screen.run(() => badge('매달 5일 월급 지우기')?.onPress());
  assert.ok(!screen.has('매달 5일 월급') && screen.has('아직 기억한 답이 없어요'));
});

test('「기억한 답 ›」: s3 에서 도우미를 끄면 s1 로 돌아오고 링크가 사라진다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  await tap(screen, MEMORY);
  await tap(screen, '도우미 끄기');
  assert.equal(screen.sheet()?.title, '도우미를 끌까요?');
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => !onMemory(screen) && screen.button('5만원 갚기') !== undefined));
  assert.ok(await screen.until(() => link(screen, MEMORY) === undefined));
  assert.ok(!screen.has('기억한 답 ›'));
});

test('「기억한 답 ›」: 도우미가 꺼져 있으면 없다', async () => {
  useDevState.setState({ helperOff: true });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  // 동의(s2)가 열리면 꺼진 설정이 화면에 닿은 것이다. 돌아와서 본다(읽는 중에도 링크는 없어 그냥 보면 거짓 통과)
  await openConsent(screen);
  await screen.back();
  assert.ok(screen.button(TURN_ON) === undefined && screen.button('5만원 갚기'), '상세 구역으로 돌아옴');
  assert.equal(link(screen, MEMORY), undefined);
});

/** 안드로이드 뒤로 키. 화면이 맡았으면 true, 기기 기본 동작(화면을 나감)이면 false */
async function hardwareBack(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}

test('안드로이드 뒤로 키: 기억한 답(s3)에서는 상세 구역으로, 상세 구역과 가려진 동안에는 맡지 않는다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => link(screen, MEMORY) !== undefined));
  assert.equal(await hardwareBack(screen), false, '상세 구역은 기기 기본 동작');
  await tap(screen, MEMORY);
  await screen.run(() => setFocused(false));
  assert.equal(await hardwareBack(screen), false, '위에 다른 화면이 있으면 그 화면의 것');
  await screen.run(() => setFocused(true));
  assert.ok(onMemory(screen));
  assert.equal(await hardwareBack(screen), true);
  assert.ok(!onMemory(screen) && link(screen, MEMORY));
  assert.equal(await hardwareBack(screen), false);
  assert.deepEqual(screen.navigations, []);
});

test('도우미 켜기 동의(s2) → 「켜기」: 동의 버전 v1 로 켜지고 도우미로 간다', async () => {
  mockUpdateAssistantSettings({ enabled: false });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await openConsent(screen);
  await screen.run(() => (screen.parts('Pressable') as Press[]).find((part) => part.accessibilityLabel?.startsWith('거래내역 읽기에 동의해요'))?.onPress());
  await screen.press(TURN_ON);
  await screen.run(() => (screen.sheet()?.primary as { onPress: () => void }).onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(mockAssistantSettings(false), { enabled: true, consentVersion: 'v1' });
});

test('안드로이드 뒤로 키: 도우미 켜기 동의(s2)에서도 상세 구역으로', async () => {
  useDevState.setState({ helperOff: true });
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  await openConsent(screen);
  assert.equal(await hardwareBack(screen), true);
  assert.ok(screen.button(TURN_ON) === undefined && screen.button('5만원 갚기'));
  assert.deepEqual(screen.navigations, []);
});
