// 갚은 돈 들어옴(F5b, F6e)이 읽는 값: 회차(API-TR-03), 문서 목록(API-DOC-02), 영수증 문서(API-DOC-03), 그리고 그릴 값(domain/moneyIn). 주인 탁유진
// 이번에 받은 회차는 PAID 중 받은 시각이 가장 늦은 것(latestPaid). 그 회차의 영수증은 receiptDocumentId 로 DOC-03 을 먼저 읽고, 없으면 목록에서 찾는다.
// 영수증이 아직 없으면(입금 확인 뒤 서버가 늦게 만들 때) 화면이 보이는 동안만 3초마다 회차, 문서 목록, 영수증 문서를 다시 읽는다(실시간 소식이 끊길 때 대비).
// 다시 읽기는 이 화면을 연 뒤 10번(약 30초)까지이고, 읽기가 하나라도 실패하면(403, 404 포함) 바로 멈춘다(domain receiptPollOn).
// 회차나 문서 목록 읽기가 볼 수 없음(403, 404, 본문 코드 없는 HTTP_403, HTTP_404 포함, domain/cannotSee)으로 실패하면
// 예전 data 가 남아 있어도 blocked 로 돌려준다(화면은 a2 를 먼저 그린다).
// 회차는 화면에 들어올 때마다 꼭 새로 읽고(refetchOnMount always), 이 화면을 연 뒤 받은 회차로만 이번에 받은 회차와 「받은 회차 없음」을 정한다.
//   전역 staleTime(30초) 안에 약속 상세에서 넘어와도 옛 캐시로 이전 입금을 보이거나 새 입금을 놓쳐 상세로 가지 않게 한다(PR #65 코드래빗).
//   새로 읽기 전에는 빈 틀, 새로 읽기가 실패하면 a1(옛 금액을 두지 않음). 한 번 새로 받은 뒤 다시 읽기가 실패하면 그대로 둔다.
// 새로 받은 회차가 모두 다 받음(PAID)인데 약속이 아직 상환 중(REPAYING)이면, 완납(COMPLETED)이 될 때까지 화면이 보이는 동안만 3초마다 약속(API-CTR-02)을 다시 읽는다.
//   서버가 마지막 회차를 PAID 로 한 뒤 따로(EVT-09) 약속을 바꾸기 때문이다(PR #65 진성민). 알약 「완납」은 약속 상태 그대로이고(앱이 정하지 않음),
//   이 화면을 연 뒤 10번(약 30초)까지 읽고, 약속 읽기가 실패하면(볼 수 없음 포함) 바로 멈춘다(domain completePollOn). 읽은 약속은 화면 고르기(RoleRoute)와 같은 캐시다.
//   조건이 처음 맞는 순간에는 3초를 기다리지 않고 바로 한 번 읽는다(옛 REPAYING 캐시로 「0원 남음」에 「상환 중」이 보이는 틈을 줄임, PR #65 코드래빗).
// 「이 화면을 연 뒤 새로 받음」은 시각(dataUpdatedAt)이 아니라 성공 횟수(dataUpdateCount)가 연 때보다 늘었는지로 본다
//   (캐시를 넣은 때와 다시 읽기가 성공한 때가 같은 밀리초면 시각이 같아 빈 틀에 머물 수 있어서, PR #65 코드래빗).
// 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { contractKeys, useContract, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments, useDocument } from '@/api/document';
import { appToday } from '@/api/repay';
import { cannotSeeError, firstCannotSee } from '@/domain/cannotSee';
import { nextDue, peerCall } from '@/domain/contractDetail';
import {
  COMPLETE_POLL_MS,
  completePollOn,
  latestPaid,
  moneyInCard,
  moneyInReceipt,
  moneyInView,
  receiptPollOn,
  splitBarNotes,
  splitNote,
  type ReceiptDetailRead,
} from '@/domain/moneyIn';
import type { Contract, DocumentList, InstallmentList } from '@/types';

/** 영수증을 기다리는 동안 다시 읽기 간격 */
export const RECEIPT_POLL_MS = 3_000;

/** 영수증 문서(API-DOC-03) 읽기가 실패했는지, 볼 수 없음인지 */
function detailRead(state: { status: string; error: unknown } | undefined): ReceiptDetailRead {
  if (state?.status !== 'error') return 'ok';
  return cannotSeeError(state.error) ? 'cannotSee' : 'failed';
}

