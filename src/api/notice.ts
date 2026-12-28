// 알림(notification) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6(12-15 사본) 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-NTF-01 GET   /me/inbox                          알림함 한 페이지(칩, 다음 페이지). F9a, F9b. tab 을 안 보내 받을 약속, 갚을 약속, 내 계정을 한 번에 받는다(v0.6.71)
//   API-NTF-02 GET   /me/inbox/unread-count             안 읽은 수. 홈 종의 숫자, 알림함 말풍선
//   API-NTF-03 PATCH /me/inbox/{notificationId}/read    알림 하나 읽음
//   API-NTF-04 POST  /me/inbox/read-all                 고른 칩 모두 읽음. tab 을 안 보낸다(v0.6.71)
//   API-NTF-05 GET   /me/alert-settings                 상환 알림 설정(켜짐 여부, 며칠 전 알릴지). F10a 「상환 알림」, F10h 알림 설정(두 화면이 같은 값)
//   API-NTF-06 PUT   /me/alert-settings                 상환 알림 켜기, 끄기

import { useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockInbox, mockInboxToday, mockReadAll, mockReadNotice, mockUnreadCount, type InboxQuery } from '@/api/mock/fixtures/inbox';
import { mockAlertSettings, mockUpdateAlertSettings } from '@/api/mock/fixtures/notice';
import { kstDateOf } from '@/domain/dates';
import { countAfterRead, countAfterReadAll, noticesOf } from '@/domain/inbox';
import { sessionGeneration } from '@/lib/session';
import { getDevFlags } from '@/store/devState';
import type { AlertSettings, AlertSettingsUpdate, InboxCategory, InboxPage, Notice, ReadAllRequest, ReadAllResponse, UnreadCount } from '@/types';

/** API-NTF-01 알림함 한 페이지. 크기(size)는 서버 기본값을 쓴다 */
export async function getInbox({ category = 'ALL', cursor, size }: InboxQuery): Promise<InboxPage> {
  if (USE_MOCK) return mockCall((flags) => mockInbox({ category, cursor, size }, flags));
  return request<InboxPage>('/me/inbox', { query: { category, cursor, size } });
}

/** API-NTF-02 안 읽은 수 */
export async function getUnreadCount(): Promise<UnreadCount> {
  if (USE_MOCK) return mockCall((flags) => mockUnreadCount(flags));
  return request<UnreadCount>('/me/inbox/unread-count');
}

/** API-NTF-03 알림 하나 읽음. 이미 읽었어도 204. 오류: NOTIFICATION_NOT_FOUND(404) */
export async function readNotice(notificationId: number): Promise<void> {
  if (USE_MOCK) return mockCall((flags) => mockReadNotice(notificationId, flags));
  return request<void>(`/me/inbox/${encodeURIComponent(String(notificationId))}/read`, { method: 'PATCH' });
}

/** API-NTF-04 고른 칩 모두 읽음 */
export async function readAllNotices(body: ReadAllRequest): Promise<ReadAllResponse> {
  if (USE_MOCK) return mockCall((flags) => mockReadAll(body, flags));
  return request<ReadAllResponse>('/me/inbox/read-all', { method: 'POST', body });
}

/** 알림함의 「오늘」(한국 날짜). 목업은 다른 화면과 같은 이야기 날짜이고, 「이하린 알림함」 스위치만 피그마 F9a 의 3월 2일 */
export function inboxToday(now: number = Date.now()): string {
  return USE_MOCK ? mockInboxToday(getDevFlags()) : kstDateOf(now);
}

/** API-NTF-05 상환 알림 설정. 저장한 적 없으면 켜짐 */
export async function getAlertSettings(): Promise<AlertSettings> {
  if (USE_MOCK) return mockCall((flags) => mockAlertSettings(flags));
  return request<AlertSettings>('/me/alert-settings');
}

/** API-NTF-06 상환 알림 켜기, 끄기. 서버가 저장한 값을 돌려준다 */
export async function updateAlertSettings(body: AlertSettingsUpdate): Promise<AlertSettingsUpdate> {
  if (USE_MOCK) return mockCall((flags) => mockUpdateAlertSettings(body, flags));
  return request<AlertSettingsUpdate>('/me/alert-settings', { method: 'PUT', body });
}

export const noticeKeys = {
  all: ['notice'] as const,
  /** 알림함 목록과 안 읽은 수 모두(읽음이 바뀌면 같이 새로 읽는다) */
  inbox: ['notice', 'inbox'] as const,
  inboxLists: ['notice', 'inbox', 'list'] as const,
  inboxList: (category: InboxCategory) => ['notice', 'inbox', 'list', category] as const,
  unreadCount: ['notice', 'inbox', 'unreadCount'] as const,
  /** 알림 하나 읽음(API-NTF-03) */
  readNotice: ['notice', 'readNotice'] as const,
  alertSettings: ['notice', 'alertSettings'] as const,
  /** 상환 알림 저장(API-NTF-06). F10a 와 F10h 가 서로의 저장 중을 안다 */
  saveAlertSettings: ['notice', 'saveAlertSettings'] as const,
};

