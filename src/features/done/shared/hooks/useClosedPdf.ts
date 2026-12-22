// 끝난 약속 문서 「PDF 저장」(F9c 완납 확인서, 거래 내역 증명서, F9e 같은 두 버튼), 주인 탁유진(13번)
// 영수증 PDF(repay/shared/hooks/useReceiptPdf)와 같은 순서로 연다: 누른 때 열 곳을 준비하고, 가진 주소가 살아 있으면 그것, 아니면 다시 읽은 주소.
// 서버가 PDF 를 만드는 중(GENERATING)이면 버튼을 흐리게 「PDF 만드는 중」으로 두고 3초마다 다시 읽는다(피그마 F9c b1, F9e b4).
// 열었을 때만 토스트(결정 7 「완납 확인서 PDF를 열었어요」), 못 열면 a1(F9c) / b5(F9e) 알림창. 주소(5분짜리)는 로그나 저장소에 남기지 않는다.

import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { livePdfUrl, readyPdfUrl } from '@/domain/contractDetail';
import type { DocumentDetail } from '@/types';
import { clockNow, type ClockStamp } from '@/lib/elapsedClock';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { toast } from '@/ui/toast';

import { openReceiptPdf } from '../../../repay/shared/hooks/receiptPdfOpen';
import { prepareTarget } from '../../../repay/shared/hooks/useReceiptPdf';

/** PDF 주소를 가진 문서 읽기 결과(API-DOC-03 완납 확인서, 거래 내역 증명서) */
type PdfDoc = Pick<DocumentDetail, 'document' | 'url' | 'urlExpiresAt'>;

/** 「PDF 저장」을 누른 뒤 토스트(결정 7). 1차는 주소를 열기만 해서 「열었어요」 */
export const PAYOFF_PDF_OPENED = '완납 확인서 PDF를 열었어요';
export const CERTIFICATE_PDF_OPENED = '거래 내역 증명서 PDF를 열었어요';

export function useClosedPdf<T extends PdfDoc>(query: UseQueryResult<T, Error>, openedText: string) {
  const once = useSingleFlight();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // 지금 가진 주소를 받은 때(useReceiptPdf 와 같음). 캐시에 있던 값은 기기 시각만, 그 뒤 받은 값은 앱 시계까지 잰다
  const received = useRef<{ at: number; stamp: ClockStamp } | null>(null);
  useEffect(() => {
    received.current = { at: query.dataUpdatedAt, stamp: received.current === null ? { wall: query.dataUpdatedAt, mono: null } : clockNow() };
  }, [query.dataUpdatedAt]);

  const save = () =>
    once((done) => {
      setSaving(true);
      setFailed(false);
      const held = received.current;
      const stamp = held && held.at === query.dataUpdatedAt ? held.stamp : { wall: query.dataUpdatedAt, mono: null };
      openReceiptPdf({
        prepare: prepareTarget,
        current: () => livePdfUrl(query.data, stamp, clockNow()),
        refetch: async () => {
          const result = await query.refetch();
          return result.status === 'success' ? readyPdfUrl(result.data) : null;
        },
      })
        .then((result) => {
          if (result === 'opened') toast(openedText);
          else setFailed(true);
        })
        .finally(() => {
          setSaving(false);
          done();
        });
    });

  return {
    generating: query.data?.document.status === 'GENERATING',
    saving,
    failed,
    save,
    closeFailed: () => setFailed(false),
  };
}
