// 실시간 소식을 받으면 무엇을 다시 읽을지 한 곳, 주인 탁유진 (4.1.5)
// 소식 종류(type)로 나누지 않고 그 약속을 그리는 읽기를 모두 다시 읽는다. 보고 있는 화면만 실제로 읽고 나머지는 다음에 열 때 읽는다(TanStack Query 무효화).
// 다시 읽지 않는 것과 까닭:
// - QR 값(connectKeys.qr): 읽을 때마다 새 QR 이 나와 상대가 찍던 것이 바뀐다
// - 협상 기록(negotiateKeys): 마지막 제안 번호가 열쇠에 있어 상세가 바뀌면 저절로 새로 읽는다
// - 서명할 원문과 지문, 새 차용증 원문, 열어 둔 문서와 PDF 주소: 읽거나 서명하던 글이 바뀌지 않게. 만드는 중이면 화면이 3초마다 읽는다.
//   다시 열 때는 늘 새로 읽는다(staleTime 0 이나 gcTime 0). 「대체됨」은 문서 목록의 값이라 소식으로 바뀐다
// - 도우미 설정과 기억한 답, 내 정보, 알림 설정, 기기에만 있는 표시: 약속 소식으로 바뀌지 않는다
// 표시된 초대(connectRefresh.ts)는 꺼진 읽기라 connectKeys.invite 를 무효화해도 부르지 않는다.

import type { QueryClient } from '@tanstack/react-query';

import { assistantKeys } from '@/api/assistant';
import { changeKeys } from '@/api/change';
import { connectKeys } from '@/api/connect';
import { contractKeys } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { fundKeys } from '@/api/fund';
import { noticeKeys } from '@/api/notice';
import { overdueKeys } from '@/api/repay';
import { isOldNews, readSignal } from '@/domain/realtime';
import { sessionGeneration } from '@/lib/session';
import type { Contract } from '@/types';

type Keys = readonly (readonly unknown[])[];

/** 그 약속 하나의 읽기 */
const keysOf = (contractId: number): Keys => [
  contractKeys.detail(contractId),
  contractKeys.installments(contractId),
  changeKeys.history(contractId),
  overdueKeys.notes(contractId),
  documentKeys.list(contractId),
  fundKeys.transfers(contractId),
  connectKeys.invite(contractId),
];

/** 여러 약속을 한데 그리는 읽기: 목록, 홈 금액 요약, 캘린더, 묶음 요청, 도우미의 마지막 실행 */
const SHARED_KEYS: Keys = [contractKeys.lists, [...contractKeys.all, 'summary'], [...contractKeys.all, 'calendar'], [...contractKeys.all, 'changeBatch'], assistantKeys.latest];

/** 이어졌을 때(처음, 다시) 읽을 것: 위의 것을 모든 약속에 */
const ALL_KEYS: Keys = [contractKeys.all, [...documentKeys.all, 'contract'], [...fundKeys.all, 'transfers'], [...connectKeys.all, 'invite'], assistantKeys.latest, noticeKeys.inbox];

/** 짧은 사이 여러 소식이 와도 한 번만 읽게 모으는 시간 */
const GATHER_MS = 300;
/** 보내는 중인 요청(제안, 서명, 답 등)이 있으면 끝날 때까지 미룬다. 끝을 알 수 없는 요청(카카오 창)에 막히지 않게 여기까지만 */
const HOLD_LIMIT_MS = 20_000;

/** 받은 소식을 모았다가 화면이 읽는 값을 다시 읽게 한다. 앱에 하나(RealtimeWatcher) */
export function createReread(queryClient: QueryClient) {
  /** 약속마다 모은 소식의 version */
  const news = new Map<number, (number | null)[]>();
  let all = false;
  let held = 0;
  let away = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function gather(): void {
    if (!away) timer ??= setTimeout(flush, GATHER_MS);
  }

  function flush(): void {
    timer = undefined;
    if (queryClient.isMutating() > 0 && held < HOLD_LIMIT_MS) {
      held += GATHER_MS;
      return gather();
    }
    const fresh = [...news].filter(([id, versions]) => !isOldNews(versions, queryClient.getQueryData<Contract>(contractKeys.detail(id))?.version));
    const keys = all ? ALL_KEYS : [...fresh.flatMap(([id]) => keysOf(id)), ...(fresh.length > 0 ? SHARED_KEYS : []), noticeKeys.inbox];
    drop();
    for (const queryKey of keys) void reread(queryClient, queryKey);
  }

  /** 모은 것을 버린다(로그아웃, 계정 바뀜) */
  function drop(): void {
    clearTimeout(timer);
    timer = undefined;
    news.clear();
    all = false;
    held = 0;
  }

  /** 앱이 뒤로 가면 모은 것을 두고 읽기만 멈췄다가, 앞으로 오면 읽는다. 버리면 돌아와서 연결이 안 이어질 때 옛 화면이 남는다(읽은 지 30초 안이면 앱이 앞으로 와도 다시 읽지 않음) */
  function setAway(next: boolean): void {
    away = next;
    if (away) {
      clearTimeout(timer);
      timer = undefined;
    } else if (all || news.size > 0) gather();
  }

  return {
    drop,
    setAway,
    /** 이어졌다. 끊긴 동안 놓친 소식이 있을 수 있어 보고 있는 것을 모두 다시 읽는다 */
    onReady: () => {
      all = true;
      gather();
    },
    onMessage: (body: string) => {
      const signal = readSignal(body);
      if (!signal) return;
      news.set(signal.contractId, [...(news.get(signal.contractId) ?? []), signal.version]);
      gather();
    },
  };
}

/** 다시 읽는다. 처음 읽는 중이던 것은 무효화해도 하던 읽기를 그대로 쓰는데, 그 답이 소식보다 앞선 값일 수 있어 끝난 뒤 한 번 더 읽는다 */
async function reread(queryClient: QueryClient, queryKey: readonly unknown[]): Promise<void> {
  const generation = sessionGeneration();
  const first = queryClient.getQueryCache().findAll({ queryKey, type: 'active', fetchStatus: 'fetching', predicate: ({ state }) => state.data === undefined });
  await queryClient.invalidateQueries({ queryKey });
  if (generation !== sessionGeneration()) return;
  for (const query of first) void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true });
}