/** 상환 알림 설정. 인터넷이 끊겨도 읽기를 시작해 실패(「불러오지 못했어요」)까지 간다(networkMode always, 멈춰 기다리지 않음) */
export function useAlertSettings() {
  return useQuery({ queryKey: noticeKeys.alertSettings, queryFn: getAlertSettings, networkMode: 'always' });
}

/** 지금 저장하고 있는 값(어느 화면에서 눌렀든). 저장 중이 아니면 null */
export function useSavingRepaymentAlert(): boolean | null {
  const saving = useMutationState({
    filters: { mutationKey: noticeKeys.saveAlertSettings, status: 'pending' },
    select: (mutation) => (mutation.state.variables as AlertSettingsUpdate | undefined)?.repaymentAlertEnabled ?? null,
  });
  return saving.at(-1) ?? null;
}

type AlertSaveResult = {
  /** 저장됨. 서버가 돌려준 값 */
  onSaved?: (enabled: boolean) => void;
  onFailed?: () => void;
};

/**
 * 상환 알림 바꾸기. 되면 서버가 돌려준 값으로 설정을 바꾸고 다시 읽는다(화면은 저장하는 동안 스위치를 잠근다).
 * - 값을 넣기 전에 진행 중인 설정 읽기를 멈춘다. 저장 전에 보낸 읽기가 늦게 와서 저장한 값을 덮지 않게 한다
 * - 실패해도 다시 읽어 서버 값과 맞춘다
 * - 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 응답을 버린다
 * - 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거치게 한다(networkMode always)
 * - 저장하는 동안 화면을 떠나도 결과(onSaved, onFailed)를 알린다. 세션이 바뀌었으면 알리지 않는다
 * - 저장은 한 번에 하나. 다른 화면에서 누른 것이 아직 저장 중이면(같은 순간 두 번 누름 포함) 새로 보내지 않는다
 */
export function useUpdateAlertSettings({ onSaved, onFailed }: AlertSaveResult = {}) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: noticeKeys.saveAlertSettings,
    mutationFn: updateAlertSettings,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: async (saved, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      await queryClient.cancelQueries({ queryKey: noticeKeys.alertSettings });
      // 멈추기를 기다리는 사이에 로그아웃했을 수 있어 한 번 더 본다
      if (sent?.generation !== sessionGeneration()) return;
      queryClient.setQueryData<AlertSettings>(noticeKeys.alertSettings, (settings) =>
        settings ? { ...settings, repaymentAlertEnabled: saved.repaymentAlertEnabled } : settings,
      );
      onSaved?.(saved.repaymentAlertEnabled);
    },
    onError: (_error, _body, sent) => {
      if (sent?.generation === sessionGeneration()) onFailed?.();
    },
    onSettled: (_saved, _error, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      void queryClient.invalidateQueries({ queryKey: noticeKeys.alertSettings });
    },
  });
  return (body: AlertSettingsUpdate) => {
    if (queryClient.isMutating({ mutationKey: noticeKeys.saveAlertSettings }) > 0) return;
    mutate(body);
  };
}

// ─── 알림함 (API-NTF-01~04) ─────────────────────────────

/**
 * 한 칩의 알림 목록. 다음 페이지는 fetchNextPage 로 잇는다.
 * 알림은 언제든 새로 오므로 열 때마다 다시 읽고, 인터넷이 끊겨도 읽기를 시작해 실패(a1)까지 간다(networkMode always)
 */
