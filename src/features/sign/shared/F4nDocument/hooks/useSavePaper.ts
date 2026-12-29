// 차용증 「내려받기」(F4n s1, s4), 주인 진성민
// 누를 때마다 차용증을 새로 읽는다: 송금이 끝났으면 열고, 아직이면 잠김 안내(a1), 만드는 중이면 화면이 「PDF 만드는 중」으로 바뀐다.
// 웹은 바이트를 받아 파일로 내려받고, 앱은 새 주소를 다른 앱으로 연다. 앱은 저장됐는지 알 수 없어 토스트가 「열었어요」다(영수증 12-21 결정과 같음).
// 화면을 떠나거나 가려지면 끊는다. 늦게 온 답으로 파일을 받거나 토스트, 알림창을 띄우지 않는다. 받는 사이 약속이나 고른 판을 볼 수 없게 되거나 그 판이 서명한 원문과 다르다고 하면 넘기지 않는다.

import { hashKey, isCancelledError, type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { changeKeys } from '@/api/change';
import { isSessionEndedError } from '@/api/client';
import { fetchSignedBytes, signedPaperKeys } from '@/api/document';
import { cannotSeeError } from '@/domain/cannotSee';
import { paperStop } from '@/domain/signedPaper';
import { openPdfOutside, savePdfOnWeb } from '@/lib/pdfFile';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { toast } from '@/ui/toast';

import { type DeniedWatch, watchDenied } from '../../../../repay/shared/hooks/watchDenied';
import { withSignedPdf } from './signedPdf';
import { readSignedPaper } from './useSignedPaper';

/** 토스트. name 은 「차용증」, 7n 의 지금 판은 「새 차용증」 */
const savedText = (name: string) => `${name} PDF를 내려받았어요`;
const openedText = (name: string) => `${name} PDF를 열었어요`;

/**
 * 약속 전체(watchDenied)에 더해 고른 판 하나만 보여 줄 수 없게 된 것(DOCUMENT_NOT_FOUND, DOCUMENT_INTEGRITY_FAILED 등)도 지켜본다. watchDenied 는 문서 하나의 일을 거부로 보지 않지만
 * 이 화면은 그 판을 감춘다(usePaperBlock). 7n 이면 변경 이력도 본다(watchDenied 는 이력을 보지 않는다). 화면과 같이, 다른 오류가 뒤따라도 새로 읽어 성공할 때까지 거부다.
 * 원문과 다름은 그 뒤 성공해도 풀지 않는다. 받던 파일은 그 답 전에 받기 시작한 것이라 원문과 다른 PDF 일 수 있다. 다시 누른 내려받기는 새로 지켜본다
 */
function watchPaper(client: QueryClient, contractId: number, version: number, changed: boolean): DeniedWatch {
  const whole = watchDenied(client, contractId, []);
  const cache = client.getQueryCache();
  const hashes = [signedPaperKeys.detail(contractId, version), ...(changed ? [changeKeys.history(contractId)] : [])].map((key) => hashKey(key));
  const refused = new Set<string>();
  let broken = false;
  const look = (hash: string) => {
    const state = cache.get(hash)?.state;
    broken ||= paperStop(state?.error) === 'broken';
    if (cannotSeeError(state?.error) || paperStop(state?.error)) refused.add(hash);
    else if (state?.status === 'success') refused.delete(hash);
  };
  hashes.forEach(look);
  const stop = cache.subscribe((event) => {
    if (event.type === 'updated' && hashes.includes(event.query.queryHash)) look(event.query.queryHash);
  });
  return { denied: () => broken || refused.size > 0 || whole.denied(), stop: () => (stop(), whole.stop()) };
}

/** changed 는 갚는 중 바꾼 약속(7n) */
export function useSavePaper(contractId: number, version: number | null, name = '차용증', changed = false) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const once = useSingleFlight();
  const running = useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (!focused) running.current?.abort();
    return () => running.current?.abort();
  }, [focused]);

  const save = () => {
    if (version === null) return;
    once((done) => {
      const controller = new AbortController();
      running.current = controller;
      const { signal } = controller;
      setSaving(true);
      setFailed(false);
      setLocked(false);
      const watch = watchPaper(client, contractId, version, changed);
      const web = Platform.OS === 'web';
      withSignedPdf({
        read: (fresh) => readSignedPaper(client, contractId, version, fresh),
        run: async (url) => {
          if (web) return fetchSignedBytes(contractId, version, url, signal);
          if (!watch.denied()) await openPdfOutside(url);
          return null;
        },
        signal,
        download: true,
      })
        .then((result) => {
          if (watch.denied()) return;
          if (result.kind === 'locked') setLocked(true);
          if (result.kind !== 'done') return;
          if (result.value) savePdfOnWeb(result.value, `${result.doc.contractNo}.pdf`);
          toast(web ? savedText(name) : openedText(name));
        })
        .catch((error: unknown) => {
          // 로그인이 끝난 것은 공통 처리가 로그인으로 보낸다. 다른 읽기가 먼저 알아 캐시를 비우면 이 읽기는 취소로 끝난다. 실패 알림창을 겹치지 않는다
          if (!signal.aborted && !watch.denied() && !isSessionEndedError(error) && !isCancelledError(error)) setFailed(true);
        })
        .finally(() => {
          watch.stop();
          if (running.current === controller) running.current = null;
          setSaving(false);
          done();
        });
    });
  };

  const close = () => {
    setFailed(false);
    setLocked(false);
  };
  return { save, saving, failed, locked, close };
}