export function useMoneyInData(contract: Contract) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const { contractId } = contract;
  // 이 화면을 열 때까지 회차를 읽은(성공한) 횟수. 이보다 늘어야 이 화면을 연 뒤 새로 받은 회차로 판단하고, 다시 읽기 한도도 이 뒤로 센다
  const [readsBefore] = useState(() => queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0);
  // 이 화면을 열 때까지 약속을 읽은 횟수. 완납 기다리기 한도는 이 뒤로 센다
  const [contractReadsBefore] = useState(() => queryClient.getQueryState(contractKeys.detail(contractId))?.dataUpdateCount ?? 0);

  // 세 읽기가 같은 판정을 쓰도록 캐시에서 함께 본다(다시 읽기 간격은 읽기가 끝날 때마다 다시 정해진다).
  // 읽기가 실패해도 예전 data 는 남으므로 상태(status)를 먼저 본다
  const poll = () => {
    if (!focused) return false;
    const listState = queryClient.getQueryState<InstallmentList>(contractKeys.installments(contractId));
    const documentState = queryClient.getQueryState<DocumentList>(documentKeys.list(contractId));
    const paid = listState?.data ? latestPaid(listState.data.installments) : null;
    const detailState = paid?.receiptDocumentId != null ? queryClient.getQueryState(documentKeys.detail(paid.receiptDocumentId)) : undefined;
    const on = receiptPollOn({
      installments: listState?.data?.installments,
      documents: documentState?.data?.items,
      listFailed: listState?.status === 'error' || documentState?.status === 'error',
      detail: detailRead(detailState),
      tries: (listState?.dataUpdateCount ?? 0) - readsBefore,
    });
    return on ? RECEIPT_POLL_MS : false;
  };
  const installments = useInstallments(contractId, { refetchInterval: poll, networkMode: 'always', refetchOnMount: 'always' });
  const documents = useContractDocuments(contractId, { refetchInterval: poll });
  // 마지막 회차를 받았는데 약속이 아직 상환 중이면 완납으로 바뀔 때까지 약속을 다시 읽는다(새로 받은 회차로만 판단, 실패하면 멈춤)
  const completePoll = () => {
    if (!focused) return false;
    const contractState = queryClient.getQueryState<Contract>(contractKeys.detail(contractId));
    const listState = queryClient.getQueryState<InstallmentList>(contractKeys.installments(contractId));
    const on = completePollOn({
      status: contractState?.data?.status,
      installments: (listState?.dataUpdateCount ?? 0) > readsBefore ? listState?.data?.installments : undefined,
      contractFailed: contractState?.status === 'error',
      tries: (contractState?.dataUpdateCount ?? 0) - contractReadsBefore,
    });
    return on ? COMPLETE_POLL_MS : false;
  };
  const contractQuery = useContract(contractId, { refetchInterval: completePoll, networkMode: 'always' });
  // 옛 캐시(상세에서 30초 안에 넘어옴)로는 그리지도, 상세로 보내지도 않는다. 새로 읽기 전과 그 읽기가 실패한 동안은 undefined.
  // isFetchedAfterMount 를 읽어 두어 이 화면을 연 뒤 첫 읽기가 끝나면(받은 내용과 시각이 캐시와 같아도) 다시 그린다
  const fresh = installments.isFetchedAfterMount && (queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0) > readsBefore;
  const list = fresh ? installments.data : undefined;
  // 완납 기다리기 조건이 처음 맞는 순간 약속을 바로 한 번 읽는다. 그 뒤는 3초마다(completePoll), 한도와 실패하면 멈춤도 같다
  const completeNow =
    focused &&
    completePollOn({
      status: contract.status,
      installments: list?.installments,
      contractFailed: contractQuery.isError,
      tries: (queryClient.getQueryState(contractKeys.detail(contractId))?.dataUpdateCount ?? 0) - contractReadsBefore,
    });
  // 다시 읽은 약속이 앞과 같으면(서버가 아직 상환 중) 쿼리는 화면을 다시 그리지 않는다(같은 값은 알리지 않음).
  // 읽은 시각(dataUpdatedAt)을 읽어 두면 읽을 때마다 다시 그려, 한도(10번)에 닿은 순간 완납 기다리기(completeWaiting)를 풀고 지금 버튼으로 돌아간다
  void contractQuery.dataUpdatedAt;
  const { refetch: refetchContract } = contractQuery;
  useEffect(() => {
    if (completeNow) void refetchContract();
  }, [completeNow, refetchContract]);
  const item = list ? latestPaid(list.installments) : null;
  const receiptDetail = useDocument(item?.receiptDocumentId ?? undefined, { refetchInterval: poll });
  const today = appToday(undefined, contractId);
  const peerName = contract.peer?.name ?? null;

  const view = useMemo(() => {
    if (!list || !item) return null;
    const next = nextDue(list.installments, today);
    return {
      money: moneyInView(item, contract.peer),
      card: moneyInCard(list, contract.status, today),
      barNotes: splitBarNotes(list.installments),
      next,
      splitNote: splitNote(list.installments, next),
    };
  }, [list, item, today, contract.peer, contract.status]);

  const receipt = item ? moneyInReceipt(item, receiptDetail.data?.document, documents.data?.items) : null;
  // 회차나 문서 목록 다시 읽기가 볼 수 없음으로 실패하면(예전 data 가 있어도) 그 오류. 영수증 문서 하나의 404 는 여기 넣지 않는다
  const blocked = firstCannotSee([installments.error, documents.error]);

  return {
    installments,
    documents,
    /** 볼 수 없음(403, 404) 오류. 있으면 화면은 캐시로 그리지 않고 a2 를 먼저 보인다 */
    blocked,
    view,
    receipt,
    peerName,
    peer: peerCall(peerName),
    /** 이 화면을 연 뒤 새로 읽은 회차에 다 받은 회차가 없음(주소로 잘못 들어옴) → 약속 상세로 */
    nothingPaid: list !== undefined && item === null,
    /** 새로 읽은 회차가 모두 PAID 인데 완납(COMPLETED)을 기다리며 약속을 다시 읽는 중(한도에 닿거나 실패하면 false) */
    completeWaiting: completeNow,
  };
}
