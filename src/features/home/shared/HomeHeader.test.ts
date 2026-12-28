// 홈 종의 빨간 숫자를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진
// 종을 눌러 알림함으로 가기, 홈으로 돌아오기, 당겨서 새로 읽기, 못 읽음은 inbox/shared/F9Inbox.test.ts 「홈 종」이 본다. 모양 값은 여기서 보지 않는다.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type * as InboxMock from '../../../api/mock/fixtures/inbox.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

type Mocks = { -readonly [K in keyof typeof InboxMock]: (typeof InboxMock)[K] };
const mocks = real<Mocks>('api/mock/fixtures/inbox');
const { mockUnreadCount } = mocks;

const HEADER = { path: 'features/home/shared/parts/HomeHeader', name: 'HomeHeader' };
// app/_layout.tsx 의 기본 staleTime 과 같다
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Bell = { accessibilityLabel: string; onPress: () => void; onPressIn: () => void; onPressOut: () => void; children: unknown };
type Element = { props?: Record<string, unknown> };

const bell = (screen: Screen) => screen.parts('Pressable')[0] as Bell;
/** 숫자 글(큰 글씨 설정에도 크기를 묶은 글) */
const isBadgeText = (props: Record<string, unknown>) => props.maxFontSizeMultiplier === 1;
const badge = (screen: Screen) => screen.parts('Text').find(isBadgeText)?.children;
/** 종과 숫자를 함께 감싼 칸 */
const wrap = (screen: Screen) => screen.parts('View').find((part) => part.collapsable === false);

/** 그 부품 안 어디엔가 숫자 글이 있는지 */
function holdsBadge(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(holdsBadge);
  const props = (node as Element | null | undefined)?.props;
  return props !== undefined && (isBadgeText(props) || holdsBadge(props.children));
}

/** 서버가 주는 안 읽은 알림 전체 수(API-NTF-02 total). 읽은 횟수를 센다 */
function unreadIs(first: number) {
  const server = { total: first, reads: 0 };
  mocks.mockUnreadCount = (flags) => {
    server.reads += 1;
    return { ...mockUnreadCount(flags), total: server.total };
  };
  return server;
}

afterEach(async () => {
  await closeScreens();
  mocks.mockUnreadCount = mockUnreadCount;
  query.focusManager.setFocused(undefined);
});

for (const [total, text] of [[1, '1'], [2, '2'], [9, '9'], [10, '10'], [99, '99'], [100, '99+']] as const) {
  test(`안 읽은 알림 ${total}개: 동그라미에 「${text}」, 읽기 이름은 실제 수`, async () => {
    unreadIs(total);
    const screen = await openScreen(HEADER, {}, newClient());
    assert.ok(await screen.until(() => badge(screen) === text));
    assert.equal(bell(screen).accessibilityLabel, `알림함, 안 읽은 알림 ${total}개`);
  });
}

test('안 읽은 알림 0개: 동그라미가 없고 이름은 「알림함」', async () => {
  const server = unreadIs(0);
  const screen = await openScreen(HEADER, {}, newClient());
  await screen.until(() => server.reads === 1);
  await screen.wait(100);
  assert.equal(badge(screen), undefined);
  assert.equal(holdsBadge(wrap(screen)?.children), false);
  assert.equal(bell(screen).accessibilityLabel, '알림함');
});

test('숫자는 종 버튼 안이 아니라 형제로 종 뒤에 그린다(iOS 안쪽 그림자의 흰 선이 숫자를 덮지 않게)', async () => {
  unreadIs(12);
  const screen = await openScreen(HEADER, {}, newClient());
  assert.ok(await screen.until(() => badge(screen) === '12'));
  assert.equal(holdsBadge(bell(screen).children), false, '종 버튼 안에는 없다');
  const parts = wrap(screen)?.children as Element[];
  assert.equal(parts.findIndex((part) => part.props?.accessibilityRole === 'button'), 0);
  assert.equal(parts.findIndex(holdsBadge), 1, '나중에 그린 것이 위');
  assert.equal(parts[1].props?.['aria-hidden'], true, '읽기 도구는 버튼 이름만 읽는다');
});

test('종을 누르는 동안 종과 숫자를 감싼 칸이 흐려지고, 떼면 돌아온다. 누르면 알림함', async () => {
  unreadIs(2);
  const screen = await openScreen(HEADER, {}, newClient());
  assert.ok(await screen.until(() => badge(screen) === '2'));
  assert.ok(!wrap(screen)?.style);
  await screen.run(() => bell(screen).onPressIn());
  assert.ok(wrap(screen)?.style);
  await screen.run(() => bell(screen).onPressOut());
  assert.ok(!wrap(screen)?.style);
  await screen.run(() => bell(screen).onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(tabs)/inbox' }]);
});

test('앱이 뒤에 있다가 앞으로 오면 30초가 안 지났어도 다시 읽어 숫자가 늘어난다', async () => {
  const server = unreadIs(9);
  const screen = await openScreen(HEADER, {}, newClient());
  assert.ok(await screen.until(() => badge(screen) === '9'));
  server.total = 10;
  await screen.run(() => query.focusManager.setFocused(false));
  await screen.wait(400);
  assert.equal(server.reads, 1, '뒤로 갈 때는 읽지 않는다');
  await screen.run(() => query.focusManager.setFocused(true));
  assert.ok(await screen.until(() => badge(screen) === '10'));
  assert.equal(server.reads, 2, '한 번만 다시 읽는다');
});
