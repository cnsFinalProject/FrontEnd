// F9e 차용증 원문, 예전 차용증 「보기 ›」(결정 6), 주인 탁유진(13번)
// 서명한 차용증 한 판(API-DOC-01 type=SIGNED, version)의 PDF 주소를 영수증 PDF 와 같은 순서로 연다(누를 때마다 새로 읽음, 주소는 5분짜리).
// 피그마 b3 차용증 보기 화면은 뒤로 미뤘다(결정 6). 송금 전에 취소된 약속(downloadable false)도 주소가 있으면 열어 보기만 한다.
// 토스트는 피그마에 없어 띄우지 않는다. 못 열면(만드는 중, 주소 없음, 읽기 실패, 창 막힘) F9e b5 알림창.
// 보관한 PDF 가 서명한 원문과 다르면(DOCUMENT_INTEGRITY_FAILED) 다시 받아도 같으므로 b5 대신 「다시 받기」가 없는 알림창(broken, 차용증 보기 F4n 과 같음). 주소는 로그나 저장소에 남기지 않는다.
// 인터넷이 끊겨도 읽기를 시작해 실패까지 간다(networkMode always, 영수증 PDF 와 같음). 실패하면 웹에서 먼저 연 빈 창을 닫는다(openReceiptPdf).
// 「다시 받기」(retry)는 실제로 시작한 마지막 요청의 판을 연다. 여는 중에 다른 판을 누르면 그 누름은 버려지고 기억도 바꾸지 않는다(PR #83 코드래빗).
// 여는 동안은 그 판(opening 의 version)의 「보기 ›」 자리에 도는 표시(DocumentRows busyKey).

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { closedDocumentKeys, getSignedDocument } from '@/api/document';
import { paperStop } from '@/domain/signedPaper';
import { useSingleFlight } from '@/lib/useSingleFlight';

import { openReceiptPdf } from '../../../repay/shared/hooks/receiptPdfOpen';
import { prepareTarget } from '../../../repay/shared/hooks/useReceiptPdf';
import type { DeniedWatch } from '../../../repay/shared/hooks/watchDenied';

/** watchBlocked: 여는 동안 약속 전체 거부 지켜보기(usePaidOffDocs 가 줌) */
export function useSignedPdf(contractId: number, watchBlocked: () => DeniedWatch) {
  const client = useQueryClient();
  const once = useSingleFlight();
  /** 지금 여는 판(version). 없으면 null */
  const [openingVersion, setOpeningVersion] = useState<number | null>(null);
  /** 못 연 까닭. broken 은 보관한 PDF 가 서명한 원문과 다름(다시 받아도 같음) */
  const [failed, setFailed] = useState<'retry' | 'broken' | null>(null);
  /** 마지막으로 읽기를 시작한 판 */
  const lastStarted = useRef<number | null>(null);

  const open = (version: number) =>
    once((done) => {
      lastStarted.current = version;
      setOpeningVersion(version);
      setFailed(null);
      let broken = false;
      // 여는 사이에 약속을 볼 수 없게 되면(화면이 a2) 받은 주소도 열지 않고 실패 알림창도 띄우지 않는다
      const watch = watchBlocked();
      openReceiptPdf({
        prepare: prepareTarget,
        current: () => null,
        refetch: async () => {
          try {
            const doc = await client.fetchQuery({
              queryKey: closedDocumentKeys.signed(contractId, version),
              queryFn: () => getSignedDocument(contractId, version),
              staleTime: 0,
              gcTime: 0,
              networkMode: 'always',
            });
            return doc.status === 'READY' ? doc.url : null;
          } catch (error) {
            broken = paperStop(error) === 'broken';
            return null;
          }
        },
        refused: watch.denied,
      })
        .then((result) => {
          if (result !== 'opened' && !watch.denied()) setFailed(broken ? 'broken' : 'retry');
        })
        .finally(() => {
          watch.stop();
          setOpeningVersion(null);
          done();
        });
    });

  const retry = () => {
    if (lastStarted.current !== null) open(lastStarted.current);
  };

  return { open, retry, opening: openingVersion !== null, openingVersion, failed: failed === 'retry', broken: failed === 'broken', closeFailed: () => setFailed(null) };
}
