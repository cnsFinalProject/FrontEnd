// 가진 PDF 주소(5분짜리)를 받은 때, 주인 탁유진. 영수증(useReceiptPdf)과 끝난 약속 문서(done/shared/hooks/useClosedPdf)가 같이 쓴다.
// 나이는 livePdfUrl(domain/contractDetail)이 이 값부터 잰다.
// - 이 화면이 그 문서를 처음 볼 때 이미 캐시에 있던 값: 기기 시각(dataUpdatedAt)만 안다(mono null). 방금 받은 것으로 치지 않는다.
//   화면을 열 때뿐 아니라, 문서 번호를 늦게 알거나 다른 문서로 바뀌어 캐시의 값을 처음 고른 때도 같다(PR #83 코드래빗)
// - 그 뒤 이 화면이 보는 동안 새로 받은 값: 앱 시계까지 잰다(받은 뒤 기기 시계를 돌려도 지난 시간이 줄지 않게).
//   내용 없이 시작해 처음 받은 값도 여기다(처음 볼 때 dataUpdatedAt 0, 받으면 바뀜)

import { hashKey } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { clockNow, type ClockStamp } from '@/lib/elapsedClock';

/** 지금 가진 값(dataUpdatedAt)을 받은 때를 주는 함수 */
export function usePdfReceived(queryKey: readonly unknown[], dataUpdatedAt: number): () => ClockStamp {
  const hash = hashKey(queryKey);
  const received = useRef<{ hash: string; at: number; stamp: ClockStamp } | null>(null);
  useEffect(() => {
    const last = received.current;
    if (last?.hash === hash && last.at === dataUpdatedAt) return;
    received.current = { hash, at: dataUpdatedAt, stamp: last?.hash === hash ? clockNow() : { wall: dataUpdatedAt, mono: null } };
  }, [hash, dataUpdatedAt]);
  return () => {
    const got = received.current;
    return got?.hash === hash && got.at === dataUpdatedAt ? got.stamp : { wall: dataUpdatedAt, mono: null };
  };
}
