// 7k 를 보는 동안 새로 온 답을 토스트로 한 번씩 알린다(수락, 수락 취소). 주인 탁유진(17번)
// 처음 연 때와 다른 화면에 다녀온 뒤 처음 읽은 값은 화면이 이미 보여 주므로 말없이 기준으로만 삼는다.

import { useEffect, useRef } from 'react';

import { batchNews } from '@/domain/helperBundle';
import type { ChangeBatch } from '@/types';
import { toast } from '@/ui/toast';

/** fresh 는 batch 를 화면이 보이기 시작한 뒤에 새로 읽었는지(useHelperData batchFresh) */
export function useBatchNews(batch: ChangeBatch, fresh: boolean): void {
  const base = useRef<ChangeBatch | null>(null);
  useEffect(() => {
    if (!fresh) {
      base.current = null;
      return;
    }
    const before = base.current;
    base.current = batch;
    const news = before ? batchNews(before, batch) : null;
    if (news) toast(news.message, { sub: news.sub });
  }, [batch, fresh]);
}
