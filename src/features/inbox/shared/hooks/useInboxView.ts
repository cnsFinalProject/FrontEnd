// 알림함(F9a, F9b) 데이터와 고른 칸, 칩. 주인 탁유진(16번)
// 두 칸의 전체 목록은 늘 읽는다(처음 칸, 다른 칸의 새 알림, 말풍선). 칩을 고르면 그 분류만 따로 읽는다.
// 규칙과 글은 src/domain/inbox.ts, API 는 src/api/notice.ts.

import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useContracts } from '@/api/contract';
import { inboxToday, noticeKeys, useInbox, useReadAllNotices, useUnreadCount } from '@/api/notice';
import { useMe } from '@/api/user';
import { allRead, canReadAll, firstTab, inboxBubble, inboxEmpty, inboxSections, noticesOf, readAllDone, unreadIn } from '@/domain/inbox';
import { useToday } from '@/lib/useToday';
import type { InboxCategory, InboxTab, Notice } from '@/types';
import { toast } from '@/ui/toast';

const NONE: readonly Notice[] = [];

/** nearEnd: 목록 끝 가까이까지 내렸는지(useNearEnd). 다음 쪽을 이어 읽는다 */
export function useInboxView(nearEnd: boolean) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { today, lookAgain } = useToday(inboxToday);
  // 처음 연 칸(opened)은 「1 / 2」. 사용자가 고른 뒤에는 새 알림이 와도 칸을 바꾸지 않는다
  const [view, setView] = useState<{ tab: InboxTab; category: InboxCategory; opened: InboxTab } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const me = useMe();
  const { data: lastCount, refetch: refetchCount, isFetchedAfterMount: countSettled, isError: countFailed } = useUnreadCount();
  // 다시 읽지 못하면 앞에 읽은 수가 남는다. 지금 수가 아닐 수 있어 쓰지 않고 읽어 둔 목록으로 말한다(홈 종도 같음)
  const count = countFailed ? null : (lastCount ?? null);
  const contracts = useContracts('ACTIVE', { includeCompleted: false }); // 홈과 같은 캐시
  const { refetch: refetchContracts } = contracts;
  const lend = useInbox('LEND', 'ALL');
  const borrow = useInbox('BORROW', 'ALL');
  const category = view?.category ?? 'ALL';
  const chip = useInbox('BORROW', category, category !== 'ALL');
  const active = category !== 'ALL' ? chip : view?.tab === 'LEND' ? lend : borrow;

  const lists = useMemo(
    () => ({ LEND: lend.data ? noticesOf(lend.data.pages) : NONE, BORROW: borrow.data ? noticesOf(borrow.data.pages) : NONE }),
    [lend.data, borrow.data],
  );
  const notices = useMemo(() => (active.data ? noticesOf(active.data.pages) : null), [active.data]);

  // 처음 칸은 두 칸을 새로 읽은 뒤 한 번만 정한다. 새로 읽지 못했으면 읽어 둔 목록으로 정하고, 그것도 없으면 a1.
  // 안 읽은 알림이 아직 안 읽은 다음 쪽에만 있을 수 있으면 안 읽은 수(못 읽음 포함)까지 기다린다
  const settled = lend.isFetchedAfterMount && borrow.isFetchedAfterMount;
  const hasLists = lend.data !== undefined && borrow.data !== undefined;
  const needsCount = (lend.hasNextPage || borrow.hasNextPage) && allRead(lists);
  if (view === null && settled && hasLists && (countSettled || !needsCount)) {
    // 다음 쪽이 없으면 목록이 전부라 수(홈 종이 남긴 옛 수일 수 있음)를 보지 않는다
    const tab = firstTab(lists, needsCount ? count : null);
    setView({ tab, category: 'ALL', opened: tab });
  }

  // 위에 연 화면에서 돌아오면 칸과 칩은 그대로 두고 다시 읽는다. 처음 열 때는 위 읽기가 이미 읽는다
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) {
        lookAgain();
        void queryClient.invalidateQueries({ queryKey: noticeKeys.inbox });
        void refetchContracts();
      }
      opened.current = true;
    }, [queryClient, lookAgain, refetchContracts]),
  );

  // 보던 목록이 있는데 새로 읽지 못함: 목록은 그대로 두고 한 번 알린다(홈의 당겨서 새로 읽기와 같은 글)
  const failedAt = Math.max(0, ...[lend, borrow, chip].filter((list) => list.isRefetchError).map((list) => list.errorUpdatedAt));
  const toldAt = useRef(0);
  const shown = view !== null;
  useEffect(() => {
    if (!shown || !focused || failedAt <= toldAt.current) return;
    toldAt.current = failedAt;
    toast('새로 불러오지 못했어요', { sub: '잠시 뒤 다시 당겨 주세요' });
  }, [shown, focused, failedAt]);

  // 이어 읽기. 다른 읽기가 끝난 뒤에 보내고, 실패하면 멈춰 다시 시도 버튼을 기다린다
  const { fetchNextPage } = active;
  const canReadMore = shown && nearEnd && active.hasNextPage && !active.isFetching && !active.isFetchNextPageError;
  useEffect(() => {
    if (canReadMore) void fetchNextPage();
  }, [canReadMore, fetchNextPage]);

  // isPending 은 다음 그리기에 바뀌어, 같은 순간에 두 번 누르면 둘 다 지나간다
  const sending = useRef(false);
  const readAll = useReadAllNotices({
    onDone: (sent) => toast(readAllDone(sent.category)),
    onFailed: () => toast('읽음으로 바꾸지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' }),
  });

  // 진행 중인 갚을 약속이 없다고 확실히 알 때만 말한다(API-CTR-01)
  const noRepayContract = contracts.isSuccess && contracts.data.nextCursor === null && contracts.data.items.every((card) => card.myRole !== 'BORROWER');

  const retry = () => {
    for (const list of [lend, borrow]) if (!list.data) void list.refetch();
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([lend.refetch(), borrow.refetch(), refetchCount(), refetchContracts(), ...(category === 'ALL' ? [] : [chip.refetch()])]);
    } finally {
      setRefreshing(false);
    }
  };

  // 칩은 갚을 약속 칸에만 있어 칸을 바꾸면 전체로 돌아간다
  const pickTab = (tab: InboxTab) => setView((now) => now && { ...now, tab, category: 'ALL' });
  const pickCategory = (next: InboxCategory) => setView((now) => now && { ...now, category: next });

  if (view === null) {
    return { ready: false, failed: settled && !hasLists, retrying: lend.isFetching || borrow.isFetching, retry } as const;
  }

  const { tab } = view;
  const otherHas = lists[tab === 'LEND' ? 'BORROW' : 'LEND'].length > 0;
  const bubble = inboxBubble({ name: me.data?.name ?? null, tab, count, lists, more: lend.hasNextPage || borrow.hasNextPage });
  // 아직 안 읽은 다음 쪽에만 안 읽은 알림이 있을 수 있어 서버 수도 본다
  const hasUnread = canReadAll(notices ?? NONE, active.hasNextPage, unreadIn(count, tab, category));
  return {
    ready: true,
    failed: false,
    retrying: false,
    retry,
    today,
    tab,
    category,
    place: tab === view.opened ? 1 : 2,
    bubble,
    pickTab,
    pickCategory,
    /** 고른 칩을 아직 못 읽었으면 null. chipFailed 면 읽지 못함 */
    sections: notices && inboxSections(notices, today),
    chipFailed: notices === null && active.isError && !active.isFetching,
    retryChip: () => void active.refetch(),
    /** 칩 줄은 갚을 약속 칸에 알림이 하나라도 있을 때만(b3) */
    hasChips: tab === 'BORROW' && lists.BORROW.length > 0,
    noRepayContract: tab === 'BORROW' && noRepayContract,
    empty: inboxEmpty(tab, category, otherHas),
    /** 빈 타일 위 수달(s2). 말풍선 옆에 같은 수달이 이미 있으면 그리지 않는다 */
    emptyOtter: category === 'ALL' && otherHas && bubble.unread,
    more: active.isFetchNextPageError ? 'failed' : active.isFetchingNextPage ? 'loading' : null,
    readMore: () => void fetchNextPage(),
    canReadAll: hasUnread && !readAll.isPending,
    readingAll: readAll.isPending,
    readAll: () => {
      if (!hasUnread || sending.current) return;
      sending.current = true;
      readAll.mutate({ tab, category }, { onSettled: () => (sending.current = false) });
    },
    refreshing,
    refresh,
  } as const;
}
