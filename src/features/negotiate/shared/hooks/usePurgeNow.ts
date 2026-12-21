// 협상 기록을 지우는 때(offersPurgeAt)에 맞춰 지금 시각을 다시 읽는 훅. 협상 종료(F3c, F3d, F3f)와 협상 기록(F3e)이 같이 쓴다. 주인 진성민

import { useEffect, useState } from 'react';

import { parseDeadline } from '@/domain/remaining';

import { isPurged } from './historyView';

/** 지우는 때를 기다리며 시계를 다시 보는 가장 긴 간격. 30일을 한 번에 기다리면 타이머 한도를 넘고, 기기가 잠들었다 깨도 곧 다시 본다 */
const PURGE_CHECK_MS = 60_000;

/** 지금 시각. 화면을 열어 둔 동안 지우는 때가 되면 바로 새로 읽는다. readAt = 상세를 받은 때(화면을 연 때보다 늦으면 이쪽을 쓴다) */
export function usePurgeNow(offersPurgeAt: string | null | undefined, readAt = 0): number {
  const [ticked, setTicked] = useState(() => Date.now());
  const now = Math.max(ticked, readAt);
  const purged = isPurged(offersPurgeAt, now);
  useEffect(() => {
    // 없거나 읽을 수 없는 날짜면 기다릴 때가 없다(isPurged 와 같은 읽기)
    const purgeTime = parseDeadline(offersPurgeAt);
    if (purgeTime === null || purged) return;
    const id = setTimeout(() => setTicked(Date.now()), Math.min(Math.max(purgeTime - Date.now(), 0), PURGE_CHECK_MS));
    return () => clearTimeout(id);
  }, [offersPurgeAt, purged, ticked]);
  return now;
}
