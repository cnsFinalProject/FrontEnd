// 영수증 「PDF 저장」(F5a s2~s4, F6f), 주인 탁유진
// 서버가 만든 PDF 주소(API-DOC-03 url, 5분짜리)를 연다. 1차는 받은 주소를 열기만 하고 실제 저장 방식(기기 파일, 공유)은 팀 확인(src/api/MISSING.md).
// PDF 를 만드는 중(GENERATING)이면 버튼을 흐리게 「PDF 만드는 중」으로 두고 3초마다 다시 읽는다(실시간 알림 RT-09 전).
// 누를 때 주소가 없거나 지났으면 다시 읽고 연다(livePdfUrl). 웹은 기다린 뒤 여는 창을 막을 수 있다(src/api/MISSING.md). 못 열면 a3 「영수증 PDF를 저장하지 못했어요」. 주소는 로그나 저장소에 남기지 않는다.

import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { useDocument } from '@/api/document';
import { livePdfUrl } from '@/domain/contractDetail';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { toast } from '@/ui/toast';

/** PDF 만드는 중 다시 읽기 간격 */
export const GENERATING_POLL_MS = 3_000;

export function useReceiptPdf(documentId: number | undefined) {
  // 화면이 보일 때만 다시 읽는다(다른 화면 뒤에 깔려 있으면 멈춤, useDetailData 와 같음)
  const focused = useIsFocused();
  const query = useDocument(documentId, {
    refetchInterval: (q) => (focused && q.state.data?.document.status === 'GENERATING' ? GENERATING_POLL_MS : false),
  });
  const once = useSingleFlight();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = () =>
    once((done) => {
      setSaving(true);
      setFailed(false);
      const open = async () => {
        const url = livePdfUrl(query.data, Date.now()) ?? livePdfUrl((await query.refetch()).data, Date.now());
        if (!url) throw new Error('PDF_NOT_READY');
        await Linking.openURL(url);
      };
      open()
        .then(() => toast('영수증 PDF를 저장했어요'))
        .catch(() => setFailed(true))
        .finally(() => {
          setSaving(false);
          done();
        });
    });

  return {
    query,
    generating: query.data?.document.status === 'GENERATING',
    saving,
    failed,
    save,
    closeFailed: () => setFailed(false),
  };
}
