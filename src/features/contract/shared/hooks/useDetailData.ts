// 약속 상세(F5a, F5c)가 같이 읽는 값: 회차(API-TR-03), 문서 목록(API-DOC-02), 연체면 날짜 알림(API-TR-10), 그리고 그릴 값(domain/contractDetail), 주인 탁유진
// 갚기 결과를 기다리는 동안(pendingRepayment)만 회차를 5초마다 다시 읽는다(실시간 소식이 끊길 때 대비, src/api/MISSING.md).
// 결과가 나오면(확인 중이 사라지면) 약속 상세, 홈 목록과 요약, 문서 목록을 다시 읽는다(남은 횟수, 할 일, 새 영수증이 바뀐다).
// 방금 낸 회차의 영수증 번호가 아직 비어 있으면 3초마다 10번까지 회차를 더 읽고, 번호가 오면 문서 목록을 다시 읽는다(detailPoll).
// 빌린 사람(F5c)은 들어왔을 때 가장 늦게 낸 회차의 영수증 번호가 비어 있어도 같은 한도로 기다린다(갚기 s4 에서 상세로 온 때, PR #69 진성민).
// 화면이 보이지 않거나 볼 수 없음(404, 403)이면 다시 읽기를 멈춘다. 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always).
// 회차 다시 읽기가 볼 수 없음으로 끝나면 예전 data 가 남아 있어도 blocked 로 돌려준다(화면은 a2 를 먼저 그린다).
// 날짜 알림은 밀린 회차가 있을 때만 읽고, 읽는 중이거나 못 읽어도 약속 상세를 막지 않는다(연체 타일 글만 달라짐, domain/overdue overdueTile).
// 한 번도 못 읽었으면 상태 타일 아래 「갚을 날 알림을 불러오지 못했어요」와 「다시 불러오기」(notesRetry, PR #124 리뷰). 읽은 값이 있으면 다시 읽기가 실패해도
// 그 값을 그대로 둔다(회차, 기억한 답과 같음). 볼 수 없음(403, 404)은 다시 읽어도 같아 알리지 않고, a2 는 지금처럼 회차 읽기가 정한다.
// 알림과 답은 실시간 신호로 오지 않아(F-TR-10) 화면이 보일 때마다 새로 읽는다(useRereadOnFocus, F8b, F8d 도 같이 씀).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { contractKeys, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments } from '@/api/document';
import { appToday, overdueKeys, useOverdueNotes } from '@/api/repay';
import { cannotSeeError } from '@/domain/cannotSee';
import { signedByMe } from '@/domain/changeSigned';
import {
  changeQuotaText,
  changeTile,
  confirmingInstallmentId,
  confirmingTile,
  contractDocumentNote,
  currentContractDocument,
  detailCard,
  detailHeadline,
  isPayDayToday,
  ledgerRows,
  nextDue,
  peerCall,
  type StateTileView,
} from '@/domain/contractDetail';
import { installmentBarNotes } from '@/domain/moneyIn';
import { overdueTile } from '@/domain/overdue';
import type { Contract, InstallmentList } from '@/types';

import { detailPollMs, paidReceiptWaitId, receiptArrived, receiptMissing, receiptWaitOver, type DetailRead } from './detailPoll';
import { useRereadOnFocus } from './useRereadOnFocus';

/** 회차 읽기의 마지막 결과. 읽기가 실패해도 예전 data 는 남으므로 상태(status)를 먼저 본다 */
function readOf(state: { status: string; error: unknown }): DetailRead {
  if (state.status !== 'error') return 'ok';
  return cannotSeeError(state.error) ? 'cannotSee' : 'failed';
}

/** 확인 중이 끝나 영수증 번호를 기다리는 회차와, 그때까지 회차를 읽은 횟수(다시 읽기 한도는 이 뒤로 센다) */
type ReceiptWait = { installmentId: number; readsBefore: number };

