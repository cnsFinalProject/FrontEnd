// 끝난 약속 문서 「PDF 저장」(F9c 완납 확인서, 거래 내역 증명서, F9e 같은 두 버튼), 주인 탁유진(13번)
// 영수증 PDF(repay/shared/hooks/useReceiptPdf)와 같은 순서로 연다: 누른 때 열 곳을 준비하고, 가진 주소가 살아 있으면 그것, 아니면 다시 읽은 주소.
// 다시 읽기가 「볼 수 없음」으로 끝난 문서의 옛 주소는 열지 않는다(seen 이 undefined, usePaidOffDocs). 누른 순간 이미 다시 읽는 중이면 그 결과를
// 기다려 새 주소로 열고, 그 읽기가 볼 수 없음이면 열지 않으며, 다른 오류(인터넷 끊김 등)면 가진 주소가 살아 있을 때 그것을 연다(PR #83 코드래빗).
// 서버가 PDF 를 만드는 중(GENERATING)이면 버튼을 흐리게 「PDF 만드는 중」으로 두고 3초마다 10번까지 다시 읽는다(피그마 F9c b1, F9e b4,
// repay/shared/hooks/usePdfMaking). 한도에 닿거나 읽기가 실패하면 멈추고 버튼을 푼다. 누르면 다시 읽어 PDF 가 있으면 열고, 아직 만드는 중이면
// 실패 알림창 없이 다시 10번까지 읽는다.
// 열었을 때만 토스트(결정 7 「완납 확인서 PDF를 열었어요」), 못 열면 a1(F9c) / b5(F9e) 알림창. 주소(5분짜리)는 로그나 저장소에 남기지 않는다.

import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { cannotSeeError, contractCannotSeeError } from '@/domain/cannotSee';
import { livePdfUrl, readyPdfUrl } from '@/domain/contractDetail';
import type { DocumentDetail } from '@/types';
import { clockNow, type ClockStamp } from '@/lib/elapsedClock';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { toast } from '@/ui/toast';

import { openReceiptPdf } from '../../../repay/shared/hooks/receiptPdfOpen';
import type { PdfMaking } from '../../../repay/shared/hooks/usePdfMaking';
import { prepareTarget } from '../../../repay/shared/hooks/useReceiptPdf';

/** PDF 주소를 가진 문서 읽기 결과(API-DOC-03 완납 확인서, 거래 내역 증명서) */
type PdfDoc = Pick<DocumentDetail, 'document' | 'url' | 'urlExpiresAt'>;

/** 「PDF 저장」을 누른 뒤 토스트(결정 7). 1차는 주소를 열기만 해서 「열었어요」 */
export const PAYOFF_PDF_OPENED = '완납 확인서 PDF를 열었어요';
export const CERTIFICATE_PDF_OPENED = '거래 내역 증명서 PDF를 열었어요';

/** seen: 지금 보여도 되는 내용(볼 수 없음으로 끝났으면 undefined). PDF 주소와 만드는 중은 이것만 본다. making: 만드는 중 다시 읽기(usePdfMaking) */
export function useClosedPdf<T extends PdfDoc>(query: UseQueryResult<T, Error>, seen: T | undefined, openedText: string, making: PdfMaking) {
  const once = useSingleFlight();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // 그릴 때 읽어 둬야 다시 읽기가 시작되면 화면이 다시 그려져 누를 때 맞는 값을 본다(읽은 값만 따라가는 TanStack Query 규칙)
  const { isFetching } = query;

  // 지금 가진 주소를 받은 때(useReceiptPdf 와 같음). 캐시에 있던 값은 기기 시각만, 그 뒤 받은 값은 앱 시계까지 잰다
  const received = useRef<{ at: number; stamp: ClockStamp } | null>(null);
  useEffect(() => {
    received.current = { at: query.dataUpdatedAt, stamp: received.current === null ? { wall: query.dataUpdatedAt, mono: null } : clockNow() };
  }, [query.dataUpdatedAt]);

  const save = () =>
    once((done) => {
      setSaving(true);
      setFailed(false);
      const got = received.current;
      const stamp = got && got.at === query.dataUpdatedAt ? got.stamp : { wall: query.dataUpdatedAt, mono: null };
      const held = () => livePdfUrl(seen, stamp, clockNow());
      // 약속 전체를 볼 수 없으면 화면이 a2 로 바뀌므로 저장 실패 알림창을 남기지 않는다
      let blocked = false;
      let stillMaking = false;
      openReceiptPdf({
        prepare: prepareTarget,
        current: () => (isFetching ? null : held()),
        refetch: async () => {
          // 다시 읽는 중이면 새로 시작하지 않고 그 읽기를 기다린다
          const result = await query.refetch({ cancelRefetch: false });
          if (result.status === 'success') {
            stillMaking = result.data.document.status === 'GENERATING';
            if (stillMaking) making.restart();
            return readyPdfUrl(result.data);
          }
          blocked = contractCannotSeeError(result.error);
          return cannotSeeError(result.error) ? null : held();
        },
      })
        .then((result) => {
          if (result === 'opened') toast(openedText);
          else if (!blocked && !stillMaking) setFailed(true);
        })
        .finally(() => {
          setSaving(false);
          done();
        });
    });

  return {
    generating: making.making({ data: seen, isError: query.isError, dataUpdatedAt: query.dataUpdatedAt }),
    saving,
    failed,
    save,
    closeFailed: () => setFailed(false),
  };
}