export function useInbox(category: InboxCategory, enabled = true) {
  return useInfiniteQuery({
    queryKey: noticeKeys.inboxList(category),
    queryFn: ({ pageParam }) => getInbox({ category, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled,
    networkMode: 'always',
    refetchOnMount: 'always',
  });
}

/** 안 읽은 수(홈 종, 알림함 말풍선). 못 읽으면 data 가 없고, 종은 숫자만 빠진다. 앱이 앞으로 돌아오면 기본 30초(staleTime)를 기다리지 않고 늘 다시 읽는다 */
export function useUnreadCount() {
  return useQuery({
    queryKey: noticeKeys.unreadCount,
    queryFn: getUnreadCount,
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
}

const countReadAt = (client: QueryClient) => client.getQueryState(noticeKeys.unreadCount)?.dataUpdatedAt;
const countFailures = (client: QueryClient) => client.getQueryState(noticeKeys.unreadCount)?.errorUpdateCount ?? 0;
/** 틀릴 수 있는 안 읽은 수를 읽은 때. 다시 읽던 것을 다음 읽음이 멈춰도, 그 읽음이 이어서 알 수 있게 둔다 */
const doubtfulCountAt = new WeakMap<QueryClient, number | undefined>();

/** 읽음을 보낼 때 적어 두는 것: 계정, 서버가 읽음으로 바꿀 알림인지, 그때의 안 읽은 수를 읽은 때 */
const readSent = (client: QueryClient, isRead: (notice: Notice) => boolean) => ({ generation: sessionGeneration(), isRead, countAt: countReadAt(client) });

/**
 * 서버가 읽음으로 바꾼 뒤 목록의 점과 안 읽은 수를 고치고, 둘 다 다시 읽는다.
 * - 읽음 전에 보낸 읽기(이어 읽기 포함)가 늦게 와서 점을 되살리지 않게 먼저 멈춘다. 그 사이 계정이 바뀌었으면 false
 * - 수를 고칠 때는 읽은 때를 그대로 두어, 같이 보낸 다른 읽음도 뺄 수 있게 한다
 * - 보낸 뒤 새로 읽은 수는 이 읽음을 이미 뺀 수인지 알 수 없어 손대지 않고 다시 읽는다. 그것도 실패하면 틀릴 수 있는 수를 버린다(화면은 목록만 보고 말한다).
 *   다음 읽음이 다시 읽기를 멈춘 것은 실패가 아니다. 그 읽음이 다시 읽고, 실패하면 버린다
 * - 마지막으로 읽지 못한 수는 빼지 않고 다시 읽기만 한다. 값을 넣으면 성공으로 바뀌어 옛 수가 잠깐 다시 보인다
 */
async function applyRead(client: QueryClient, sent: ReturnType<typeof readSent>, countNow: (count: UnreadCount) => UnreadCount): Promise<boolean> {
  if (sent.generation !== sessionGeneration()) return false;
  await client.cancelQueries({ queryKey: noticeKeys.inbox });
  if (sent.generation !== sessionGeneration()) return false;
  client.setQueriesData<InfiniteData<InboxPage>>({ queryKey: noticeKeys.inboxLists }, (list) =>
    list && {
      ...list,
      pages: list.pages.map((page) => ({
        ...page,
        groups: page.groups.map((group) => ({ ...group, items: group.items.map((notice) => (sent.isRead(notice) ? { ...notice, read: true } : notice)) })),
      })),
    },
  );
  const countAt = countReadAt(client);
  const countFailed = client.getQueryState(noticeKeys.unreadCount)?.status === 'error';
  if (countAt === sent.countAt) client.setQueryData<UnreadCount>(noticeKeys.unreadCount, (count) => (count && !countFailed ? countNow(count) : undefined), { updatedAt: countAt });
  else doubtfulCountAt.set(client, countAt);
  const failures = countFailures(client);
  void client.invalidateQueries({ queryKey: noticeKeys.inboxLists });
  void client.invalidateQueries({ queryKey: noticeKeys.unreadCount }).then(() => {
    if (sent.generation !== sessionGeneration() || countFailures(client) === failures) return;
    if (countReadAt(client) === countAt && doubtfulCountAt.get(client) === countAt) void client.resetQueries({ queryKey: noticeKeys.unreadCount });
  });
  return true;
}

/**
 * 알림 하나 읽음. 화면은 결과를 기다리지 않고, 실패해도 알리지 않는다(다음에 열 때 점이 그대로 있다). 화면을 떠나도 끝까지 보낸다.
 * 이미 읽은 알림과 보내고 있는 알림은 다시 보내지 않는다
 */
export function useReadNotice() {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: noticeKeys.readNotice,
    mutationFn: (notice: Notice) => readNotice(notice.notificationId),
    networkMode: 'always',
    onMutate: ({ notificationId }) => readSent(queryClient, (notice) => notice.notificationId === notificationId),
    onSuccess: (_done, notice, sent) => applyRead(queryClient, sent, (count) => countAfterRead(count, notice)),
  });
  return (notice: Notice) => {
    const sending = queryClient.isMutating({ mutationKey: noticeKeys.readNotice, predicate: ({ state }) => (state.variables as Notice | undefined)?.notificationId === notice.notificationId });
    if (!notice.read && sending === 0) mutate(notice);
  };
}

/** 모두 읽음. 고른 칩만 바꾸고(전체면 내 계정 알림까지), 성공한 뒤에만 점을 지운다. 계정이 바뀌었으면 결과를 버린다 */
export function useReadAllNotices({ onDone, onFailed }: { onDone: (sent: ReadAllRequest) => void; onFailed: () => void }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: readAllNotices,
    networkMode: 'always',
    onMutate: ({ category }) => {
      const lists = queryClient.getQueriesData<InfiniteData<InboxPage>>({ queryKey: noticeKeys.inboxLists });
      const inView = (notice: Notice) => category === 'ALL' || notice.category === category;
      const seen = lists.flatMap(([, list]) => noticesOf(list?.pages ?? [])).filter(inView);
      const ids = new Set(seen.map((notice) => notice.notificationId));
      // 그 사이 이어 읽은 옛 페이지도 읽음이 된다. 보낼 때 본 가장 최근 알림보다 뒤에 온 것만 새 알림으로 보고 안 읽음으로 둔다
      const newestAt = Math.max(...seen.map((notice) => Date.parse(notice.createdAt)));
      return readSent(queryClient, (notice) => inView(notice) && (ids.has(notice.notificationId) || Date.parse(notice.createdAt) <= newestAt));
    },
    onSuccess: async (_done, body, sent) => {
      if (await applyRead(queryClient, sent, (count) => countAfterReadAll(count, body.category))) onDone(body);
    },
    onError: (_error, _body, sent) => {
      if (sent?.generation === sessionGeneration()) onFailed();
    },
  });
}
