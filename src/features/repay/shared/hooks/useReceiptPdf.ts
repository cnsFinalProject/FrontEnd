// 영수증 「PDF 저장」(F5a s2~s4, F6f), 주인 탁유진
// 서버가 만든 PDF 주소(API-DOC-03 url, 5분짜리)를 연다. 1차는 받은 주소를 열기만 하고 실제 저장 방식(기기 파일, 공유)은 팀 확인(src/api/MISSING.md).
// PDF 를 만드는 중(GENERATING)이면 버튼을 흐리게 「PDF 만드는 중」으로 두고 3초마다 10번까지 다시 읽는다(usePdfMaking, 실시간 알림 RT-09 전).
// 한도에 닿거나 읽기가 실패하면 멈추고 버튼을 푼다. 누르면 다시 읽어 PDF 가 있으면 열고, 아직 만드는 중이면 a3 없이 다시 10번까지 읽는다(PR #83 코드래빗).
// 누를 때 주소가 없거나 곧 끝나면 다시 읽고 연다. 주소 나이는 받은 때(usePdfReceived)부터 지난 시간으로 잰다(폰 시계와 서버 시각을 바로 비교하지 않음, livePdfUrl).
// 웹은 누른 때 빈 새 창을 먼저 열고 주소를 읽은 뒤 그 창을 주소로 보낸다(기다렸다 여는 창은 팝업으로 막힘). 창이 막히면 a3.
// 앱은 지금처럼 Linking 으로 연다. 열었을 때만 토스트 「영수증 PDF를 열었어요」(receiptPdfOpen), 못 열면 a3 「영수증 PDF를 저장하지 못했어요」.
// 다시 읽는 사이에 약속 전체를 볼 수 없게 되면(화면이 a2) 열지 않고 준비한 창을 닫는다(watchDenied, PR #83 코드래빗).
// 주소는 로그나 저장소에 남기지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';

import { documentKeys, useDocument } from '@/api/document';
import { livePdfUrl, readyPdfUrl } from '@/domain/contractDetail';
import { clockNow } from '@/lib/elapsedClock';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { toast } from '@/ui/toast';

import { openReceiptPdf, RECEIPT_PDF_OPENED, type PdfTarget } from './receiptPdfOpen';
import { usePdfMaking } from './usePdfMaking';
import { usePdfReceived } from './usePdfReceived';
import { watchDenied } from './watchDenied';

/**
 * 누른 때 바로 열 곳을 준비한다. 웹은 빈 새 창(막히면 null), 앱은 Linking.
 * 웹 새 창은 이 앱 창을 건드리지 못하게 opener 를 끊는다(noopener 로 열면 창을 돌려받지 못해 막힘을 알 수 없다)
 */
export function prepareTarget(): PdfTarget | null {
  if (Platform.OS !== 'web') return { go: (url) => Linking.openURL(url), cancel: () => undefined };
  if (typeof window === 'undefined') return null;
  const opened = window.open('', '_blank');
  if (!opened) return null;
  opened.opener = null;
  return {
    go: (url) => {
      opened.location.href = url;
    },
    cancel: () => opened.close(),
    // 다른 주소로 보낸 뒤에도 closed 는 읽을 수 있다
    closed: () => opened.closed,
  };
}

export function useReceiptPdf(contractId: number | undefined, documentId: number | undefined) {
  const client = useQueryClient();
  // 화면이 보일 때만 다시 읽는다(다른 화면 뒤에 깔려 있으면 멈춤, useDetailData 와 같음)
  const focused = useIsFocused();
  const queryKey = documentKeys.detail(documentId ?? 0);
  const making = usePdfMaking(queryKey);
  const query = useDocument(documentId, { refetchInterval: (q) => making.interval(focused, q.state) });
  const once = useSingleFlight();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const received = usePdfReceived(queryKey, query.dataUpdatedAt);

  const save = () =>
    once((done) => {
      setSaving(true);
      setFailed(false);
      const stamp = received();
      // 여는 사이에 약속을 볼 수 없게 되면(화면이 a2) 받은 주소도 열지 않고 a3 도 띄우지 않는다. 약속 번호가 없으면 버튼이 없다
      const watch = watchDenied(client, contractId ?? 0, [queryKey]);
      let stillMaking = false;
      openReceiptPdf({
        prepare: prepareTarget,
        current: () => livePdfUrl(query.data, stamp, clockNow()),
        refetch: async () => {
          const result = await query.refetch();
          // 다시 읽기가 실패하면 예전 주소가 남아 있으므로 쓰지 않는다
          if (result.status !== 'success') return null;
          stillMaking = result.data.document.status === 'GENERATING';
          if (stillMaking) making.restart();
          return readyPdfUrl(result.data);
        },
        refused: watch.denied,
      })
        .then((result) => {
          if (result === 'opened') toast(RECEIPT_PDF_OPENED);
          else if (!watch.denied() && !stillMaking) setFailed(true);
        })
        .finally(() => {
          watch.stop();
          setSaving(false);
          done();
        });
    });

  return {
    query,
    generating: making.making({ data: query.data, isError: query.isError, dataUpdatedAt: query.dataUpdatedAt }),
    saving,
    failed,
    save,
    closeFailed: () => setFailed(false),
  };
}
