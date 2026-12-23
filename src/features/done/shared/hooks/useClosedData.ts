// 끝난 약속 화면(F9c, F9e)이 같이 읽는 것, 주인 탁유진(13번)
// 회차(API-TR-03), 문서 목록(API-DOC-02), 내 정보(API-USR, 아이디). 약속(API-CTR-02)은 주소 화면(DoneRoute)이 이미 읽어 넘긴다.
// 이름은 문서 목록의 서명 기록(signatureRecord, 역할마다 이름)을 먼저 쓰고, 없으면 상대(peer)와 내 정보 이름.
// 아이디는 상대 peer.loginId 와 내 정보 loginId(결정 12, MISSING.md). 내 정보 이름이 서명 기록의 내 이름과 다르면 내 아이디를 쓰지 않는다
// (목업에서 한 계정으로 두 역할을 보는 경우 남의 아이디를 붙이지 않게).
// 완납 확인서와 거래 내역 증명서가 아직 목록에 없으면(F9c b2, 서버가 만드는 중) 이 화면이 보일 때만 3초마다 목록을 다시 읽는다(결정 19).
//   다시 읽기는 한 번에 10번(약 30초)까지이고 읽기가 실패하면 바로 멈춘다(들어옴 receiptPollOn 과 같은 한도). 멈추면 기다림 타일이
//   「확인서가 아직 안 나왔어요」(실패면 「문서를 불러오지 못했어요」) + 「다시 불러오기」로 바뀌고, 누르면 바로 한 번 읽고 다시 10번까지 읽는다(docsWait).
// 다 낸 회차의 영수증 번호(receiptDocumentId)가 아직 없으면(마지막 회차 영수증이 늦게 옴) 회차도 같은 간격과 한도로 다시 읽는다
//   (약속 상세 detailPoll, 들어옴 useMoneyInData 와 같음). 완납인데 회차가 아직 안 낸 것으로 오면(서버 회차가 약속보다 늦음) 이것도 다시 읽는다.
//   이 화면을 열기 전에 읽어 둔 옛 회차는 주소 화면(DoneRoute)이 걸러 여기까지 오지 않는다. 멈춘 뒤에는 그 줄을 「영수증 ›」 없이 그대로 둔다(새 글 없음).
// 문서 목록 다시 읽기가 「볼 수 없음」으로 끝나면 새로 읽어 성공할 때까지 a2 를 유지한다(useSeenRead). 회차의 볼 수 없음은 주소 화면(DoneRoute)이 같은 규칙으로 막는다.
// 협상 종료(F9e b2)는 문서를 그리지 않으므로 문서 목록을 읽지 않는다(documents false).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';

import { contractKeys, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments } from '@/api/document';
import { useMe } from '@/api/user';
import { CLOSED_POLL_LIMIT, closedDocsOf, receiptsPending, unpaidLeft, type CertPerson, type DocWaitState } from '@/domain/closed';
import { cannotSeeError } from '@/domain/cannotSee';
import type { Contract, DocumentList, InstallmentList } from '@/types';

import { useSeenRead } from './useSeenRead';

/** 확인서가 나올 때까지 문서 목록 다시 읽기 간격(결정 19). 늦은 영수증을 기다리는 회차 다시 읽기도 같은 간격 */
export const DOCS_POLL_MS = 3_000;

type Options = {
  /** 회차를 읽는다(완납 약속만. 취소와 협상 종료는 돈이 오가지 않아 읽지 않음) */
  installments: boolean;
  /** 확인서와 증명서가 생길 때까지 문서 목록을 다시 읽는다(F9c, F9e 완납) */
  waitDocs: boolean;
  /** 문서 목록을 읽는다. 협상 종료(F9e b2)는 문서 판이 없어 false. 없으면 true */
  documents?: boolean;
};

const docsMissing = (list: DocumentList | undefined) => {
  if (!list) return false;
  const { payoff, certificate } = closedDocsOf(list.items);
  return !payoff || !certificate;
};

/** 다시 읽기 한 번(round)의 상태. 시작 = 그 round 를 시작할 때까지 성공한 읽기 횟수 */
function pollOn(state: { status: string; dataUpdateCount: number } | undefined, start: number, waiting: boolean): boolean {
  if (!state || !waiting || state.status === 'error') return false;
  return state.dataUpdateCount - start < CLOSED_POLL_LIMIT;
}

