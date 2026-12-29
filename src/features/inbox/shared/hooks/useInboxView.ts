// 알림함(F9a, F9b) 데이터와 고른 칩. 주인 탁유진(16번)
// 전체 목록은 늘 읽는다(말풍선, 칩 줄). 칩을 고르면 그 분류만 따로 읽는다.
// 규칙과 글은 src/domain/inbox.ts, API 는 src/api/notice.ts.

import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { inboxToday, noticeKeys, useInbox, useReadAllNotices, useUnreadCount } from '@/api/notice';
import { useMe } from '@/api/user';
import { canReadAll, inboxBubble, inboxEmpty, inboxSections, noticesOf, readAllDone, unreadIn } from '@/domain/inbox';
import { useToday } from '@/lib/useToday';
import type { InboxCategory, Notice } from '@/types';
import { toast } from '@/ui/toast';

const NONE: readonly Notice[] = [];

/** nearEnd: 목록 끝 가까이까지 내렸는지(useNearEnd). 다음 페이지를 이어 읽는다 */
export function useInboxView(nearEnd: boolean) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { today, lookAgain } = useToday(inboxToday);
  const [category, setCategory] = useState<InboxCategory>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  const me = useMe();
  const { data: lastCount, refetch: refetchCount, isError: countFailed } = useUnreadCount();
  // 다시 읽지 못하면 앞에 읽은 수가 남는다. 지금 수가 아닐 수 있어 쓰지 않고 읽어 둔 목록으로 말한다(홈 종도 같음)
  const count = countFailed ? null : (lastCount ?? null);
  const all = useInbox('ALL');
  const chip = useInbox(category, category !== 'ALL');
  const active = category === 'ALL' ? all : chip;
  const allNotices = useMemo(() => (all.data ? noticesOf(all.data.pages) : NONE), [all.data]);
  const notices = useMemo(() => (active.data ? noticesOf(active.data.pages) : null), [active.data]);

  // 위에 연 화면에서 돌아오면 칩은 그대로 두고 다시 읽는다. 처음 열 때는 위 읽기가 이미 읽는다
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) {
        lookAgain();
        void queryClient.invalidateQueries({ queryKey: noticeKeys.inbox });
      }
      opened.current = true;
    }, [queryClient, lookAgain]),
  );

  // 보던 목록이 있는데 새로 읽지 못함: 목록은 그대로 두고 한 번 알린다(홈의 당겨서 새로 읽기와 같은 글). 이 화면을 열기 전의 실패는 세지 않는다.
  // 실시간 소식 등으로 저절로 읽다가 또 실패하면 다시 읽힐 때까지 조용히 있고, 직접 당겼으면(refresh) 또 알린다
  const failedAt = Math.max(0, ...[all, chip].filter((list) => list.isRefetchError && list.isFetchedAfterMount).map((list) => list.errorUpdatedAt));
  const failing = all.isError || chip.isError;
  const toldAt = useRef(0);
  const quiet = useRef(false);
  useEffect(() => {
    if (!failing) quiet.current = false;
  }, [failing]);
  useEffect(() => {
    if (!focused || failedAt <= toldAt.current) return;
    toldAt.current = failedAt;
    if (quiet.current) return;
    quiet.current = true;
    toast('새로 불러오지 못했어요', { sub: '잠시 뒤 다시 당겨 주세요' });
  }, [focused, failedAt]);

  // 이어 읽기. 다른 읽기가 끝난 뒤에 보내고, 실패하면 멈춰 다시 시도 버튼을 기다린다
  const { fetchNextPage } = active;
  const canReadMore = nearEnd && active.hasNextPage && !active.isFetching && !active.isFetchNextPageError;
  useEffect(() => {
    if (canReadMore) void fetchNextPage();
  }, [canReadMore, fetchNextPage]);

  // isPending 은 다음 그리기에 바뀌어, 같은 순간에 두 번 누르면 둘 다 지나간다
  const sending = useRef(false);
  const readAll = useReadAllNotices({
    onDone: (sent) => toast(readAllDone(sent.category)),
    onFailed: () => toast('읽음으로 바꾸지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' }),
  });

  const refresh = async () => {
    quiet.current = false;
    setRefreshing(true);
    try {
      await Promise.all([all.refetch(), refetchCount(), ...(category === 'ALL' ? [] : [chip.refetch()])]);
    } finally {
      setRefreshing(false);
    }
  };

  const retry = () => void all.refetch();
  if (!all.data) return { ready: false, failed: all.isFetchedAfterMount, retrying: all.isFetching, retry } as const;

  // 아직 안 읽은 다음 페이지에만 안 읽은 알림이 있을 수 있어 서버 수도 본다
  const hasUnread = canReadAll(notices ?? NONE, active.hasNextPage, count && unreadIn(count, category));
  return {
    ready: true,
    failed: false,
    retrying: false,
    retry,
    today,
    category,
    bubble: inboxBubble({ name: me.data?.name ?? null, count, notices: allNotices, more: all.hasNextPage }),
    pickCategory: setCategory,
    /** 고른 칩을 아직 못 읽었으면 null. chipFailed 면 읽지 못함 */
    sections: notices && inboxSections(notices, today),
    chipFailed: notices === null && active.isError && !active.isFetching,
    retryChip: () => void active.refetch(),
    /** 칩 줄은 알림이 하나라도 있을 때만(b3) */
    hasChips: allNotices.length > 0,
    empty: inboxEmpty(category),
    more: active.isFetchNextPageError ? 'failed' : active.isFetchingNextPage ? 'loading' : null,
    readMore: () => void fetchNextPage(),
    canReadAll: hasUnread && !readAll.isPending,
    readingAll: readAll.isPending,
    readAll: () => {
      if (!hasUnread || sending.current) return;
      sending.current = true;
      readAll.mutate({ category }, { onSettled: () => (sending.current = false) });
    },
    refreshing,
    refresh,
  } as const;
}
