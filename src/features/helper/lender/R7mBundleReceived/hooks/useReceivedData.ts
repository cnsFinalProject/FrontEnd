// 7m 이 읽는 값과 화면 고르기. 주인 탁유진(18번)
// 약속 상세(API-CTR-02)의 열린 요청이 먼저다. 열린 요청에서 사라지면 변경 이력(API-CTR-33)에서 끝난 요청을 찾는다.
// 수락한 뒤에는 문서 목록(API-DOC-02)에서 새 차용증의 번호와 판을 읽는다. 목록에 아직 없으면 수락 응답의 값을 쓴다.
// 요청이 열려 있고 화면이 보이는 동안 5초마다 약속을 다시 읽는다(실시간 연결 전, 7k 와 같음). 답이나 서명을 보내는 동안은 쉰다.
// 묶음 상태(API-CTR-37)와 다른 분의 값은 읽지 않는다.

import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { receivedNow, useAnswerSending, useAnswerUnread, useChangeHistory, useNewDocument } from '@/api/change';
import { useContract } from '@/api/contract';
import { useContractDocuments } from '@/api/document';
import { useSignSending, useSignUnread } from '@/api/sign';
import { paperOf, paperVersionOf, pickChange, receivedView, signedByMe } from '@/domain/bundleReceived';
import { peerCall } from '@/domain/contractDetail';
import { parseDeadline } from '@/domain/remaining';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import type { ChangeRequest, Contract } from '@/types';
import { useNow } from '@/ui/useNow';

/** 남은 시간은 분까지만 보인다. 기한이 지난 것은 이 간격 안에 안다 */
const CLOCK_MS = 10_000;

export type ReceivedData = ReturnType<typeof useReceivedData>;

/** first 와 opened 는 주소에서 이 화면을 고를 때 읽은 약속과 요청(ReceivedChangeRoute) */
export function useReceivedData(contractId: number, first: Contract, opened: ChangeRequest) {
  const { changeId } = opened;
  const focused = useIsFocused();
  const clock = useNow(CLOCK_MS);
  const answering = useAnswerSending(contractId);
  const signing = useSignSending(contractId);
  const sending = answering || signing;
  const detailQuery = useContract(contractId, {
    networkMode: 'always',
    refetchInterval: (query) => (focused && !sending && query.state.data?.pendingChange?.changeId === changeId ? CONFIRMING_POLL_MS : false),
  });
  const detail = detailQuery.data ?? first;
  const pending = detail.pendingChange;
  const open = pending?.changeId === changeId;
  const history = useChangeHistory(open ? undefined : contractId);
  const pick = pickChange({ pending, wanted: changeId, history: history.data, reading: history.isFetching || detailQuery.isFetching });

  // 다시 읽는 사이와 나가는 동안에는 마지막에 본 요청을 그대로 그린다
  const [seen, setSeen] = useState(opened);
  if (pick.state === 'ready' && pick.change !== seen) setSeen(pick.change);
  const change = pick.state === 'ready' ? pick.change : seen;
  // 열린 요청에서 마지막에 본 상태. 수락했다가 취소한 것은 수락한 것이 아니다
  const [lastOpen, setLastOpen] = useState<ChangeRequest['status'] | null>(null);
  if (open && pending && pending.status !== lastOpen) setLastOpen(pending.status);
  const accepted = open ? pending?.status === 'ACCEPTED' : lastOpen === null ? change.signDueAt != null : lastOpen === 'ACCEPTED';

  const answered = useNewDocument(changeId);
  const documents = useContractDocuments(accepted ? contractId : undefined);
  const paper = accepted ? paperOf(documents.data, changeId, answered) : null;
  const paperVersion = accepted ? paperVersionOf(paper, detail.document) : null;
  const signed = signedByMe(detail, paperVersion);
  const view = pick.state === 'ready' ? receivedView(change, { signed, accepted }) : null;
  const signedAt = detail.document?.version === paperVersion ? detail.document?.signatures.find((one) => one.role === detail.myRole)?.signedAt : undefined;

  const answerUnread = useAnswerUnread(contractId, detailQuery.dataUpdatedAt);
  const signUnread = useSignUnread(contractId, detailQuery.dataUpdatedAt);
  /** 끝난 까닭을 이력에서 못 읽음 */
  const historyFailed = pick.state !== 'ready' && history.isError;
  const unread = answerUnread || signUnread || historyFailed;

  const now = receivedNow(contractId, clock);
  const expiresAt = parseDeadline(change.expiresAt);
  /** 답 기한이 이 화면에서 지남. 서버가 끝냈는지는 새로 읽어 안다 */
  const late = view === 'respond' && expiresAt !== null && now >= expiresAt;

  const { refetch: rereadDetail } = detailQuery;
  const { refetch: rereadHistory } = history;
  const { refetch: rereadPapers } = documents;
  useEffect(() => {
    if (late) void rereadDetail();
  }, [late, rereadDetail]);
  // 다른 화면에서 돌아오면 한 번 새로 읽는다. 처음 열 때는 갈래(ReceivedChangeRoute)가 막 읽었다
  const visited = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (visited.current) void rereadDetail();
      visited.current = true;
    }, [rereadDetail]),
  );
  const reread = useCallback(() => {
    void rereadDetail();
    if (historyFailed) void rereadHistory();
  }, [historyFailed, rereadDetail, rereadHistory]);

  return {
    contractId,
    detail,
    change,
    /** 그릴 화면. 끝난 까닭을 읽는 중이거나 요청을 못 찾았으면 null */
    view,
    /** 요청을 어디서도 못 찾음(약속 상세로 나간다) */
    missing: pick.state === 'none' && !historyFailed,
    accepted,
    paper,
    paperVersion,
    signedAt,
    papersFailed: paperVersion === null && documents.isError,
    papersReading: documents.isFetching,
    rereadPapers,
    limits: detail.changeLimits ?? null,
    /** 「하린님」 */
    call: peerCall(detail.peer?.name),
    peerName: detail.peer?.name ?? '상대',
    now,
    late,
    sending,
    unread,
    reading: detailQuery.isFetching || history.isFetching,
    reread,
  };
}