/** 회차를 더 기다린다: 늦은 영수증이나, 완납인데 아직 안 낸 것으로 온 회차 */
const listLate = (list: InstallmentList | undefined) => receiptsPending(list?.installments) || unpaidLeft(list?.installments);

export function useClosedData(contract: Contract, options: Options) {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const contractId = contract.contractId;
  const readDocuments = options.documents ?? true;
  const countOf = (key: readonly unknown[]) => queryClient.getQueryState(key)?.dataUpdateCount ?? 0;
  // 다시 읽기 한도는 이 화면을 연 뒤(또는 「다시 불러오기」를 누른 뒤) 성공한 읽기로 센다
  const [docsStart, setDocsStart] = useState(() => countOf(documentKeys.list(contractId)));
  const [listStart] = useState(() => countOf(contractKeys.installments(contractId)));

  const installments = useInstallments(options.installments ? contractId : undefined, {
    networkMode: 'always',
    refetchInterval: (query) => (pollOn(query.state, listStart, focused && listLate(query.state.data)) ? DOCS_POLL_MS : false),
  });
  const documents = useContractDocuments(readDocuments ? contractId : undefined, {
    refetchInterval: (query) => (pollOn(query.state, docsStart, options.waitDocs && focused && docsMissing(query.state.data)) ? DOCS_POLL_MS : false),
  });
  const me = useMe();
  // 다시 읽은 목록이 앞과 같으면(아직 확인서 없음) 쿼리는 화면을 다시 그리지 않을 수 있다. 읽은 시각(dataUpdatedAt)을 읽어 두어
  // 읽을 때마다 다시 그려, 한도(10번)에 닿은 순간 기다림 타일이 「…아직 안 나왔어요」로 바뀌게 한다(읽은 횟수는 캐시에서 본다)
  void documents.dataUpdatedAt;
  const docsState = queryClient.getQueryState<DocumentList>(documentKeys.list(contractId));
  const docsWaitState: DocWaitState =
    documents.isError ? 'failed' : pollOn(docsState, docsStart, true) ? 'waiting' : 'stopped';

  const signatures = documents.data?.signatureRecord?.signatures ?? [];
  const myName = signatures.find((item) => item.role === contract.myRole)?.name ?? me.data?.name ?? null;
  const peerName = signatures.find((item) => item.role !== contract.myRole)?.name ?? contract.peer?.name ?? null;
  const myLoginId = me.data && me.data.name === myName ? me.data.loginId : null;
  const mine: CertPerson = { name: myName ?? '', loginId: myLoginId };
  const theirs: CertPerson = { name: peerName ?? '', loginId: contract.peer?.loginId ?? null };
  const people = contract.me === 'lender' ? { lender: mine, borrower: theirs } : { lender: theirs, borrower: mine };

  const reads = [...(options.installments ? [installments] : []), ...(readDocuments ? [documents] : [])];
  /** 문서 목록이 볼 수 없음(403, 404)으로 끝났다. 있으면 예전 data 가 남아 있어도 a2 를 먼저 보이고, 새로 읽어 성공할 때까지 그대로다 */
  const { denied: blocked } = useSeenRead(documents, documentKeys.list(contractId));
  /** 읽기 실패(볼 수 없음이 아닌 것)이고 그릴 data 가 없음 → a1 */
  const failedRead = reads.find((query) => query.isError && query.data === undefined && !cannotSeeError(query.error));

  return {
    installments,
    documents,
    myName,
    peerName,
    people,
    blocked,
    failed: failedRead ? failedRead.error : null,
    ready: (!options.installments || installments.data !== undefined) && (!readDocuments || documents.data !== undefined),
    /**
     * 확인서, 증명서가 아직 목록에 없을 때 기다림 타일 상태(waiting, stopped, failed)와 「다시 불러오기」.
     * 다시 불러오기는 바로 한 번 읽고 한도를 새로 센다
     */
    docsWait: {
      state: docsWaitState,
      retry: () => {
        setDocsStart(countOf(documentKeys.list(contractId)));
        void documents.refetch();
      },
      retrying: documents.isFetching && docsWaitState !== 'waiting',
    },
    retry: () => {
      for (const query of reads) if (query.isError) void query.refetch();
      if (me.isError) void me.refetch();
    },
    retrying: reads.some((query) => query.isFetching),
  };
}
