// 서버가 PDF 를 만드는 중(문서 상세 API-DOC-03 status GENERATING)일 때 다시 읽기, 주인 탁유진(4.5.1, 한도는 PR #83 코드래빗)
// 영수증(useReceiptPdf), 완납 확인서와 거래 내역 증명서(done/shared/hooks/usePaidOffDocs)가 이 규칙 하나를 같이 쓴다. 실시간 알림 RT-09 전.
// 화면이 보일 때만 3초마다, 한 번에 10번(약 30초, 확인서 기다리기 CLOSED_POLL_LIMIT 과 같은 한도)까지 읽고, 읽기가 실패하면(인터넷 끊김, 5xx) 바로 멈춘다.
// 멈추면 making 이 false 라 버튼이 평소 「PDF 저장」으로 풀린다. 누르면 화면이 문서를 다시 읽고, 아직 만드는 중이면 restart 로 다시 10번까지 읽는다.
// 실시간 신호가 끊기거나 서버가 끝내 만들지 못해도 끝없이 읽거나 버튼이 잠긴 채 남지 않게 한다.

import { hashKey, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { DocumentItem } from '@/types';

import { pdfMaking } from './pdfMaking';

/** PDF 만드는 중 다시 읽기 간격 */
export const GENERATING_POLL_MS = 3_000;

type Read = { data?: { document: Pick<DocumentItem, 'status'> }; status: string; dataUpdateCount: number };

export type PdfMaking = {
  /** 문서 읽기의 refetchInterval 에 넣을 값. 멈추면 false */
  interval: (focused: boolean, state: Read) => number | false;
  /** 버튼을 「PDF 만드는 중」으로 둔다(만드는 중이고 아직 다시 읽는 동안) */
  making: (query: { data: Read['data']; isError: boolean; dataUpdatedAt: number }) => boolean;
  /** 지금부터 다시 10번까지 읽는다 */
  restart: () => void;
};

/** queryKey: 그 문서의 읽기 이름. 문서가 바뀌면 새로 센다 */
export function usePdfMaking(queryKey: readonly unknown[]): PdfMaking {
  const client = useQueryClient();
  const hash = hashKey(queryKey);
  const count = () => client.getQueryState(queryKey)?.dataUpdateCount ?? 0;
  /** 이번에 세기 시작한 때까지 성공한 읽기 횟수 */
  const [round, setRound] = useState(() => ({ hash, start: count() }));
  const now = round.hash === hash ? round : { hash, start: count() };
  if (now !== round) setRound(now);
  return {
    interval: (focused, state) =>
      focused && pdfMaking({ status: state.data?.document.status, failed: state.status === 'error', tries: state.dataUpdateCount - now.start }) ? GENERATING_POLL_MS : false,
    // dataUpdatedAt 은 부르는 쪽이 꼭 읽게 받는다: 같은 값이 와도 읽을 때마다 다시 그려 한도에 닿은 순간 버튼이 풀린다
    making: (query) => query.dataUpdatedAt > 0 && pdfMaking({ status: query.data?.document.status, failed: query.isError, tries: count() - now.start }),
    restart: () => setRound({ hash, start: count() }),
  };
}