/** 연 기다리기가 아직 이어지는지. 끝났으면 null(회차 읽기의 지금 상태로 본다) */
function activeWait(
  opened: ReceiptWait | null,
  state: { status: string; error: unknown; data?: InstallmentList; dataUpdateCount: number } | undefined,
): ReceiptWait | null {
  if (!opened || !state) return opened;
  const over = receiptWaitOver({
    installments: state.data?.installments,
    waitingId: opened.installmentId,
    tries: state.dataUpdateCount - opened.readsBefore,
    read: readOf(state),
  });
  return over ? null : opened;
}

export function useDetailData(contract: Contract) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { contractId } = contract;
  // 마지막으로 연 영수증 기다리기. 끝났는지는 그릴 때마다 본다(아래 wait)
  const [opened, setOpened] = useState<ReceiptWait | null>(null);
  // 지금 기다리는 회차: 번호가 왔거나 한도에 닿았거나 읽기가 실패하면 놓는다(같은 화면에서 이어 낸 다음 회차를 기다릴 수 있게, PR #69 코드래빗)
  const wait = activeWait(opened, queryClient.getQueryState<InstallmentList>(contractKeys.installments(contractId)));
  const installments = useInstallments(contractId, {
    refetchInterval: (query) =>
      detailPollMs({
        focused,
        read: readOf(query.state),
        pending: query.state.data?.pendingRepayment,
        installments: query.state.data?.installments,
        waitingId: wait?.installmentId ?? null,
        tries: wait ? query.state.dataUpdateCount - wait.readsBefore : 0,
      }),
    networkMode: 'always',
  });
  // 끝난 기다리기는 상태에서도 지운다. 읽기 실패로 끝난 뒤 다시 읽기가 성공해도 같은 회차를 또 기다리지 않게(PR #69 코드래빗).
  // 그리는 중에 고치는 방법(앞 그리기에서 온 값 맞추기)이고, 지금 값이 그 끝난 기다리기일 때만 지운다(같은 때 확인 중이 끝나 새로 연 기다리기는 남김)
  if (opened !== null && wait === null) {
    const over = opened;
    setOpened((now) => (now === over ? null : now));
  }
  // 회차를 읽을 때마다(같은 값이어도) 다시 그려 한도를 바로 본다
  void installments.dataUpdatedAt;
  const documents = useContractDocuments(contractId);
  const list = installments.data;
  const role = contract.me;
  const peerName = contract.peer?.name ?? null;
  const today = appToday(undefined, contractId);
  const confirmingId = confirmingInstallmentId(list?.pendingRepayment);
  const confirming = confirmingId !== null;
  const late = list?.installments.some((item) => item.status === 'OVERDUE') ?? false;
  const notes = useOverdueNotes(contractId, { enabled: late });
  // 연체가 아니면 읽기가 꺼져 있어 요청이 나가지 않는다
  const rereadNotes = useRereadOnFocus(overdueKeys.notes, contractId);
  // 값 없이 다시 읽는 동안 쿼리는 오류를 지우고 처음 읽는 상태가 된다. 그동안에도 「다시 불러오기」 자리가 사라지지 않게 마지막 결과를 둔다
  const [notesFailed, setNotesFailed] = useState(false);
  const notesFailedNow = notes.isPending ? notesFailed : !notes.data && !cannotSeeError(notes.error);
  if (notesFailedNow !== notesFailed) setNotesFailed(notesFailedNow);

  /** 이미 기다린 회차(한도에 닿은 뒤 같은 회차로 또 읽지 않게) */
  const waited = useRef(new Set<number>());
  /** 기다리기를 열었는데 영수증 번호가 아직 오지 않은 회차. 기다리기가 끝나도(한도) 남겨, 번호가 늦게 오면 문서 목록을 한 번 다시 읽는다 */
  const receiptDue = useRef(new Set<number>());

  // 확인 중이 끝나면 함께 바뀌는 값들을 다시 읽고, 방금 낸 회차의 영수증 번호를 기다린다
  const lastConfirming = useRef(confirmingId);
  useEffect(() => {
    const was = lastConfirming.current;
    lastConfirming.current = confirmingId;
    if (was === null || confirmingId !== null) return;
    void queryClient.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
    void queryClient.invalidateQueries({ queryKey: contractKeys.lists });
    void queryClient.invalidateQueries({ queryKey: [...contractKeys.all, 'summary'] });
    void queryClient.invalidateQueries({ queryKey: [...contractKeys.all, 'calendar'] });
    void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
    waited.current.add(was);
    if (receiptMissing(queryClient.getQueryData<InstallmentList>(contractKeys.installments(contractId))?.installments, was)) receiptDue.current.add(was);
    setOpened({ installmentId: was, readsBefore: queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0 });
  }, [confirmingId, contractId, queryClient]);

  // 빌린 사람: 가장 늦게 낸 회차의 영수증 번호가 아직 없으면 같은 한도로 기다린다(한 회차에 한 번)
  useEffect(() => {
    if (wait !== null || confirmingId !== null) return;
    const id = paidReceiptWaitId(list?.installments, role, waited.current);
    if (id === null) return;
    waited.current.add(id);
    receiptDue.current.add(id);
    setOpened({ installmentId: id, readsBefore: queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0 });
  }, [list, wait, confirmingId, role, contractId, queryClient]);

  // 기다리던 영수증 번호가 오면 문서 목록을 한 번 다시 읽는다(영수증 화면이 목록에서 그 회차 영수증을 찾는다).
  // 한도에 닿아 기다리기가 끝난 뒤 늦게 온 번호도 같다(PR #69 코드래빗)
  useEffect(() => {
    if (!list) return;
    let arrived = false;
    for (const id of receiptDue.current) {
      if (!receiptArrived(list.installments, id)) continue;
      receiptDue.current.delete(id);
      arrived = true;
    }
    if (arrived) void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
  }, [list, contractId, queryClient]);

  // 새 차용증 판 번호를 여기서는 몰라 서버의 할 일(myAction)로만 안다
  const signed = signedByMe(contract, null);
  const view = useMemo(() => {
    if (!list) return null;
    const tiles = [
      confirmingTile(list, role, peerName),
      changeTile(contract.pendingChange, role, peerName, signed),
      overdueTile(notes.data?.items, list, role, peerName),
    ].filter((tile): tile is StateTileView => tile !== null);
    const document = currentContractDocument(documents.data?.items ?? []);
    return {
      tiles,
      card: detailCard(list, role, today),
      // 빌린 사람 카드는 막대 아래 회차 이름과 금액(12.20 F6a s1 2308:209~212, F6g 2339:1260~1262). 빌려준 사람(F5a)은 막대만
      barNotes: role === 'borrower' ? installmentBarNotes(list.installments) : null,
      headline: detailHeadline(list, role, today),
      payDay: isPayDayToday(list, role, today),
      // 빌린 사람의 한 번에 갚는 약속은 「한 번에」, 「한 번에 갚기」(12.20 F6b s1). 이번 차례가 오늘이면 원장에 「오늘」(F6a s1 2308:235)
      next: nextDue(list.installments, today, role),
      rows: ledgerRows(list, role, today),
      quota: role === 'borrower' ? changeQuotaText(contract.changeLimits) : null,
      documentNote: contractDocumentNote(document),
      documentNo: document?.docNo ?? contract.contractNo,
      late,
    };
  }, [list, role, peerName, today, signed, late, contract.pendingChange, contract.changeLimits, contract.contractNo, documents.data, notes.data]);

  return {
    installments,
    /** 볼 수 없음(403, 404) 오류. 있으면 화면은 예전 data 로 그리지 않고 a2 를 먼저 보인다 */
    blocked: installments.isError && cannotSeeError(installments.error) ? installments.error : null,
    view,
    role,
    peerName,
    peer: peerCall(peerName),
    today,
    confirming,
    /** 날짜 알림(API-TR-10)을 지금 새로 읽는다. 같은 화면 안 구역에서 상세로 돌아올 때 */
    rereadNotes,
    /** 연체인데 날짜 알림을 한 번도 못 읽었을 때의 「다시 불러오기」. 아니면 null */
    notesRetry: late && notesFailedNow ? { onRetry: () => void notes.refetch(), retrying: notes.isFetching } : null,
  };
}
